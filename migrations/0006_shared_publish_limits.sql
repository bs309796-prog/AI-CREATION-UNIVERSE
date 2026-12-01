-- Per-project hourly protection for shared website publishing.
-- Applying this migration to isolated Preview D1 is required before enabling shared hosting.
-- The project foreign key ensures quota rows are removed when the owner deletes the project.
CREATE TABLE IF NOT EXISTS website_shared_publish_limits (
  project_id TEXT NOT NULL,
  window_start TEXT NOT NULL,
  request_count INTEGER NOT NULL DEFAULT 0 CHECK (request_count >= 0),
  updated_at TEXT NOT NULL,
  PRIMARY KEY (project_id, window_start),
  FOREIGN KEY (project_id) REFERENCES website_cloud_projects(project_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_website_shared_publish_limits_window
  ON website_shared_publish_limits(window_start);
