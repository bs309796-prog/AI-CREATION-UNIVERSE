-- Optional customer-facing storefront policy links.
ALTER TABLE website_store_settings
ADD COLUMN terms_url TEXT NOT NULL DEFAULT '';
ALTER TABLE website_store_settings
ADD COLUMN privacy_policy_url TEXT NOT NULL DEFAULT '';
ALTER TABLE website_store_settings
ADD COLUMN shipping_policy_url TEXT NOT NULL DEFAULT '';
ALTER TABLE website_store_settings
ADD COLUMN returns_policy_url TEXT NOT NULL DEFAULT '';
