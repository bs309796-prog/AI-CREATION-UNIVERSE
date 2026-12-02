-- Platform identity mapping and account-based Website Studio usage.
ALTER TABLE website_cloud_projects ADD COLUMN owner_user_id TEXT;
CREATE INDEX IF NOT EXISTS idx_website_cloud_projects_owner_user
 ON website_cloud_projects(owner_user_id,updated_at DESC);

CREATE TABLE IF NOT EXISTS acu_user_profiles (
 user_id TEXT PRIMARY KEY,
 email TEXT NOT NULL DEFAULT '',
 display_name TEXT NOT NULL DEFAULT '',
 avatar_url TEXT NOT NULL DEFAULT '',
 email_verified INTEGER NOT NULL DEFAULT 0 CHECK(email_verified IN (0,1)),
 created_at TEXT NOT NULL,
 updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS acu_user_generation_limits (
 user_id TEXT NOT NULL,
 window_start TEXT NOT NULL,
 request_count INTEGER NOT NULL DEFAULT 0 CHECK(request_count>=0),
 updated_at TEXT NOT NULL,
 PRIMARY KEY(user_id,window_start)
);
CREATE INDEX IF NOT EXISTS idx_acu_user_generation_limits_window
 ON acu_user_generation_limits(window_start);
