import express from 'express';
import crypto from 'crypto';
import pool from '../config/database.js';
import { captureRawBody } from '../middleware/webhookSecurity.js';
import { webhookRateLimiter } from '../middleware/rateLimiter.js';
import redisClient from '../config/redis.js';

const router = express.Router();

/**
 * Log webhook for debugging and compliance
 */
async function logWebhook(provider, event, payload, status, error = null) {
  try {
    await pool.query(
      `INSERT INTO webhook_logs (event, provider, payload, processed, http_status, error, received_at)
       VALUES ($1, $2, $3, $4, $5, $6, NOW())`,
      [
        event,
        provider.toUpperCase(),
        JSON.stringify(payload),
        status === 'success',
        status === 'success' ? 200 : 500,
        error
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
      // Verify webhook signature if configured
      const secret = process.env.STIPAGO_WEBHOOK_SECRET;
      if (secret) {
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
      // Verify signature
      const secret = process.env.STIPAGO_WEBHOOK_SECRET;
      if (secret) {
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

      if (!signature || !secret) {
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
 * Updates the matching transaction to REFUNDED status, logs the refund
 * metadata (refund ID, amount, reason), and reverses the wallet balance
 * if the transaction was previously COMPLETED.
 *
 * @param {Object} charge - Stripe Charge object from the webhook event
 */
async function processStripeRefund(charge) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // Find transaction by Stripe charge ID stored in metadata
    const txResult = await client.query(
      `SELECT t.*, w.id as wallet_id, w.user_id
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

    // Idempotency: skip if already refunded
    if (transaction.status === 'REFUNDED') {
      console.log('Stripe refund already processed for transaction:', transaction.id);
      await client.query('COMMIT');
      return;
    }

    // Extract the most-recent refund from the charge object
    const latestRefund = charge.refunds?.data?.[0] || {};
    const refundedAmountCents = charge.amount_refunded || 0;
    const isFullRefund = charge.refunded === true;

    // Reverse wallet balance only if payment was previously completed
    if (transaction.status === 'COMPLETED') {
      await client.query(
        `UPDATE wallets
         SET balance = balance - $1,
             updated_at = NOW()
         WHERE id = $2`,
        [transaction.amount, transaction.wallet_id]
      );
    }

    // Update transaction status to REFUNDED
    await client.query(
      `UPDATE transactions
       SET status = 'REFUNDED',
           metadata = COALESCE(metadata, '{}'::jsonb) || $1::jsonb,
           updated_at = NOW()
       WHERE id = $2`,
      [
        JSON.stringify({
          refund_id: latestRefund.id,
          refunded_amount_cents: refundedAmountCents,
          refund_reason: latestRefund.reason || charge.refunds?.data?.[0]?.reason || 'requested_by_customer',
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
    console.log('Stripe refund processed for transaction:', transaction.id, 'charge:', charge.id);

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
      // Verify signature
      const secret = process.env.MERCADOPAGO_WEBHOOK_SECRET;
      if (secret) {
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

export default router;
