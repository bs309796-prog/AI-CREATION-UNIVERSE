-- Website Studio contact inbox tables.
-- Additive migration: does not modify existing Nexus Games tables.
CREATE TABLE IF NOT EXISTS website_contact_owners (
  project_id TEXT PRIMARY KEY,
  site_name TEXT NOT NULL DEFAULT 'Website',
  owner_key_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS website_contact_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id TEXT NOT NULL,
  sender_name TEXT NOT NULL,
  sender_email TEXT NOT NULL,
  message TEXT NOT NULL,
  ip_hash TEXT NOT NULL,
  is_read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  FOREIGN KEY (project_id) REFERENCES website_contact_owners(project_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_website_contact_messages_project_created
  ON website_contact_messages(project_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_website_contact_messages_rate
  ON website_contact_messages(project_id, ip_hash, created_at);
