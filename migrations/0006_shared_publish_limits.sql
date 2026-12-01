-- Per-project hourly protection for shared website publishing.
-- Apply only to isolated Preview D1 after confirming the DB binding.
CREATE TABLE IF NOT EXISTS website_shared_publish_limits (
  project_hash TEXT NOT NULL,
  window_start TEXT NOT NULL,
  request_count INTEGER NOT NULL DEFAULT 0 CHECK (request_count >= 0),
  updated_at TEXT NOT NULL,
  PRIMARY KEY (project_hash, window_start)
);

CREATE INDEX IF NOT EXISTS idx_website_shared_publish_limits_window
  ON website_shared_publish_limits(window_start);
