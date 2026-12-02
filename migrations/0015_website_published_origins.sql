-- Verified publishing origins allowed to call tenant-scoped public Website Studio APIs.
CREATE TABLE IF NOT EXISTS website_published_origins (
  hostname TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES website_cloud_projects(project_id) ON DELETE CASCADE,
  provider TEXT NOT NULL CHECK(provider IN ('pages','shared')),
  is_active INTEGER NOT NULL DEFAULT 0 CHECK(is_active IN (0,1)),
  verified_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_website_published_origins_project
 ON website_published_origins(project_id,is_active,verified_at);
