-- Configurable per-store low-stock alert threshold for owner dashboard.
ALTER TABLE website_store_settings
ADD COLUMN low_stock_threshold INTEGER NOT NULL DEFAULT 5
CHECK(low_stock_threshold BETWEEN 0 AND 100000);
