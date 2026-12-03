-- Tenant-scoped Website Studio media assets stored in the shared R2 bucket.
-- Apply only to an isolated Preview D1 database before enabling media upload.
CREATE TABLE IF NOT EXISTS website_media_assets (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES website_cloud_projects(project_id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  content_type TEXT NOT NULL CHECK (content_type IN ('image/jpeg', 'image/png', 'image/webp', 'image/gif')),
  byte_size INTEGER NOT NULL CHECK (byte_size > 0 AND byte_size <= 5242880),
  object_key TEXT NOT NULL UNIQUE,
  sha256 TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_website_media_assets_project_created
  ON website_media_assets(project_id, created_at DESC, id DESC);
