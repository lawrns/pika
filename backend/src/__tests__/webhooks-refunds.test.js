import { describe, it, expect, vi, beforeEach } from 'vitest';

// ────────────────────────────────────────────────────────────────────────────
// Stateful mock Postgres pool.
//
// We model just enough of the schema to prove the refund math + idempotency:
//   - one wallet row with a numeric balance
//   - one transaction row (status + currency)
//   - a refund_applications set keyed by stripe_refund_id (UNIQUE constraint)
//
// The handler talks to the DB only through pool.connect() -> client.query(sql, params),
// so we route on the SQL text the production code actually emits.
// ────────────────────────────────────────────────────────────────────────────
const db = {
  wallet: { id: 'wlt-1', user_id: 'usr-1', currency: 'MXN', balance: 0 },
  transaction: {
    id: 'tx-1',
    status: 'COMPLETED',
    amount: '1000.00',
    currency: 'MXN',
    wallet_id: 'wlt-1',
    user_id: 'usr-1',
    provider_tx_id: 'ch_test_1',
    metadata: { stripe_charge_id: 'ch_test_1' }
  },
  refundApplications: new Set(), // set of stripe_refund_id (UNIQUE)
  refundAudit: []                // recorded refund_applications inserts (audit columns)
};

function makeClient() {
  return {
    query: vi.fn(async (sql, params = []) => {
      const s = String(sql);

      if (/^\s*(BEGIN|COMMIT|ROLLBACK)/i.test(s)) return { rows: [] };

      // Transaction lookup (Stripe path joins wallet currency)
      if (/SELECT[\s\S]*FROM\s+transactions[\s\S]*FOR UPDATE/i.test(s)) {
        return {
          rows: [{
            ...db.transaction,
            wallet_id: db.wallet.id,
            user_id: db.wallet.user_id,
            wallet_currency: db.wallet.currency
          }]
        };
      }

      // Claim a refund id — emulates UNIQUE + ON CONFLICT DO NOTHING RETURNING id
      if (/INSERT INTO refund_applications/i.test(s)) {
        const refundId = params[0];
        if (db.refundApplications.has(refundId)) {
          return { rows: [] }; // conflict — already applied
        }
        db.refundApplications.add(refundId);
        // Record the audit columns so tests can assert minor-unit correctness.
        // Params: [stripe_refund_id, parent_tx_id, refund_amount_minor, currency, ...]
        db.refundAudit.push({
          refund_id: params[0],
          refund_amount_minor: params[2],
          currency: params[3]
        });
        return { rows: [{ id: `ra-${db.refundApplications.size}` }] };
      }

      // Wallet balance reversal: balance = balance - $1
      if (/UPDATE wallets[\s\S]*balance\s*=\s*balance\s*-\s*\$1/i.test(s)) {
        db.wallet.balance = Math.round((db.wallet.balance - Number(params[0])) * 100) / 100;
        return { rows: [] };
      }

      // Transaction status update
      if (/UPDATE transactions[\s\S]*SET status/i.test(s)) {
        db.transaction.status = params[0];
        return { rows: [] };
      }

      return { rows: [] };
    }),
    release: vi.fn()
  };
}

let currentClient = makeClient();

vi.mock('../config/database.js', () => ({
  default: {
    connect: vi.fn(async () => currentClient),
    query: vi.fn(async () => ({ rows: [] }))
  }
}));

vi.mock('../config/redis.js', () => ({
  default: {
    get: vi.fn().mockResolvedValue(null),
    set: vi.fn().mockResolvedValue(null),
    setEx: vi.fn().mockResolvedValue(null),
    del: vi.fn().mockResolvedValue(null),
    on: vi.fn(),
    connect: vi.fn()
  },
  connectRedis: vi.fn().mockResolvedValue(true),
  redisAvailable: false
}));

vi.mock('ioredis', () => {
  const Redis = vi.fn(() => ({ call: vi.fn(), on: vi.fn() }));
  return { default: Redis };
});

// Mock the Stripe SDK so constructEvent returns whatever event we stage.
// Use a global the factory can read at call-time (vi.mock is hoisted, so it
// cannot close over module-scoped `let`s reliably).
vi.mock('stripe', () => {
  class StripeMock {
    constructor() {
      this.webhooks = {
        constructEvent: () => {
          const ev = globalThis.__stagedStripeEvent;
          if (!ev) throw new Error('no staged event');
          return ev;
        }
      };
    }
  }
  return { default: StripeMock };
});

import request from 'supertest';
import express from 'express';
import webhooksRouter, { storedAmountToMinorUnits } from '../routes/webhooks.js';

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    req.rawBody = JSON.stringify(req.body || {});
    next();
  });
  app.use('/webhooks', webhooksRouter);
  return app;
}

