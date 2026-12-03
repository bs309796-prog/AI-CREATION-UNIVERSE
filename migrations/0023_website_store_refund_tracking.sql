-- Track one full-refund request against the latest captured Razorpay payment attempt.
ALTER TABLE website_store_order_payments ADD COLUMN gateway_refund_id TEXT;
ALTER TABLE website_store_order_payments ADD COLUMN refund_amount_minor INTEGER CHECK(refund_amount_minor IS NULL OR refund_amount_minor > 0);
ALTER TABLE website_store_order_payments ADD COLUMN refund_status TEXT CHECK(refund_status IS NULL OR refund_status IN ('requested','pending','processed','failed'));
ALTER TABLE website_store_order_payments ADD COLUMN refund_idempotency_key TEXT;
ALTER TABLE website_store_order_payments ADD COLUMN refund_failure_description TEXT NOT NULL DEFAULT '';

CREATE UNIQUE INDEX IF NOT EXISTS idx_website_store_payment_refund_id
 ON website_store_order_payments(project_id,gateway_refund_id) WHERE gateway_refund_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_website_store_payment_refund_idempotency
 ON website_store_order_payments(project_id,refund_idempotency_key) WHERE refund_idempotency_key IS NOT NULL;
