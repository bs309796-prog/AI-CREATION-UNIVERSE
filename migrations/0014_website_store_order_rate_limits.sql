CREATE TABLE IF NOT EXISTS website_store_order_rate_limits (
 project_id TEXT NOT NULL REFERENCES website_cloud_projects(project_id) ON DELETE CASCADE,
 ip_hash TEXT NOT NULL,
 window_start INTEGER NOT NULL,
 attempt_count INTEGER NOT NULL DEFAULT 0 CHECK(attempt_count>=0),
 updated_at TEXT NOT NULL,
 PRIMARY KEY(project_id,ip_hash)
);
