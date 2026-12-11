-- Cloudflare for SaaS custom-hostname lifecycle metadata for shared Worker hosting.
-- Apply only after an isolated Preview D1 database is provisioned.
ALTER TABLE website_site_domains ADD COLUMN provider_hostname_id TEXT;
ALTER TABLE website_site_domains ADD COLUMN ownership_verification_json TEXT;
ALTER TABLE website_site_domains ADD COLUMN ssl_validation_json TEXT;
ALTER TABLE website_site_domains ADD COLUMN updated_at TEXT;
