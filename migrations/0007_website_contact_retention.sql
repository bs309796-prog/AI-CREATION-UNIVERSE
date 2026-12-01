-- Per-website Owner Inbox retention preferences.
-- New inboxes default to 90 days when no explicit row exists.
CREATE TABLE IF NOT EXISTS website_contact_retention (
  project_id TEXT PRIMARY KEY,
  retention_days INTEGER NOT NULL DEFAULT 90
    CHECK (retention_days IN (30, 90, 180, 365)),
  updated_at TEXT NOT NULL,
  FOREIGN KEY (project_id) REFERENCES website_contact_owners(project_id) ON DELETE CASCADE
);
