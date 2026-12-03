-- Scope provider webhook idempotency to the merchant website.
-- Each tenant can own a distinct Razorpay account; event IDs must not collide across tenants.
ALTER TABLE website_store_payment_webhook_events RENAME TO website_store_payment_webhook_events_v1;

CREATE TABLE website_store_payment_webhook_events (
 id TEXT PRIMARY KEY,
 provider TEXT NOT NULL DEFAULT 'razorpay' CHECK(provider IN ('razorpay')),
 provider_event_id TEXT NOT NULL,
 project_id TEXT NOT NULL REFERENCES website_cloud_projects(project_id) ON DELETE CASCADE,
 order_id TEXT REFERENCES website_store_orders(id) ON DELETE SET NULL,
 event_type TEXT NOT NULL,
 processing_status TEXT NOT NULL DEFAULT 'received' CHECK(processing_status IN ('received','processed','ignored','failed')),
 payload_sha256 TEXT NOT NULL CHECK(length(payload_sha256)=64),
 received_at TEXT NOT NULL,
 processed_at TEXT,
 UNIQUE(provider,project_id,provider_event_id)
);

INSERT INTO website_store_payment_webhook_events
 (id,provider,provider_event_id,project_id,order_id,event_type,processing_status,payload_sha256,received_at,processed_at)
SELECT id,provider,provider_event_id,project_id,order_id,event_type,processing_status,payload_sha256,received_at,processed_at
FROM website_store_payment_webhook_events_v1;

DROP TABLE website_store_payment_webhook_events_v1;

CREATE INDEX IF NOT EXISTS idx_website_store_payment_webhooks_project
 ON website_store_payment_webhook_events(project_id,received_at DESC);
