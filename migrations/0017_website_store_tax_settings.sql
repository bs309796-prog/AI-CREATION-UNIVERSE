-- Configurable storefront tax rules and immutable tax snapshots on each order.
ALTER TABLE website_store_settings ADD COLUMN tax_rate_bps INTEGER NOT NULL DEFAULT 0 CHECK(tax_rate_bps BETWEEN 0 AND 10000);
ALTER TABLE website_store_settings ADD COLUMN tax_label TEXT NOT NULL DEFAULT 'Tax';
ALTER TABLE website_store_settings ADD COLUMN tax_shipping_enabled INTEGER NOT NULL DEFAULT 0 CHECK(tax_shipping_enabled IN (0,1));
ALTER TABLE website_store_orders ADD COLUMN tax_minor INTEGER NOT NULL DEFAULT 0 CHECK(tax_minor>=0);
ALTER TABLE website_store_orders ADD COLUMN tax_rate_bps INTEGER NOT NULL DEFAULT 0 CHECK(tax_rate_bps BETWEEN 0 AND 10000);
ALTER TABLE website_store_orders ADD COLUMN tax_label TEXT NOT NULL DEFAULT 'Tax';
