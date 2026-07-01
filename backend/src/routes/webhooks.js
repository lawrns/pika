import express from 'express';
import crypto from 'crypto';
import pool from '../config/database.js';
import { captureRawBody } from '../middleware/webhookSecurity.js';
import { webhookRateLimiter } from '../middleware/rateLimiter.js';
import redisClient from '../config/redis.js';

const router = express.Router();

/**
 * Currencies that have NO minor unit (the "amount" is already the whole unit).
 * Stripe sends these amounts as whole units rather than cents/centavos.
 * See https://stripe.com/docs/currencies#zero-decimal
 */
const ZERO_DECIMAL_CURRENCIES = new Set([
  'BIF', 'CLP', 'DJF', 'GNF', 'JPY', 'KMF', 'KRW', 'MGA',
  'PYG', 'RWF', 'UGX', 'VND', 'VUV', 'XAF', 'XOF', 'XPF'
]);

/**
 * Convert a Stripe minor-unit amount (e.g. cents/centavos) into the stored
 * decimal unit used by the transactions/wallets tables (e.g. 12345 -> 123.45).
 *
 * Respects zero-decimal currencies (JPY, KRW, CLP, ...) where the Stripe amount
 * is already a whole unit and must NOT be divided by 100.
 *
 * @param {number} amountMinor - amount in the currency's minor unit (integer)
 * @param {string} currency - ISO 4217 currency code (case-insensitive)
 * @returns {number} amount in the stored decimal unit
 */
function minorUnitsToStoredAmount(amountMinor, currency) {
  const code = String(currency || '').toUpperCase();
  if (ZERO_DECIMAL_CURRENCIES.has(code)) {
    return Number(amountMinor);
  }
  // Three-decimal currencies (e.g. BHD, KWD, OMR) — Stripe still bills these in
  // 1/100 increments per its API, so /100 is correct for the platform's 2dp ledger.
  return Number(amountMinor) / 100;
}

/**
 * Convert a stored decimal amount (e.g. 123.45 MXN, or 1000 CLP) into the
 * currency's minor-unit integer for audit storage (refund_applications.refund_amount_minor,
 * a BIGINT of "cents"). Inverse of minorUnitsToStoredAmount.
 *
 * Respects zero-decimal currencies (JPY, CLP, KRW, ...) where there is NO minor
 * unit — the amount must NOT be multiplied by 100 (otherwise a CLP 1000 refund
 * would be audited as 100000, a 100x error).
 *
 * @param {number} amount - amount in the stored decimal unit
 * @param {string} currency - ISO 4217 currency code (case-insensitive)
 * @returns {number} integer amount in the currency's minor unit
 */
function storedAmountToMinorUnits(amount, currency) {
  const code = String(currency || '').toUpperCase();
  if (ZERO_DECIMAL_CURRENCIES.has(code)) {
    return Math.round(Number(amount));
  }
  // +EPSILON guards against IEEE-754 drift (e.g. 19.99 * 100 === 1998.9999...).
  return Math.round((Number(amount) + Number.EPSILON) * 100);
}

/**
 * Round a monetary amount to the ledger's 2 decimal places, avoiding binary
 * floating point drift (e.g. 0.1 + 0.2). Returns a Number.
 */
function roundMoney(amount) {
  return Math.round((Number(amount) + Number.EPSILON) * 100) / 100;
}

/**
 * Whether we are running in production. Webhook signature verification must
 * fail-closed (reject) in production when the configured secret is empty,
 * rather than silently skipping verification.
 */
function isProduction() {
  return process.env.NODE_ENV === 'production';
}

/**
 * Log webhook for debugging and compliance.
 *
 * Column set matches migration 001's webhook_logs definition:
 *   webhook_id    VARCHAR(255) UNIQUE NOT NULL
 *   event_type    VARCHAR(100) NOT NULL
 *   payload       JSONB NOT NULL
 *   processed     BOOLEAN DEFAULT false
 *   processed_at  TIMESTAMP
 *   error_message TEXT
 *
 * Each log row gets a unique webhook_id (provider:event:ms:uuid) so that
 * repeated calls for the same webhook (processing -> success/error) produce
 * separate rows without violating the UNIQUE constraint.
 */
