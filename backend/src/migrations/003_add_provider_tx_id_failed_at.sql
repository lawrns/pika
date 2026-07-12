-- Migration 003: Add provider_tx_id and failed_at to transactions
--
-- Context (schema drift P0):
--   webhooks.js Stripe handler queries WHERE provider_tx_id = $1 and sets
--   failed_at = NOW() on failure, but neither column existed in transactions
--   (schema.sql) on a fresh deploy, causing every payment-success and
--   payment-failure webhook to silently fail.
--
-- This migration is ADDITIVE ONLY (no data loss on any existing row).
-- Apply with: psql $DATABASE_URL < migrations/003_add_provider_tx_id_failed_at.sql
-- NOTE: Do not apply in production without founder approval.

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'transactions' AND column_name = 'provider_tx_id'
  ) THEN
    ALTER TABLE transactions ADD COLUMN provider_tx_id VARCHAR(255);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'transactions' AND column_name = 'failed_at'
  ) THEN
    ALTER TABLE transactions ADD COLUMN failed_at TIMESTAMP;
  END IF;
END $$;

-- Index for webhook success lookup: WHERE provider_tx_id = $1
CREATE INDEX IF NOT EXISTS idx_transactions_provider_tx_id
  ON transactions(provider_tx_id)
  WHERE provider_tx_id IS NOT NULL;

COMMENT ON COLUMN transactions.provider_tx_id IS
  'External payment provider transaction ID (Stripe PaymentIntent id, MP payment id, SPEI tracking key, etc.)';

COMMENT ON COLUMN transactions.failed_at IS
  'Timestamp when the transaction was marked FAILED; set by webhook failure handlers';