function resetDb(overrides = {}) {
  db.wallet = { id: 'wlt-1', user_id: 'usr-1', currency: 'MXN', balance: 1000, ...(overrides.wallet || {}) };
  db.transaction = {
    id: 'tx-1',
    status: 'COMPLETED',
    amount: '1000.00',
    currency: 'MXN',
    wallet_id: 'wlt-1',
    user_id: 'usr-1',
    provider_tx_id: 'ch_test_1',
    metadata: { stripe_charge_id: 'ch_test_1' },
    ...(overrides.transaction || {})
  };
  db.refundApplications = new Set();
  db.refundAudit = [];
  currentClient = makeClient();
}

async function postStripeEvent(event) {
  globalThis.__stagedStripeEvent = event;
  process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test';
  process.env.STRIPE_SECRET_KEY = 'sk_test_fake';
  const app = buildApp();
  return request(app)
    .post('/webhooks/stripe')
    .set('stripe-signature', 'sig_ok')
    .set('Content-Type', 'application/json')
    .send(event.data.object);
}

beforeEach(() => {
  vi.clearAllMocks();
  globalThis.__stagedStripeEvent = null;
  delete process.env.NODE_ENV;
  resetDb();
});

// ════════════════════════════════════════════════════════════════════════════
// (a) Partial refund: a partial USD-cents amount on a USD transaction reverses
//     the correct converted (cents -> dollars) amount.  Also proves cents
//     conversion: 25000 cents must become 250.00, NOT 25000.
// ════════════════════════════════════════════════════════════════════════════
describe('partial refund converts minor units correctly', () => {
  it('credits the exact converted partial amount and sets PARTIALLY_REFUNDED', async () => {
    // Transaction was a 1000.00 USD payment; wallet currently holds 1000.
    resetDb({
      wallet: { currency: 'USD', balance: 1000 },
      transaction: { currency: 'USD', amount: '1000.00' }
    });

    // Stripe partial refund of $250.00 == 25000 cents.
    const charge = {
      id: 'ch_test_1',
      currency: 'usd',
      amount: 100000,            // $1000.00 in cents
      amount_refunded: 25000,    // $250.00 in cents
      refunded: false,
      refunds: { data: [{ id: 're_1', amount: 25000, currency: 'usd', reason: 'requested_by_customer' }] }
    };

    const res = await postStripeEvent({ id: 'evt_1', type: 'charge.refunded', data: { object: charge } });
    expect(res.status).toBe(200);

    // 1000 - 250.00 = 750.00  (NOT 1000 - 25000)
    expect(db.wallet.balance).toBe(750);
    expect(db.transaction.status).toBe('PARTIALLY_REFUNDED');
  });

  it('reverses the correct converted amount when the txn is MXN (not raw cents)', async () => {
    // Transaction denominated in MXN; partial refund of 500.00 MXN = 50000 centavos.
    resetDb({
      wallet: { currency: 'MXN', balance: 1000 },
      transaction: { currency: 'MXN', amount: '1000.00' }
    });

    const charge = {
      id: 'ch_test_1',
      currency: 'mxn',
      amount: 100000,
      amount_refunded: 50000,    // 500.00 MXN in centavos
      refunded: false,
      refunds: { data: [{ id: 're_mxn_1', amount: 50000, currency: 'mxn' }] }
    };

    const res = await postStripeEvent({ id: 'evt_mxn', type: 'charge.refunded', data: { object: charge } });
    expect(res.status).toBe(200);

    expect(db.wallet.balance).toBe(500); // 1000 - 500.00
    expect(db.transaction.status).toBe('PARTIALLY_REFUNDED');
  });

  it('respects zero-decimal currencies (JPY) — no division by 100', async () => {
    resetDb({
      wallet: { currency: 'JPY', balance: 5000 },
      transaction: { currency: 'JPY', amount: '5000' }
    });

    // JPY is zero-decimal: 2000 means ¥2000, not ¥20.00.
    const charge = {
      id: 'ch_test_1',
      currency: 'jpy',
      amount: 5000,
      amount_refunded: 2000,
      refunded: false,
      refunds: { data: [{ id: 're_jpy_1', amount: 2000, currency: 'jpy' }] }
    };

    const res = await postStripeEvent({ id: 'evt_jpy', type: 'charge.refunded', data: { object: charge } });
    expect(res.status).toBe(200);

    expect(db.wallet.balance).toBe(3000); // 5000 - 2000 (no /100)
  });

  it('rejects a USD refund against an MXN transaction (currency mismatch)', async () => {
    resetDb({
      wallet: { currency: 'MXN', balance: 1000 },
      transaction: { currency: 'MXN', amount: '1000.00' }
    });

    const charge = {
      id: 'ch_test_1',
      currency: 'usd',           // mismatch vs MXN transaction
      amount: 100000,
      amount_refunded: 25000,
      refunded: false,
      refunds: { data: [{ id: 're_mismatch', amount: 25000, currency: 'usd' }] }
    };

    const res = await postStripeEvent({ id: 'evt_mismatch', type: 'charge.refunded', data: { object: charge } });

    // Handler throws on mismatch → route returns 500, and balance is untouched.
    expect(res.status).toBe(500);
    expect(db.wallet.balance).toBe(1000);
  });
});