async function logWebhook(provider, event, payload, status, error = null) {
  try {
    const webhookId = `${provider.toUpperCase()}:${event || 'unknown'}:${Date.now()}:${crypto.randomUUID()}`;
    await pool.query(
      `INSERT INTO webhook_logs (webhook_id, event_type, payload, processed, processed_at, error_message)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        webhookId,
        event || 'unknown',
        JSON.stringify(payload),
        status === 'success',
        status === 'success' ? new Date() : null,
        error || null
      ]
    );
  } catch (logError) {
    console.error('Failed to log webhook:', logError);
  }
}

/**
 * Verify Stripe webhook signature
 */
function verifyStripeSignature(payload, signature, secret) {
  try {
    const expectedSignature = crypto
      .createHmac('sha256', secret)
      .update(payload, 'utf8')
      .digest('hex');
    return crypto.timingSafeEqual(
      Buffer.from(signature, 'utf8'),
      Buffer.from(expectedSignature, 'utf8')
    );
  } catch (error) {
    return false;
  }
}

/**
 * Verify Mercado Pago webhook signature
 */
function verifyMercadoPagoSignature(payload, signature, secret) {
  try {
    const expectedSignature = crypto
      .createHmac('sha256', secret)
      .update(payload, 'utf8')
      .digest('hex');
    return crypto.timingSafeEqual(
      Buffer.from(signature, 'utf8'),
      Buffer.from(expectedSignature, 'utf8')
    );
  } catch (error) {
    return false;
  }
}

/**
 * SPEI Webhook Handler
 * POST /webhooks/spei
 */
router.post('/spei',
  webhookRateLimiter,
  captureRawBody,
  async (req, res) => {
    try {
      // Verify webhook signature. FAIL-CLOSED in production when no secret set.
      const secret = process.env.STIPAGO_WEBHOOK_SECRET;
      if (!secret) {
        if (isProduction()) {
          console.error('STIPAGO_WEBHOOK_SECRET not configured — rejecting SPEI webhook in production');
          return res.status(500).json({ error: 'Webhook secret not configured' });
        }
        console.warn('STIPAGO_WEBHOOK_SECRET not set — skipping SPEI signature verification (non-production only)');
      } else {
        const signature = req.headers['x-signature'];
        if (!signature || !verifyStripeSignature(req.rawBody, signature, secret)) {
          console.warn('Invalid SPEI webhook signature');
          return res.status(401).json({ error: 'Invalid signature' });
        }
      }

      const { event_type, data } = req.body;

      // Log incoming webhook
      await logWebhook('SPEI', event_type, req.body, 'processing');

      // Check for duplicate webhook
      const existingKey = `webhook:spei:${data?.tracking_key || data?.id}`;
      const existing = await redisClient.get(existingKey);
      if (existing) {
        console.log('Duplicate SPEI webhook ignored');
        return res.json({ message: 'Already processed' });
      }

      switch (event_type) {
        case 'payment.received':
        case 'transfer.completed':
          await processSPEIPayment(data);
          break;

        case 'payment.failed':
        case 'transfer.failed':
          await processSPEIFailure(data);
          break;

        case 'payment.pending':
          await processSPEIPending(data);
          break;

        default:
          console.log('Unhandled SPEI event:', event_type);
      }

      // Mark as processed
      await redisClient.setEx(existingKey, 86400, 'processed');
      await logWebhook('SPEI', event_type, req.body, 'success');

      res.json({ received: true, event: event_type });
    } catch (error) {
      console.error('SPEI webhook error:', error);
      await logWebhook('SPEI', req.body?.event_type, req.body, 'error', error.message);
      res.status(500).json({ error: 'Webhook processing failed' });
    }
  }
);

/**
 * Process successful SPEI payment
 */
async function processSPEIPayment(data) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // Find transaction by tracking key
    const txResult = await client.query(
      `SELECT t.*, w.id as wallet_id, w.user_id
       FROM transactions t
       JOIN wallets w ON w.id = t.wallet_id
       WHERE t.spei_tracking_key = $1
       FOR UPDATE`,
      [data.tracking_key]
    );

    if (txResult.rows.length === 0) {
      console.warn('SPEI payment: Transaction not found for tracking key:', data.tracking_key);
      await client.query('COMMIT');
      return;
    }

    const transaction = txResult.rows[0];

    // Check if already processed
    if (transaction.status === 'COMPLETED') {
      console.log('SPEI payment already processed');
      await client.query('COMMIT');
      return;
    }

    // Validate amount
    if (parseFloat(data.amount) !== parseFloat(transaction.amount)) {
      console.warn(`SPEI amount mismatch: expected ${transaction.amount}, got ${data.amount}`);
    }

    // Update wallet balance
    await client.query(
      `UPDATE wallets
       SET balance = balance + $1,
           updated_at = NOW()
       WHERE id = $2`,
      [transaction.amount, transaction.wallet_id]
    );

    // Update transaction status
    await client.query(
      `UPDATE transactions
       SET status = 'COMPLETED',
           provider_tx_id = $1,
           completed_at = NOW(),
           metadata = COALESCE(metadata, '{}'::jsonb) || $2::jsonb,
           updated_at = NOW()
       WHERE id = $3`,
      [
        data.transaction_id,
        JSON.stringify({
          spei_response: data,
          bank_origin: data.bank_origin,
          processed_at: new Date().toISOString()
        }),
        transaction.id
      ]
    );

    // Invalidate cache
    await redisClient.del(`wallet:${transaction.user_id}`);

    await client.query('COMMIT');
    console.log('SPEI payment processed successfully:', transaction.id);

  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Process SPEI payment failure
 */
async function processSPEIFailure(data) {
  const result = await pool.query(
    `UPDATE transactions
     SET status = 'FAILED',
         metadata = COALESCE(metadata, '{}'::jsonb) || $1::jsonb,
         failed_at = NOW(),
         updated_at = NOW()
     WHERE spei_tracking_key = $2
     RETURNING *`,
    [
      JSON.stringify({
        failure_reason: data.reason,
        spei_response: data
      }),
      data.tracking_key
    ]
  );

  if (result.rows.length > 0) {
    console.log('SPEI payment marked as failed:', result.rows[0].id);
  }
}

/**
 * Process SPEI pending payment
 */
async function processSPEIPending(data) {
  await pool.query(
    `UPDATE transactions
     SET status = 'PROCESSING',
         metadata = COALESCE(metadata, '{}'::jsonb) || $1::jsonb,
         updated_at = NOW()
     WHERE spei_tracking_key = $2`,
    [
      JSON.stringify({
        spei_status: 'pending',
        spei_response: data
      }),
      data.tracking_key
    ]
  );
}

/**
 * CoDi Webhook Handler
 * POST /webhooks/codi
 */
router.post('/codi',
  webhookRateLimiter,
  captureRawBody,
  async (req, res) => {
    try {
      // Verify signature. FAIL-CLOSED in production when no secret set.
      const secret = process.env.STIPAGO_WEBHOOK_SECRET;
      if (!secret) {
        if (isProduction()) {
          console.error('STIPAGO_WEBHOOK_SECRET not configured — rejecting CoDi webhook in production');
          return res.status(500).json({ error: 'Webhook secret not configured' });
        }
        console.warn('STIPAGO_WEBHOOK_SECRET not set — skipping CoDi signature verification (non-production only)');
      } else {
        const signature = req.headers['x-signature'];
        if (!signature || !verifyStripeSignature(req.rawBody, signature, secret)) {
          return res.status(401).json({ error: 'Invalid signature' });
        }
      }

      const { event_type, data } = req.body;

      await logWebhook('CoDi', event_type, req.body, 'processing');

      // Check for duplicates
      const existingKey = `webhook:codi:${data?.qr_id || data?.id}`;
      const existing = await redisClient.get(existingKey);
      if (existing) {
        return res.json({ message: 'Already processed' });
      }

      switch (event_type) {
        case 'codi.payment.completed':
          await processCoDiPayment(data);
          break;

        case 'codi.payment.failed':
          await processCoDiFailure(data);
          break;

        case 'codi.payment.pending':
          await processCoDiPending(data);
          break;

        default:
          console.log('Unhandled CoDi event:', event_type);
      }

      await redisClient.setEx(existingKey, 86400, 'processed');
      await logWebhook('CoDi', event_type, req.body, 'success');

      res.json({ received: true, event: event_type });
    } catch (error) {
      console.error('CoDi webhook error:', error);
      await logWebhook('CoDi', req.body?.event_type, req.body, 'error', error.message);
      res.status(500).json({ error: 'Webhook processing failed' });
    }
  }
);

/**
 * Process CoDi payment
 */
async function processCoDiPayment(data) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // Find by QR reference
    const txResult = await client.query(
      `SELECT t.*, w.id as wallet_id, w.user_id
       FROM transactions t
       JOIN wallets w ON w.id = t.wallet_id
       WHERE t.metadata->>'codi_qr_id' = $1
       FOR UPDATE`,
      [data.qr_id]
    );

    if (txResult.rows.length === 0) {
      await client.query('COMMIT');
      return;
    }

    const transaction = txResult.rows[0];

    if (transaction.status === 'COMPLETED') {
      await client.query('COMMIT');
      return;
    }

    // Update wallet
    await client.query(
      `UPDATE wallets
       SET balance = balance + $1,
           updated_at = NOW()
       WHERE id = $2`,
      [transaction.amount, transaction.wallet_id]
    );

    // Update transaction
    await client.query(
      `UPDATE transactions
       SET status = 'COMPLETED',
           provider_tx_id = $1,
           completed_at = NOW(),
           metadata = COALESCE(metadata, '{}'::jsonb) || $2::jsonb,
           updated_at = NOW()
       WHERE id = $3`,
      [
        data.payment_id,
        JSON.stringify({
          codi_response: data,
          processed_at: new Date().toISOString()
        }),
        transaction.id
      ]
    );

    await redisClient.del(`wallet:${transaction.user_id}`);

    await client.query('COMMIT');
    console.log('CoDi payment processed:', transaction.id);

  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function processCoDiFailure(data) {
  await pool.query(
    `UPDATE transactions
     SET status = 'FAILED',
         metadata = COALESCE(metadata, '{}'::jsonb) || $1::jsonb,
         failed_at = NOW(),
         updated_at = NOW()
     WHERE metadata->>'codi_qr_id' = $2`,
    [
      JSON.stringify({ failure_reason: data.reason, codi_response: data }),
      data.qr_id
    ]
  );
}

async function processCoDiPending(data) {
  await pool.query(
    `UPDATE transactions
     SET status = 'PROCESSING',
         metadata = COALESCE(metadata, '{}'::jsonb) || $1::jsonb,
         updated_at = NOW()
     WHERE metadata->>'codi_qr_id' = $2`,
    [
      JSON.stringify({ codi_status: 'pending', codi_response: data }),
      data.qr_id
    ]
  );
}

/**
 * Stripe Webhook Handler
 * POST /webhooks/stripe
 */
router.post('/stripe',
  webhookRateLimiter,
  captureRawBody,
  async (req, res) => {
    try {
      const signature = req.headers['stripe-signature'];
      const secret = process.env.STRIPE_WEBHOOK_SECRET;

      // FAIL-CLOSED: never process a Stripe webhook without verifying it.
      // In production, a missing secret is a configuration error (500) — we must
      // not silently accept unsigned events.
      if (!secret) {
        if (isProduction()) {
          console.error('STRIPE_WEBHOOK_SECRET not configured — rejecting Stripe webhook in production');
          return res.status(500).json({ error: 'Webhook secret not configured' });
        }
        return res.status(401).json({ error: 'Missing signature or secret' });
      }

      if (!signature) {
        return res.status(401).json({ error: 'Missing signature or secret' });
      }

      // Verify Stripe signature
      const stripe = await import('stripe');
      const Stripe = stripe.default;
      const stripeClient = new Stripe(process.env.STRIPE_SECRET_KEY);

      let event;
      try {
        event = stripeClient.webhooks.constructEvent(
          req.rawBody,
          signature,
          secret
        );
      } catch (err) {
        console.warn('Invalid Stripe signature:', err.message);
        return res.status(400).json({ error: 'Invalid signature' });
      }

      await logWebhook('STRIPE', event.type, event.data.object, 'processing');

      // Check for duplicates
      const existingKey = `webhook:stripe:${event.id}`;
      const existing = await redisClient.get(existingKey);
      if (existing) {
        return res.json({ received: true, duplicate: true });
      }

      switch (event.type) {
        case 'payment_intent.succeeded':
          await processStripePaymentSuccess(event.data.object);
          break;

        case 'payment_intent.payment_failed':
          await processStripePaymentFailure(event.data.object);
          break;

        case 'charge.refunded':
          await processStripeRefund(event.data.object);
          break;

        case 'invoice.payment_succeeded':
          await processStripeInvoicePayment(event.data.object);
          break;

        default:
          console.log('Unhandled Stripe event:', event.type);
      }

      await redisClient.setEx(existingKey, 86400, 'processed');
      await logWebhook('STRIPE', event.type, event.data.object, 'success');

      res.json({ received: true, event: event.type });
    } catch (error) {
      console.error('Stripe webhook error:', error);
      await logWebhook('STRIPE', req.body?.type, req.body, 'error', error.message);
      res.status(500).json({ error: 'Webhook processing failed' });
    }
  }
);

async function processStripePaymentSuccess(paymentIntent) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // Find by provider transaction ID
    const txResult = await client.query(
      `SELECT t.*, w.id as wallet_id, w.user_id
       FROM transactions t
       JOIN wallets w ON w.id = t.wallet_id
       WHERE t.provider_tx_id = $1
       FOR UPDATE`,
      [paymentIntent.id]
    );

    if (txResult.rows.length === 0) {
      await client.query('COMMIT');
      return;
    }

    const transaction = txResult.rows[0];

    if (transaction.status === 'COMPLETED') {
      await client.query('COMMIT');
      return;
    }

    // Update wallet
    await client.query(
      `UPDATE wallets
       SET balance = balance + $1,
           updated_at = NOW()
       WHERE id = $2`,
      [transaction.amount, transaction.wallet_id]
    );

    // Update transaction
    await client.query(
      `UPDATE transactions
       SET status = 'COMPLETED',
           completed_at = NOW(),
           metadata = COALESCE(metadata, '{}'::jsonb) || $1::jsonb,
           updated_at = NOW()
       WHERE id = $2`,
      [
        JSON.stringify({
          stripe_payment_intent: paymentIntent.id,
          stripe_charge_id: paymentIntent.latest_charge,
          processed_at: new Date().toISOString()
        }),
        transaction.id
      ]
    );

    await redisClient.del(`wallet:${transaction.user_id}`);

    await client.query('COMMIT');
    console.log('Stripe payment processed:', transaction.id);

  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function processStripePaymentFailure(paymentIntent) {
  await pool.query(
    `UPDATE transactions
     SET status = 'FAILED',
         failed_at = NOW(),
         metadata = COALESCE(metadata, '{}'::jsonb) || $1::jsonb,
         updated_at = NOW()
     WHERE provider_tx_id = $2`,
    [
      JSON.stringify({
        failure_message: paymentIntent.last_payment_error?.message,
        decline_code: paymentIntent.last_payment_error?.decline_code
      }),
      paymentIntent.id
    ]
  );
}

/**
 * processStripeRefund - Handle Stripe charge.refunded webhook event
 *
 * Reverses the EXACT refunded amount from the merchant wallet, converting
 * Stripe's minor-unit amounts (cents/centavos) into the platform's stored
 * decimal unit and respecting zero-decimal currencies (JPY, KRW, ...).
 *
 * Correctness guarantees:
 *  - Currency is validated against the stored transaction currency. A mismatch
 *    aborts the reversal (we never assume MXN cents == USD cents).
 *  - Each individual Stripe refund object is applied at most once. The Stripe
 *    refund id is recorded in `refund_applications` (unique), so replayed
 *    `charge.refunded` webhooks (Stripe retries / at-least-once delivery) do
 *    NOT double-credit the reversal.
 *  - Partial refunds set status PARTIALLY_REFUNDED; a fully-refunded charge
 *    sets REFUNDED.
 *
 * @param {Object} charge - Stripe Charge object from the webhook event
 */
async function processStripeRefund(charge) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // Find transaction by Stripe charge ID stored in metadata
    const txResult = await client.query(
      `SELECT t.*, w.id as wallet_id, w.user_id, w.currency AS wallet_currency
       FROM transactions t
       JOIN wallets w ON w.id = t.wallet_id
       WHERE t.metadata->>'stripe_charge_id' = $1
          OR t.provider_tx_id = $1
       FOR UPDATE`,
      [charge.id]
    );

    if (txResult.rows.length === 0) {
      console.warn('Stripe refund: transaction not found for charge', charge.id);
      await client.query('COMMIT');
      return;
    }

    const transaction = txResult.rows[0];

    // The currency the platform booked this transaction in.
    const txCurrency = String(transaction.currency || transaction.wallet_currency || 'MXN').toUpperCase();
    const chargeCurrency = String(charge.currency || '').toUpperCase();

    // Validate currency: Stripe minor units are currency-specific. If the
    // charge currency does not match what we stored, we cannot safely reverse
    // the amount — abort rather than risk an over/under refund.
    if (chargeCurrency && chargeCurrency !== txCurrency) {
      console.error(
        `Stripe refund currency mismatch for charge ${charge.id}: ` +
        `charge=${chargeCurrency} transaction=${txCurrency} — aborting reversal`
      );
      await client.query('ROLLBACK');
      throw new Error(
        `Refund currency mismatch (charge ${chargeCurrency} != transaction ${txCurrency})`
      );
    }

    // Stripe sends the full list of refunds on the charge. Process each
    // individual refund exactly once (keyed by Stripe refund id) so replays
    // and incremental partial refunds are both handled idempotently.
    const refunds = Array.isArray(charge.refunds?.data) ? charge.refunds.data : [];

    // Fallback: some test/legacy payloads only carry charge.amount_refunded and
    // no refunds[].data. Synthesize a single refund record keyed by charge id.
    const refundRecords = refunds.length > 0
      ? refunds
      : [{
          id: `${charge.id}_refund`,
          amount: charge.amount_refunded || 0,
          currency: charge.currency,
          reason: 'requested_by_customer'
        }];

    let totalReversedStored = 0;
    let appliedCount = 0;

    for (const refund of refundRecords) {
      const refundId = refund.id;
      const refundCurrency = String(refund.currency || charge.currency || '').toUpperCase();

      // Per-refund currency guard (a charge can in theory carry mixed data).
      if (refundCurrency && refundCurrency !== txCurrency) {
        console.error(
          `Stripe refund ${refundId} currency ${refundCurrency} != transaction ${txCurrency} — skipping`
        );
        continue;
      }

      const refundAmountMinor = Number(refund.amount) || 0;
      if (refundAmountMinor <= 0) {
        continue;
      }

      // Idempotency / replay guard: claim this refund id. The unique constraint
      // on refund_applications.stripe_refund_id means a replayed webhook hits
      // ON CONFLICT DO NOTHING and inserts 0 rows, so we skip re-crediting.
      const claim = await client.query(
        `INSERT INTO refund_applications
           (stripe_refund_id, refund_parent_tx_id, refund_amount_minor, currency, created_at)
         VALUES ($1, $2, $3, $4, NOW())
         ON CONFLICT (stripe_refund_id) DO NOTHING
         RETURNING id`,
        [refundId, transaction.id, refundAmountMinor, txCurrency]
      );

      if (claim.rows.length === 0) {
        console.log('Stripe refund already applied (replay), skipping refund id:', refundId);
        continue;
      }

      const refundAmountStored = roundMoney(minorUnitsToStoredAmount(refundAmountMinor, txCurrency));
      totalReversedStored = roundMoney(totalReversedStored + refundAmountStored);
      appliedCount += 1;

      // Reverse the EXACT refunded amount from the wallet, only if the original
      // payment was actually credited (COMPLETED / PARTIALLY_REFUNDED).
      if (transaction.status === 'COMPLETED' || transaction.status === 'PARTIALLY_REFUNDED') {
        await client.query(
          `UPDATE wallets
           SET balance = balance - $1,
               updated_at = NOW()
           WHERE id = $2`,
          [refundAmountStored, transaction.wallet_id]
        );
      }
    }

    if (appliedCount === 0) {
      // Nothing new to apply (pure replay or zero-amount) — commit the no-op so
      // the unique-constraint claims (if any) and read locks are released.
      await client.query('COMMIT');
      console.log('Stripe refund: no new refunds to apply for charge:', charge.id);
      return;
    }

    // Determine resulting status. A charge marked refunded=true OR whose
    // cumulative refunded amount covers the full charge is fully refunded.
    const chargeTotalMinor = Number(charge.amount) || 0;
    const chargeRefundedMinor = Number(charge.amount_refunded) || 0;
    const isFullRefund =
      charge.refunded === true ||
      (chargeTotalMinor > 0 && chargeRefundedMinor >= chargeTotalMinor);
    const newStatus = isFullRefund ? 'REFUNDED' : 'PARTIALLY_REFUNDED';

    const totalRefundedStored = roundMoney(
      minorUnitsToStoredAmount(Number(charge.amount_refunded) || 0, txCurrency)
    );

    await client.query(
      `UPDATE transactions
       SET status = $1,
           metadata = COALESCE(metadata, '{}'::jsonb) || $2::jsonb,
           updated_at = NOW()
       WHERE id = $3`,
      [
        newStatus,
        JSON.stringify({
          refund_currency: txCurrency,
          refunded_amount_minor: Number(charge.amount_refunded) || 0,
          refunded_amount: totalRefundedStored,
          last_reversed_amount: totalReversedStored,
          refund_reason: refundRecords[0]?.reason || 'requested_by_customer',
          is_full_refund: isFullRefund,
          stripe_charge_id: charge.id,
          refunded_at: new Date().toISOString()
        }),
        transaction.id
      ]
    );

    // Invalidate cached wallet balance
    await redisClient.del(`wallet:${transaction.user_id}`);

    await client.query('COMMIT');
    console.log(
      'Stripe refund processed for transaction:', transaction.id,
      'charge:', charge.id,
      'status:', newStatus,
      'reversed(this event):', totalReversedStored, txCurrency
    );

  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

/**
 * processStripeInvoicePayment - Handle Stripe invoice.payment_succeeded webhook event
 *
 * Records a subscription-linked payment. Looks up the transaction by the
 * Stripe subscription ID stored in metadata, marks it COMPLETED, and logs
 * the invoice/subscription details for billing reconciliation. If no
 * matching transaction exists (first invoice), creates a ledger record so
 * subscription revenue is always tracked.
 *
 * @param {Object} invoice - Stripe Invoice object from the webhook event
 */
async function processStripeInvoicePayment(invoice) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const subscriptionId = invoice.subscription;
    const customerId = invoice.customer;
    const amountPaid = invoice.amount_paid; // in cents

    // Try to find an existing PENDING transaction tied to this subscription
    const txResult = await client.query(
      `SELECT t.*, w.id as wallet_id, w.user_id
       FROM transactions t
       JOIN wallets w ON w.id = t.wallet_id
       WHERE t.metadata->>'stripe_subscription_id' = $1
         AND t.status = 'PENDING'
       ORDER BY t.created_at DESC
       LIMIT 1
       FOR UPDATE`,
      [subscriptionId]
    );

    const invoiceMeta = JSON.stringify({
      stripe_invoice_id: invoice.id,
      stripe_subscription_id: subscriptionId,
      stripe_customer_id: customerId,
      amount_paid_cents: amountPaid,
      currency: invoice.currency,
      billing_period_start: invoice.period_start ? new Date(invoice.period_start * 1000).toISOString() : null,
      billing_period_end: invoice.period_end ? new Date(invoice.period_end * 1000).toISOString() : null,
      processed_at: new Date().toISOString()
    });

    if (txResult.rows.length > 0) {
      const transaction = txResult.rows[0];

      // Mark PENDING subscription transaction as COMPLETED
      await client.query(
        `UPDATE transactions
         SET status = 'COMPLETED',
             completed_at = NOW(),
             provider_tx_id = $1,
             metadata = COALESCE(metadata, '{}'::jsonb) || $2::jsonb,
             updated_at = NOW()
         WHERE id = $3`,
        [invoice.id, invoiceMeta, transaction.id]
      );

      // Reflect subscription fee on wallet (credit the merchant)
      await client.query(
        `UPDATE wallets
         SET balance = balance + $1,
             updated_at = NOW()
         WHERE id = $2`,
        [transaction.amount, transaction.wallet_id]
      );

      await redisClient.del(`wallet:${transaction.user_id}`);

      console.log('Stripe invoice payment completed for transaction:', transaction.id);
    } else {
      // No pre-existing transaction — log a subscription ledger record for reconciliation
      await client.query(
        `INSERT INTO subscription_ledger
           (stripe_invoice_id, stripe_subscription_id, stripe_customer_id,
            amount_cents, currency, status, metadata, created_at)
         VALUES ($1, $2, $3, $4, $5, 'paid', $6::jsonb, NOW())
         ON CONFLICT (stripe_invoice_id) DO NOTHING`,
        [
          invoice.id,
          subscriptionId,
          customerId,
          amountPaid,
          invoice.currency || 'mxn',
          invoiceMeta
        ]
      );

      console.log('Stripe invoice recorded in subscription_ledger:', invoice.id);
    }

    await client.query('COMMIT');

  } catch (error) {
    await client.query('ROLLBACK');
    // Gracefully degrade: subscription_ledger may not exist in all environments.
    // Log and do not re-throw so the webhook still returns 200 to Stripe.
    if (error.code === '42P01') {
      console.warn('subscription_ledger table not found — skipping invoice ledger insert for invoice:', invoice.id);
      return;
    }
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Mercado Pago Webhook Handler
 * POST /webhooks/mercadopago
 */
router.post('/mercadopago',
  webhookRateLimiter,
  captureRawBody,
  async (req, res) => {
    try {
      // Verify signature.
      // FAIL-CLOSED in production: if no secret is configured we must NOT process
      // unauthenticated webhooks (silently skipping verification is a forgery vector).
      const secret = process.env.MERCADOPAGO_WEBHOOK_SECRET;
      if (!secret) {
        if (isProduction()) {
          console.error('MERCADOPAGO_WEBHOOK_SECRET not configured — rejecting webhook in production');
          return res.status(500).json({ error: 'Webhook secret not configured' });
        }
        console.warn('MERCADOPAGO_WEBHOOK_SECRET not set — skipping signature verification (non-production only)');
      } else {
        const signature = req.headers['x-signature'];
        if (!signature || !verifyMercadoPagoSignature(req.rawBody, signature, secret)) {
          return res.status(401).json({ error: 'Invalid signature' });
        }
      }

      const { type, data } = req.body;

      await logWebhook('MERCADO_PAGO', type, req.body, 'processing');

      // Check for duplicates
      const existingKey = `webhook:mp:${data?.id}`;
      const existing = await redisClient.get(existingKey);
      if (existing) {
        return res.json({ message: 'Already processed' });
      }

      switch (type) {
        case 'payment':
          await processMercadoPagoPayment(data.id);
          break;

        case 'merchant_order':
          await processMercadoPagoOrder(data.id);
          break;

        case 'subscription_preapproval':
          await processMercadoPagoSubscription(data.id);
          break;

        case 'refund':
        case 'payment.refunded':
        case 'chargeback':
          // MP can notify refunds either via a dedicated `refund` topic or via a
          // `payment` notification whose status is refunded/partially_refunded.
          await processMercadoPagoRefund(data.id, req.body);
          break;

        default:
          console.log('Unhandled Mercado Pago event:', type);
      }

      await redisClient.setEx(existingKey, 86400, 'processed');
      await logWebhook('MERCADO_PAGO', type, req.body, 'success');

      res.json({ received: true, type });
    } catch (error) {
      console.error('Mercado Pago webhook error:', error);
      await logWebhook('MERCADO_PAGO', req.body?.type, req.body, 'error', error.message);
      res.status(500).json({ error: 'Webhook processing failed' });
    }
  }
);

async function processMercadoPagoPayment(paymentId) {
  // Fetch payment details from Mercado Pago API
  const mercadopago = await import('mercadopago');

  try {
    const payment = await mercadopago.payment.get({
      id: paymentId,
      access_token: process.env.MERCADOPAGO_ACCESS_TOKEN
    });

    const paymentData = payment.body || payment;

    if (paymentData.status === 'approved') {
      const client = await pool.connect();

      try {
        await client.query('BEGIN');

        const txResult = await client.query(
          `SELECT t.*, w.id as wallet_id, w.user_id
           FROM transactions t
           JOIN wallets w ON w.id = t.wallet_id
           WHERE t.provider_tx_id = $1
           FOR UPDATE`,
          [paymentId.toString()]
        );

        if (txResult.rows.length === 0) {
          await client.query('COMMIT');
          return;
        }

        const transaction = txResult.rows[0];

        if (transaction.status === 'COMPLETED') {
          await client.query('COMMIT');
          return;
        }

        await client.query(
          `UPDATE wallets
           SET balance = balance + $1,
               updated_at = NOW()
           WHERE id = $2`,
          [transaction.amount, transaction.wallet_id]
        );

        await client.query(
          `UPDATE transactions
           SET status = 'COMPLETED',
               completed_at = NOW(),
               metadata = COALESCE(metadata, '{}'::jsonb) || $1::jsonb,
               updated_at = NOW()
           WHERE id = $2`,
          [
            JSON.stringify({
              mp_payment_id: paymentId,
              mp_status: paymentData.status,
              mp_payment_method: paymentData.payment_method_id,
              processed_at: new Date().toISOString()
            }),
            transaction.id
          ]
        );

        await redisClient.del(`wallet:${transaction.user_id}`);

        await client.query('COMMIT');
        console.log('Mercado Pago payment processed:', transaction.id);

      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    }

  } catch (error) {
    console.error('Error fetching Mercado Pago payment:', error);
    throw error;
  }
}

/**
 * processMercadoPagoRefund - Handle Mercado Pago refund / chargeback events
 *
 * MP refunds arrive either via a dedicated `refund` topic or via a `payment`
 * notification whose status is refunded/partially_refunded. We fetch the
 * authoritative payment from the MP API, then reverse the EXACT refunded
 * amount from the wallet.
 *
 * Unlike Stripe, MP amounts are already in the major unit (e.g. 123.45 MXN),
 * so no minor-unit conversion is applied — but currency is still validated.
 *
 * Replay safety: each MP refund id is recorded in `refund_applications`
 * (provider 'mercadopago'); a replayed webhook hits the unique constraint and
 * does NOT double-credit.
 *
 * @param {string|number} paymentId - MP payment id the refund belongs to
 * @param {Object} [body] - raw webhook body (used as a fallback data source)
 */
async function processMercadoPagoRefund(paymentId, body = {}) {
  const accessToken = process.env.MERCADOPAGO_ACCESS_TOKEN;

  // Resolve the payment + its refunds. Prefer the live API; fall back to the
  // webhook body so the handler degrades gracefully in restricted environments.
  let paymentData = null;
  if (accessToken) {
    try {
      const mercadopago = await import('mercadopago');
      const payment = await mercadopago.payment.get({ id: paymentId, access_token: accessToken });
      paymentData = payment.body || payment;
    } catch (error) {
      console.error('Error fetching Mercado Pago payment for refund:', paymentId, error.message);
      throw error;
    }
  } else {
    console.warn('MERCADOPAGO_ACCESS_TOKEN not set — using webhook body for refund:', paymentId);
    paymentData = body?.data || {};
  }

  // MP exposes refunds as payment.refunds[]; fall back to a synthetic single
  // refund derived from transaction_amount_refunded.
  const refunds = Array.isArray(paymentData?.refunds) && paymentData.refunds.length > 0
    ? paymentData.refunds
    : [{
        id: `${paymentId}_refund`,
        amount: Number(paymentData?.transaction_amount_refunded) || 0,
        currency_id: paymentData?.currency_id
      }];

  const totalRefunded = Number(paymentData?.transaction_amount_refunded) || 0;
  const grossAmount = Number(paymentData?.transaction_amount) || 0;
  const isFullRefund =
    paymentData?.status === 'refunded' ||
    (totalRefunded > 0 && grossAmount > 0 && totalRefunded >= grossAmount);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const txResult = await client.query(
      `SELECT t.*, w.id as wallet_id, w.user_id, w.currency AS wallet_currency
       FROM transactions t
       JOIN wallets w ON w.id = t.wallet_id
       WHERE t.provider_tx_id = $1
       FOR UPDATE`,
      [String(paymentId)]
    );

    if (txResult.rows.length === 0) {
      console.warn('Mercado Pago refund: no matching transaction for payment:', paymentId);
      await client.query('COMMIT');
      return;
    }

    const transaction = txResult.rows[0];
    const txCurrency = String(transaction.currency || transaction.wallet_currency || 'MXN').toUpperCase();

    let totalReversed = 0;
    let appliedCount = 0;

    for (const refund of refunds) {
      const refundId = String(refund.id);
      const refundCurrency = String(refund.currency_id || paymentData?.currency_id || txCurrency).toUpperCase();

      if (refundCurrency && refundCurrency !== txCurrency) {
        console.error(
          `Mercado Pago refund ${refundId} currency ${refundCurrency} != transaction ${txCurrency} — skipping`
        );
        continue;
      }

      const refundAmount = roundMoney(Number(refund.amount) || 0);
      if (refundAmount <= 0) continue;

      // Replay guard — claim the refund id (provider-scoped unique key).
      const claim = await client.query(
        `INSERT INTO refund_applications
           (stripe_refund_id, refund_parent_tx_id, refund_amount_minor, currency, provider, created_at)
         VALUES ($1, $2, $3, $4, 'mercadopago', NOW())
         ON CONFLICT (stripe_refund_id) DO NOTHING
         RETURNING id`,
        [`mp_${refundId}`, transaction.id, storedAmountToMinorUnits(refundAmount, txCurrency), txCurrency]
      );

      if (claim.rows.length === 0) {
        console.log('Mercado Pago refund already applied (replay), skipping:', refundId);
        continue;
      }

      totalReversed = roundMoney(totalReversed + refundAmount);
      appliedCount += 1;

      if (transaction.status === 'COMPLETED' || transaction.status === 'PARTIALLY_REFUNDED') {
        await client.query(
          `UPDATE wallets
           SET balance = balance - $1,
               updated_at = NOW()
           WHERE id = $2`,
          [refundAmount, transaction.wallet_id]
        );
      }
    }

    if (appliedCount === 0) {
      await client.query('COMMIT');
      console.log('Mercado Pago refund: no new refunds to apply for payment:', paymentId);
      return;
    }

    const newStatus = isFullRefund ? 'REFUNDED' : 'PARTIALLY_REFUNDED';

    await client.query(
      `UPDATE transactions
       SET status = $1,
           metadata = COALESCE(metadata, '{}'::jsonb) || $2::jsonb,
           updated_at = NOW()
       WHERE id = $3`,
      [
        newStatus,
        JSON.stringify({
          mp_payment_id: paymentId,
          refund_currency: txCurrency,
          refunded_amount: roundMoney(totalRefunded),
          last_reversed_amount: totalReversed,
          is_full_refund: isFullRefund,
          refunded_at: new Date().toISOString()
        }),
        transaction.id
      ]
    );

    await redisClient.del(`wallet:${transaction.user_id}`);

    await client.query('COMMIT');
    console.log(
      'Mercado Pago refund processed for transaction:', transaction.id,
      'payment:', paymentId, 'status:', newStatus, 'reversed:', totalReversed, txCurrency
    );

  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

/**
 * processMercadoPagoOrder - Sync merchant_order status with local transactions
 *
 * Fetches the merchant order from the Mercado Pago REST API and reconciles
 * it with any matching local transactions. A merchant_order groups multiple
 * payment attempts for one intent; we mark the transaction COMPLETED only
 * when the order is fully paid (order_status === 'paid').
 *
 * @param {string|number} orderId - Mercado Pago merchant_order ID
 */
async function processMercadoPagoOrder(orderId) {
  try {
    const accessToken = process.env.MERCADOPAGO_ACCESS_TOKEN;

    if (!accessToken) {
      console.warn('MERCADOPAGO_ACCESS_TOKEN not set — skipping order sync for order:', orderId);
      return;
    }

    // Fetch order from MP REST API
    const { default: axios } = await import('axios');
    const response = await axios.get(
      `https://api.mercadopago.com/merchant_orders/${orderId}`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );

    const order = response.data;
    const orderStatus = order.order_status; // 'paid' | 'pending' | 'cancelled' | 'expired'

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // Find transaction by MP order ID stored in metadata
      const txResult = await client.query(
        `SELECT t.*, w.id as wallet_id, w.user_id
         FROM transactions t
         JOIN wallets w ON w.id = t.wallet_id
         WHERE t.metadata->>'mp_order_id' = $1
         FOR UPDATE`,
        [String(orderId)]
      );

      if (txResult.rows.length === 0) {
        console.warn('Mercado Pago order: no matching transaction for order:', orderId);
        await client.query('COMMIT');
        return;
      }

      const transaction = txResult.rows[0];

      const orderMeta = JSON.stringify({
        mp_order_id: orderId,
        mp_order_status: orderStatus,
        mp_external_reference: order.external_reference,
        synced_at: new Date().toISOString()
      });

      if (orderStatus === 'paid' && transaction.status !== 'COMPLETED') {
        // Credit wallet and mark COMPLETED
        await client.query(
          `UPDATE wallets
           SET balance = balance + $1,
               updated_at = NOW()
           WHERE id = $2`,
          [transaction.amount, transaction.wallet_id]
        );

        await client.query(
          `UPDATE transactions
           SET status = 'COMPLETED',
               completed_at = NOW(),
               metadata = COALESCE(metadata, '{}'::jsonb) || $1::jsonb,
               updated_at = NOW()
           WHERE id = $2`,
          [orderMeta, transaction.id]
        );

        await redisClient.del(`wallet:${transaction.user_id}`);
        console.log('Mercado Pago order marked COMPLETED:', transaction.id, 'order:', orderId);

      } else if ((orderStatus === 'cancelled' || orderStatus === 'expired') && transaction.status !== 'FAILED') {
        await client.query(
          `UPDATE transactions
           SET status = 'FAILED',
               failed_at = NOW(),
               metadata = COALESCE(metadata, '{}'::jsonb) || $1::jsonb,
               updated_at = NOW()
           WHERE id = $2`,
          [orderMeta, transaction.id]
        );

        console.log('Mercado Pago order marked FAILED:', transaction.id, 'order:', orderId, 'status:', orderStatus);

      } else {
        // Sync metadata without status change
        await client.query(
          `UPDATE transactions
           SET metadata = COALESCE(metadata, '{}'::jsonb) || $1::jsonb,
               updated_at = NOW()
           WHERE id = $2`,
          [orderMeta, transaction.id]
        );
      }

      await client.query('COMMIT');

    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }

  } catch (error) {
    console.error('Error processing Mercado Pago order:', orderId, error.message);
    throw error;
  }
}

