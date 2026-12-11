-- Atomic per-project, per-client hourly contact form abuse counters.
-- Store only a salted hash of the edge-provided client IP, never the raw address.
CREATE TABLE IF NOT EXISTS website_contact_rate_limits (
  project_id TEXT NOT NULL,
  ip_hash TEXT NOT NULL,
  window_start TEXT NOT NULL,
  request_count INTEGER NOT NULL DEFAULT 0 CHECK (request_count >= 0),
  updated_at TEXT NOT NULL,
  PRIMARY KEY (project_id, ip_hash, window_start)
);

CREATE INDEX IF NOT EXISTS idx_website_contact_rate_limits_window
  ON website_contact_rate_limits(window_start);
