-- Durable ledger for multiple partial/full refunds per captured payment attempt.
-- Existing full-refund columns remain for backward-compatible history; new requests
-- are tracked independently so each provider refund can be reconciled exactly once.
CREATE TABLE IF NOT EXISTS website_store_payment_refunds (
 id TEXT PRIMARY KEY,
 project_id TEXT NOT NULL REFERENCES website_cloud_projects(project_id) ON DELETE CASCADE,
 order_id TEXT NOT NULL REFERENCES website_store_orders(id) ON DELETE CASCADE,
 payment_attempt_id TEXT NOT NULL REFERENCES website_store_order_payments(id) ON DELETE CASCADE,
 gateway_payment_id TEXT NOT NULL,
 gateway_refund_id TEXT,
 amount_minor INTEGER NOT NULL CHECK(amount_minor >= 100),
 currency TEXT NOT NULL CHECK(length(currency)=3),
 status TEXT NOT NULL DEFAULT 'requested' CHECK(status IN ('requested','pending','processed','failed')),
 idempotency_key TEXT NOT NULL,
 failure_description TEXT NOT NULL DEFAULT '',
 created_at TEXT NOT NULL,
 updated_at TEXT NOT NULL,
 UNIQUE(project_id,idempotency_key)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_website_store_refunds_gateway_id
 ON website_store_payment_refunds(project_id,gateway_refund_id)
 WHERE gateway_refund_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_website_store_refunds_order_created
 ON website_store_payment_refunds(project_id,order_id,created_at DESC);

CREATE INDEX IF NOT EXISTS idx_website_store_refunds_attempt_status
 ON website_store_payment_refunds(project_id,payment_attempt_id,status);