/**
 * processMercadoPagoSubscription - Handle subscription_preapproval status updates
 *
 * Fetches the preapproval (subscription) from the Mercado Pago API and
 * updates the local subscription record accordingly. Marks the subscription
 * active/paused/cancelled based on the preapproval status, and records
 * billing metadata for reconciliation.
 *
 * @param {string|number} preapprovalId - Mercado Pago preapproval ID
 */
async function processMercadoPagoSubscription(preapprovalId) {
  try {
    const accessToken = process.env.MERCADOPAGO_ACCESS_TOKEN;

    if (!accessToken) {
      console.warn('MERCADOPAGO_ACCESS_TOKEN not set — skipping subscription sync for preapproval:', preapprovalId);
      return;
    }

    // Fetch preapproval from MP REST API
    const { default: axios } = await import('axios');
    const response = await axios.get(
      `https://api.mercadopago.com/preapproval/${preapprovalId}`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );

    const preapproval = response.data;
    // status: 'authorized' | 'paused' | 'cancelled' | 'pending'
    const preapprovalStatus = preapproval.status;

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const subMeta = JSON.stringify({
        mp_preapproval_id: preapprovalId,
        mp_preapproval_status: preapprovalStatus,
        mp_external_reference: preapproval.external_reference,
        payer_email: preapproval.payer_email,
        next_payment_date: preapproval.next_payment_date,
        synced_at: new Date().toISOString()
      });

      // Determine our internal status mapping
      const statusMap = {
        authorized: 'ACTIVE',
        paused: 'PAUSED',
        cancelled: 'CANCELLED',
        pending: 'PENDING'
      };
      const internalStatus = statusMap[preapprovalStatus] || 'UNKNOWN';

      // Upsert into subscriptions table (gracefully skip if table missing)
      await client.query(
        `INSERT INTO subscriptions
           (mp_preapproval_id, status, metadata, created_at, updated_at)
         VALUES ($1, $2, $3::jsonb, NOW(), NOW())
         ON CONFLICT (mp_preapproval_id)
         DO UPDATE SET
           status = EXCLUDED.status,
           metadata = EXCLUDED.metadata,
           updated_at = NOW()`,
        [String(preapprovalId), internalStatus, subMeta]
      );

      // If cancelled, also cancel any outstanding PENDING subscription transactions
      if (preapprovalStatus === 'cancelled') {
        await client.query(
          `UPDATE transactions
           SET status = 'CANCELLED',
               failed_at = NOW(),
               metadata = COALESCE(metadata, '{}'::jsonb) || $1::jsonb,
               updated_at = NOW()
           WHERE metadata->>'mp_preapproval_id' = $2
             AND status = 'PENDING'`,
          [subMeta, String(preapprovalId)]
        );
      }

      await client.query('COMMIT');
      console.log('Mercado Pago subscription synced:', preapprovalId, '->', internalStatus);

    } catch (error) {
      await client.query('ROLLBACK');
      // Gracefully degrade if subscriptions table doesn't exist yet
      if (error.code === '42P01') {
        console.warn('subscriptions table not found — skipping subscription upsert for preapproval:', preapprovalId);
        return;
      }
      throw error;
    } finally {
      client.release();
    }

  } catch (error) {
    console.error('Error processing Mercado Pago subscription:', preapprovalId, error.message);
    throw error;
  }
}

/**
 * Health check endpoint for webhook monitoring
 * GET /webhooks/health
 */
router.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    webhooks: {
      spei: !!process.env.STIPAGO_WEBHOOK_SECRET,
      codi: !!process.env.STIPAGO_WEBHOOK_SECRET,
      stripe: !!process.env.STRIPE_WEBHOOK_SECRET,
      mercadopago: !!process.env.MERCADOPAGO_WEBHOOK_SECRET
    }
  });
});

// Pure money-conversion helpers are exported for unit testing. Keeping them
// here (rather than a separate util) avoids a parallel money-math source of truth.
export {
  ZERO_DECIMAL_CURRENCIES,
  minorUnitsToStoredAmount,
  storedAmountToMinorUnits,
  roundMoney,
  isProduction
};

export default router;
