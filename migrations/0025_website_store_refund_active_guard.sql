-- Serialize unresolved refund requests per captured payment attempt.
-- Processed/failed refunds do not block a later, separately idempotent refund.
CREATE UNIQUE INDEX IF NOT EXISTS idx_website_store_refunds_one_active_per_attempt
 ON website_store_payment_refunds(project_id,payment_attempt_id)
 WHERE status IN ('requested','pending');
