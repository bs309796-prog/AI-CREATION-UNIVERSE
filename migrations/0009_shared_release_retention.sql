-- Coordinate shared release retention cleanup with concurrent rollbacks.
-- A cleanup lock prevents a release from being restored while its R2 objects are being removed.
CREATE TABLE IF NOT EXISTS website_site_release_cleanup (
  project_id TEXT NOT NULL,
  release_id TEXT NOT NULL,
  locked_at TEXT NOT NULL,
  PRIMARY KEY (project_id, release_id),
  FOREIGN KEY (project_id, release_id)
    REFERENCES website_site_releases(project_id, release_id)
    ON DELETE CASCADE
);
