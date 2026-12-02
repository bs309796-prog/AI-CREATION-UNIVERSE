-- Retain archived releases for 30 days from the moment they are archived,
-- not from their original publish date.
ALTER TABLE website_site_releases ADD COLUMN archived_at TEXT;

-- Existing archived releases receive a fresh 30-day grace period because
-- their actual archive timestamps were not recorded by earlier versions.
UPDATE website_site_releases
SET archived_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE status = 'archived' AND archived_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_website_site_releases_project_archived
  ON website_site_releases(project_id, status, archived_at);
