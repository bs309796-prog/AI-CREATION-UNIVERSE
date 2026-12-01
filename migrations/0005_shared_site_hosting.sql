-- Shared multi-tenant published-site routing and immutable release metadata.
-- Apply only to an isolated Preview D1 database after the Preview binding is verified.
CREATE TABLE IF NOT EXISTS website_site_releases (
  project_id TEXT NOT NULL,
  release_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('uploading', 'published', 'failed', 'archived')),
  manifest_json TEXT NOT NULL CHECK (json_valid(manifest_json)),
  created_at TEXT NOT NULL,
  PRIMARY KEY (project_id, release_id),
  FOREIGN KEY (project_id) REFERENCES website_cloud_projects(project_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_website_site_releases_project_status_created
  ON website_site_releases(project_id, status, created_at DESC);

CREATE TABLE IF NOT EXISTS website_site_settings (
  project_id TEXT PRIMARY KEY,
  current_release_id TEXT,
  site_status TEXT NOT NULL DEFAULT 'draft'
    CHECK (site_status IN ('draft', 'published', 'suspended')),
  platform_slug TEXT UNIQUE,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (project_id) REFERENCES website_cloud_projects(project_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS website_site_domains (
  hostname TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  domain_type TEXT NOT NULL CHECK (domain_type IN ('platform', 'custom')),
  verification_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (verification_status IN ('pending', 'verified', 'failed')),
  tls_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (tls_status IN ('pending', 'active', 'failed')),
  is_primary INTEGER NOT NULL DEFAULT 0 CHECK (is_primary IN (0, 1)),
  created_at TEXT NOT NULL,
  verified_at TEXT,
  FOREIGN KEY (project_id) REFERENCES website_cloud_projects(project_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_website_site_domains_project
  ON website_site_domains(project_id, verification_status, tls_status);

CREATE UNIQUE INDEX IF NOT EXISTS idx_website_site_domains_one_primary
  ON website_site_domains(project_id)
  WHERE is_primary = 1;
