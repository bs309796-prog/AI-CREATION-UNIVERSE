-- Tenant-isolated encrypted payment credentials. Gateway activation remains disabled until verified checkout/webhooks are implemented.
CREATE TABLE IF NOT EXISTS website_store_payment_accounts (
 project_id TEXT PRIMARY KEY REFERENCES website_cloud_projects(project_id) ON DELETE CASCADE,
 provider TEXT NOT NULL DEFAULT 'razorpay' CHECK(provider IN ('razorpay')),
 key_id TEXT NOT NULL,
 encrypted_key_secret TEXT NOT NULL,
 encrypted_webhook_secret TEXT NOT NULL,
 credential_version INTEGER NOT NULL DEFAULT 1 CHECK(credential_version=1),
 enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0,1)),
 created_at TEXT NOT NULL,
 updated_at TEXT NOT NULL
);
