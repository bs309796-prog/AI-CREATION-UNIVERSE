-- Tenant-scoped Razorpay payment attempts and webhook idempotency.
-- Existing COD order schema is preserved; online payment metadata is stored separately
-- until the checkout integration can safely map legacy order fields.
CREATE TABLE IF NOT EXISTS website_store_order_payments (
 id TEXT PRIMARY KEY,
 project_id TEXT NOT NULL REFERENCES website_cloud_projects(project_id) ON DELETE CASCADE,
 order_id TEXT NOT NULL UNIQUE REFERENCES website_store_orders(id) ON DELETE CASCADE,
 provider TEXT NOT NULL DEFAULT 'razorpay' CHECK(provider IN ('razorpay')),
 payment_method TEXT NOT NULL DEFAULT 'razorpay' CHECK(payment_method IN ('razorpay')),
 gateway_order_id TEXT NOT NULL,
 gateway_payment_id TEXT,
 amount_minor INTEGER NOT NULL CHECK(amount_minor > 0),
 currency TEXT NOT NULL CHECK(length(currency)=3),
 status TEXT NOT NULL DEFAULT 'created' CHECK(status IN ('created','authorized','captured','failed','refunded')),
 idempotency_key TEXT NOT NULL,
 failure_code TEXT NOT NULL DEFAULT '',
 failure_description TEXT NOT NULL DEFAULT '',
 created_at TEXT NOT NULL,
 updated_at TEXT NOT NULL,
 UNIQUE(project_id,gateway_order_id),
 UNIQUE(project_id,idempotency_key),
 UNIQUE(project_id,gateway_payment_id)
);
CREATE INDEX IF NOT EXISTS idx_website_store_order_payments_project_status
 ON website_store_order_payments(project_id,status,updated_at DESC);

CREATE TABLE IF NOT EXISTS website_store_payment_webhook_events (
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
 UNIQUE(provider,provider_event_id)
);
CREATE INDEX IF NOT EXISTS idx_website_store_payment_webhooks_project
 ON website_store_payment_webhook_events(project_id,received_at DESC);
