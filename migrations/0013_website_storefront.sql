-- Tenant-scoped storefront catalog, COD checkout and order lifecycle.
CREATE TABLE IF NOT EXISTS website_store_categories (
 id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES website_cloud_projects(project_id) ON DELETE CASCADE,
 name TEXT NOT NULL, slug TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
 UNIQUE(project_id,slug), UNIQUE(project_id,name)
);
CREATE TABLE IF NOT EXISTS website_store_products (
 id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES website_cloud_projects(project_id) ON DELETE CASCADE,
 category_id TEXT REFERENCES website_store_categories(id) ON DELETE SET NULL,
 sku TEXT NOT NULL, slug TEXT NOT NULL, name TEXT NOT NULL, description TEXT NOT NULL DEFAULT '',
 image_url TEXT NOT NULL DEFAULT '', price_minor INTEGER NOT NULL CHECK(price_minor>=0),
 compare_at_minor INTEGER CHECK(compare_at_minor IS NULL OR compare_at_minor>=0),
 currency TEXT NOT NULL DEFAULT 'INR' CHECK(length(currency)=3),
 inventory_quantity INTEGER CHECK(inventory_quantity IS NULL OR inventory_quantity>=0),
 is_active INTEGER NOT NULL DEFAULT 0 CHECK(is_active IN (0,1)),
 created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
 UNIQUE(project_id,slug), UNIQUE(project_id,sku)
);
CREATE INDEX IF NOT EXISTS idx_website_store_products_public ON website_store_products(project_id,is_active,updated_at DESC);
CREATE TABLE IF NOT EXISTS website_store_settings (
 project_id TEXT PRIMARY KEY REFERENCES website_cloud_projects(project_id) ON DELETE CASCADE,
 store_name TEXT NOT NULL DEFAULT '', currency TEXT NOT NULL DEFAULT 'INR',
 cod_enabled INTEGER NOT NULL DEFAULT 1 CHECK(cod_enabled IN (0,1)),
 shipping_fee_minor INTEGER NOT NULL DEFAULT 0 CHECK(shipping_fee_minor>=0), updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS website_store_orders (
 id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES website_cloud_projects(project_id) ON DELETE CASCADE,
 order_number TEXT NOT NULL, customer_name TEXT NOT NULL, customer_email TEXT NOT NULL, customer_phone TEXT NOT NULL,
 shipping_address_json TEXT NOT NULL, currency TEXT NOT NULL, subtotal_minor INTEGER NOT NULL CHECK(subtotal_minor>=0),
 shipping_minor INTEGER NOT NULL DEFAULT 0 CHECK(shipping_minor>=0), total_minor INTEGER NOT NULL CHECK(total_minor>=0),
 payment_method TEXT NOT NULL CHECK(payment_method IN ('cash_on_delivery')),
 payment_status TEXT NOT NULL DEFAULT 'unpaid' CHECK(payment_status IN ('unpaid','paid','refunded')),
 status TEXT NOT NULL DEFAULT 'placed' CHECK(status IN ('placed','confirmed','processing','shipped','delivered','cancelled')),
 customer_note TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
 UNIQUE(project_id,order_number)
);
CREATE INDEX IF NOT EXISTS idx_website_store_orders_project ON website_store_orders(project_id,created_at DESC);
CREATE TABLE IF NOT EXISTS website_store_order_items (
 id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES website_cloud_projects(project_id) ON DELETE CASCADE,
 order_id TEXT NOT NULL REFERENCES website_store_orders(id) ON DELETE CASCADE,
 product_id TEXT REFERENCES website_store_products(id) ON DELETE SET NULL,
 product_name_snapshot TEXT NOT NULL, sku_snapshot TEXT NOT NULL DEFAULT '',
 unit_price_minor INTEGER NOT NULL CHECK(unit_price_minor>=0), quantity INTEGER NOT NULL CHECK(quantity BETWEEN 1 AND 20),
 line_total_minor INTEGER NOT NULL CHECK(line_total_minor>=0)
);
CREATE INDEX IF NOT EXISTS idx_website_store_order_items_order ON website_store_order_items(order_id);
CREATE TRIGGER IF NOT EXISTS website_store_order_item_stock_guard BEFORE INSERT ON website_store_order_items
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM website_store_products p WHERE p.id=NEW.product_id AND p.project_id=NEW.project_id AND p.is_active=1 AND (p.inventory_quantity IS NULL OR p.inventory_quantity>=NEW.quantity))
 THEN RAISE(ABORT,'PRODUCT_UNAVAILABLE_OR_OUT_OF_STOCK') END;
END;
CREATE TRIGGER IF NOT EXISTS website_store_order_item_reserve_stock AFTER INSERT ON website_store_order_items
BEGIN
 UPDATE website_store_products SET inventory_quantity=inventory_quantity-NEW.quantity,updated_at=CURRENT_TIMESTAMP
 WHERE id=NEW.product_id AND project_id=NEW.project_id AND inventory_quantity IS NOT NULL;
END;
CREATE TRIGGER IF NOT EXISTS website_store_order_cancel_restock AFTER UPDATE OF status ON website_store_orders
WHEN NEW.status='cancelled' AND OLD.status<>'cancelled'
BEGIN
 UPDATE website_store_products SET inventory_quantity=inventory_quantity+(SELECT COALESCE(SUM(oi.quantity),0) FROM website_store_order_items oi WHERE oi.order_id=NEW.id AND oi.product_id=website_store_products.id),updated_at=CURRENT_TIMESTAMP
 WHERE project_id=NEW.project_id AND id IN(SELECT product_id FROM website_store_order_items WHERE order_id=NEW.id AND product_id IS NOT NULL);
END;