// ════════════════════════════════════════════════════════════════════════════
// (b) Full refund is exact.
// ════════════════════════════════════════════════════════════════════════════
describe('full refund is exact', () => {
  it('reverses the full amount and sets REFUNDED', async () => {
    resetDb({
      wallet: { currency: 'USD', balance: 1000 },
      transaction: { currency: 'USD', amount: '1000.00' }
    });

    const charge = {
      id: 'ch_test_1',
      currency: 'usd',
      amount: 100000,
      amount_refunded: 100000,   // full $1000.00
      refunded: true,
      refunds: { data: [{ id: 're_full', amount: 100000, currency: 'usd' }] }
    };

    const res = await postStripeEvent({ id: 'evt_full', type: 'charge.refunded', data: { object: charge } });
    expect(res.status).toBe(200);

    expect(db.wallet.balance).toBe(0); // 1000 - 1000.00 exactly
    expect(db.transaction.status).toBe('REFUNDED');
  });
});

// ════════════════════════════════════════════════════════════════════════════
// (c) Replayed refund webhook does NOT double-credit.
// ════════════════════════════════════════════════════════════════════════════
describe('replayed refund webhook does not double-credit', () => {
  it('applies the reversal only once across two identical deliveries', async () => {
    resetDb({
      wallet: { currency: 'USD', balance: 1000 },
      transaction: { currency: 'USD', amount: '1000.00' }
    });

    const charge = {
      id: 'ch_test_1',
      currency: 'usd',
      amount: 100000,
      amount_refunded: 40000,    // $400.00
      refunded: false,
      refunds: { data: [{ id: 're_replay', amount: 40000, currency: 'usd' }] }
    };
    const event = { id: 'evt_replay', type: 'charge.refunded', data: { object: charge } };

    // First delivery
    const res1 = await postStripeEvent(event);
    expect(res1.status).toBe(200);
    expect(db.wallet.balance).toBe(600); // 1000 - 400.00

    // Replay (Stripe retries the same event / refund id)
    const res2 = await postStripeEvent(event);
    expect(res2.status).toBe(200);

    // Balance unchanged — refund id already in refund_applications
    expect(db.wallet.balance).toBe(600);
  });
});

// ════════════════════════════════════════════════════════════════════════════
// (d) Missing signature secret rejects in production mode.
// ════════════════════════════════════════════════════════════════════════════
describe('missing webhook secret fails closed in production', () => {
  it('Stripe: rejects with 500 when STRIPE_WEBHOOK_SECRET is empty in production', async () => {
    process.env.NODE_ENV = 'production';
    delete process.env.STRIPE_WEBHOOK_SECRET;
    const app = buildApp();

    const res = await request(app)
      .post('/webhooks/stripe')
      .set('stripe-signature', 'sig')
      .set('Content-Type', 'application/json')
      .send({ type: 'charge.refunded' });

    expect(res.status).toBe(500);
    expect(res.body.error).toMatch(/secret not configured/i);
  });

  it('Mercado Pago: rejects with 500 when MERCADOPAGO_WEBHOOK_SECRET is empty in production', async () => {
    process.env.NODE_ENV = 'production';
    delete process.env.MERCADOPAGO_WEBHOOK_SECRET;
    const app = buildApp();

    const res = await request(app)
      .post('/webhooks/mercadopago')
      .set('Content-Type', 'application/json')
      .send({ type: 'payment', data: { id: '1' } });

    expect(res.status).toBe(500);
    expect(res.body.error).toMatch(/secret not configured/i);
  });

  it('Mercado Pago: still skips verification when secret empty in non-production', async () => {
    delete process.env.NODE_ENV;
    delete process.env.MERCADOPAGO_WEBHOOK_SECRET;
    const app = buildApp();

    const res = await request(app)
      .post('/webhooks/mercadopago')
      .set('Content-Type', 'application/json')
      .send({ type: 'some_unknown_type', data: { id: '42' } });

    expect(res.status).toBe(200);
  });
});

