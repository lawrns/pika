-- Migration: Add refund_applications table + partial-refund support
--
-- Fixes silent over/under-refunds and webhook-replay double-credits by tracking
-- every individual provider refund (Stripe / Mercado Pago) that has been applied
-- to a transaction. One row per provider refund id; the UNIQUE constraint makes
-- replayed refund webhooks a no-op.

CREATE TABLE IF NOT EXISTS refund_applications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  stripe_refund_id VARCHAR(255) UNIQUE NOT NULL, -- provider refund id (mp_* for Mercado Pago)
  refund_parent_tx_id UUID NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
  refund_amount_minor BIGINT NOT NULL,           -- refunded amount in minor units (cents)
  currency VARCHAR(3) NOT NULL DEFAULT 'MXN',
  provider VARCHAR(20) NOT NULL DEFAULT 'stripe',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_refund_applications_parent_tx
  ON refund_applications(refund_parent_tx_id);

CREATE UNIQUE INDEX IF NOT EXISTS idx_refund_applications_refund_id
  ON refund_applications(stripe_refund_id);

-- Allow the new transaction status used for partial refunds. The transactions
-- table stores status as a VARCHAR (no enum), so no type change is required;
-- this comment documents the new value for reviewers.
-- transactions.status may now be 'PARTIALLY_REFUNDED' in addition to existing values.

COMMENT ON TABLE refund_applications IS
  'One row per applied provider refund; UNIQUE(stripe_refund_id) prevents webhook-replay double-credit';
