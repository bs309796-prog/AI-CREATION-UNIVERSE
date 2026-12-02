-- Privacy-preserving daily quota for anonymous Website Studio AI generation.
-- Only a salted SHA-256 identifier is stored; raw client IP addresses are never persisted.
CREATE TABLE IF NOT EXISTS website_generation_limits (
  ip_hash TEXT NOT NULL,
  window_start TEXT NOT NULL,
  request_count INTEGER NOT NULL DEFAULT 0 CHECK (request_count >= 0),
  updated_at TEXT NOT NULL,
  PRIMARY KEY (ip_hash, window_start)
);

CREATE INDEX IF NOT EXISTS idx_website_generation_limits_window
  ON website_generation_limits(window_start);
