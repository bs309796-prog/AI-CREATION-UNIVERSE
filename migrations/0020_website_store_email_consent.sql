-- Separate optional marketing email consent from transactional order notifications.
ALTER TABLE website_store_orders
ADD COLUMN marketing_email_consent INTEGER NOT NULL DEFAULT 0
CHECK(marketing_email_consent IN (0,1));
ALTER TABLE website_store_orders
ADD COLUMN marketing_email_consent_at TEXT;
