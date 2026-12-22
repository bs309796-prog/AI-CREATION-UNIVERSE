-- Dormant replay/idempotency ledger for future owner-approved payment webhook handling.
-- No webhook route or provider is enabled by this migration.
CREATE TABLE IF NOT EXISTS website_store_payment_webhook_events (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  provider TEXT NOT NULL CHECK(length(provider) BETWEEN 1 AND 60),
  event_id TEXT NOT NULL CHECK(length(event_id) BETWEEN 1 AND 200),
  event_type TEXT NOT NULL CHECK(length(event_type) BETWEEN 1 AND 120),
  payload_sha256 TEXT NOT NULL CHECK(length(payload_sha256) = 64),
  received_at TEXT NOT NULL,
  processed_at TEXT,
  processing_status TEXT NOT NULL DEFAULT 'received'
    CHECK(processing_status IN ('received', 'processed', 'failed')),
  UNIQUE(provider, event_id)
);
CREATE INDEX IF NOT EXISTS idx_website_store_payment_webhook_events_project_received
  ON website_store_payment_webhook_events(project_id, received_at DESC);
