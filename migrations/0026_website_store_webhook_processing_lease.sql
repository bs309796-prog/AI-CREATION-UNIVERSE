-- Atomically claim each Razorpay webhook delivery before applying financial state changes.
-- A five-minute lease allows safe retry after a worker crash.
ALTER TABLE website_store_payment_webhook_events ADD COLUMN processing_started_at TEXT;

CREATE INDEX IF NOT EXISTS idx_website_store_payment_webhooks_claim
 ON website_store_payment_webhook_events(provider,project_id,processing_status,processing_started_at);
