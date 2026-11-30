-- Cloud-saved Website Studio projects and recoverable version snapshots.
CREATE TABLE IF NOT EXISTS website_cloud_projects (
  project_id TEXT PRIMARY KEY,
  owner_key_hash TEXT NOT NULL,
  project_name TEXT NOT NULL,
  project_json TEXT NOT NULL,
  current_version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS website_cloud_project_versions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id TEXT NOT NULL,
  version INTEGER NOT NULL,
  project_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (project_id) REFERENCES website_cloud_projects(project_id) ON DELETE CASCADE,
  UNIQUE (project_id, version)
);

CREATE INDEX IF NOT EXISTS idx_website_cloud_versions_project
  ON website_cloud_project_versions(project_id, version DESC);