// ════════════════════════════════════════════════════════════════════════════
// Mercado Pago refund handler (major-unit amounts, no /100 conversion).
// ════════════════════════════════════════════════════════════════════════════
describe('Mercado Pago refund handler', () => {
  it('reverses the exact major-unit partial refund amount', async () => {
    resetDb({
      wallet: { currency: 'MXN', balance: 1000 },
      transaction: {
        currency: 'MXN',
        amount: '1000.00',
        provider_tx_id: 'mp_pay_1',
        metadata: {}
      }
    });
    delete process.env.MERCADOPAGO_ACCESS_TOKEN; // force webhook-body fallback

    const app = buildApp();
    const body = {
      type: 'refund',
      data: {
        id: 'mp_pay_1',
        status: 'partially_refunded',
        transaction_amount: 1000,
        transaction_amount_refunded: 300,
        currency_id: 'MXN',
        refunds: [{ id: 'rf_1', amount: 300, currency_id: 'MXN' }]
      }
    };

    const res = await request(app)
      .post('/webhooks/mercadopago')
      .set('Content-Type', 'application/json')
      .send(body);

    expect(res.status).toBe(200);
    expect(db.wallet.balance).toBe(700); // 1000 - 300 (no /100 for MP)
    expect(db.transaction.status).toBe('PARTIALLY_REFUNDED');
  });

  it('records the audit minor-units correctly for a 2-decimal currency (MXN)', async () => {
    resetDb({
      wallet: { currency: 'MXN', balance: 1000 },
      transaction: { currency: 'MXN', amount: '1000.00', provider_tx_id: 'mp_pay_mxn', metadata: {} }
    });
    delete process.env.MERCADOPAGO_ACCESS_TOKEN;

    const app = buildApp();
    const res = await request(app)
      .post('/webhooks/mercadopago')
      .set('Content-Type', 'application/json')
      .send({
        type: 'refund',
        data: {
          id: 'mp_pay_mxn',
          status: 'partially_refunded',
          transaction_amount: 1000,
          transaction_amount_refunded: 250.5,
          currency_id: 'MXN',
          refunds: [{ id: 'rf_mxn', amount: 250.5, currency_id: 'MXN' }]
        }
      });

    expect(res.status).toBe(200);
    // MXN has 2 decimals: 250.50 major == 25050 centavos.
    expect(db.refundAudit).toHaveLength(1);
    expect(db.refundAudit[0].refund_amount_minor).toBe(25050);
    expect(db.refundAudit[0].currency).toBe('MXN');
  });

  it('records the audit minor-units correctly for a zero-decimal currency (CLP)', async () => {
    // Zero-decimal currency: the major unit IS the minor unit. A CLP 1000
    // refund must be audited as 1000 minor units, NOT 100000 (the *100 bug).
    resetDb({
      wallet: { currency: 'CLP', balance: 5000 },
      transaction: { currency: 'CLP', amount: '5000', provider_tx_id: 'mp_pay_clp', metadata: {} }
    });
    delete process.env.MERCADOPAGO_ACCESS_TOKEN;

    const app = buildApp();
    const res = await request(app)
      .post('/webhooks/mercadopago')
      .set('Content-Type', 'application/json')
      .send({
        type: 'refund',
        data: {
          id: 'mp_pay_clp',
          status: 'partially_refunded',
          transaction_amount: 5000,
          transaction_amount_refunded: 1000,
          currency_id: 'CLP',
          refunds: [{ id: 'rf_clp', amount: 1000, currency_id: 'CLP' }]
        }
      });

    expect(res.status).toBe(200);
    // Wallet reversal is in major units (unchanged behaviour): 5000 - 1000 = 4000.
    expect(db.wallet.balance).toBe(4000);
    // Audit must be the true minor value for CLP: 1000, not 100000.
    expect(db.refundAudit).toHaveLength(1);
    expect(db.refundAudit[0].refund_amount_minor).toBe(1000);
    expect(db.refundAudit[0].currency).toBe('CLP');
  });
});

// ════════════════════════════════════════════════════════════════════════════
// storedAmountToMinorUnits — pure helper (inverse of minorUnitsToStoredAmount).
// Audit columns are BIGINT minor units; zero-decimal currencies must NOT be *100.
// ════════════════════════════════════════════════════════════════════════════
describe('storedAmountToMinorUnits helper', () => {
  it('multiplies 2-decimal currencies by 100', () => {
    expect(storedAmountToMinorUnits(123.45, 'MXN')).toBe(12345);
    expect(storedAmountToMinorUnits(250.5, 'USD')).toBe(25050);
  });

  it('does NOT scale zero-decimal currencies', () => {
    expect(storedAmountToMinorUnits(1000, 'CLP')).toBe(1000);
    expect(storedAmountToMinorUnits(2000, 'JPY')).toBe(2000);
  });

  it('rounds to avoid binary float drift', () => {
    // 19.99 * 100 === 1998.9999999999998 in IEEE-754 — must round to 1999.
    expect(storedAmountToMinorUnits(19.99, 'MXN')).toBe(1999);
  });
});
