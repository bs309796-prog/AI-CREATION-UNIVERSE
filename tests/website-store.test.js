import test from "node:test";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { onRequestGet, onRequestPost } from "../functions/api/website-store.js";

const PROJECT = "123e4567-e89b-42d3-a456-426614174000";
const OWNER = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijk";
async function hash(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2, "0")).join("");
}
function req(body) {
  return new Request("https://preview.example/api/website-store", {
    method: "POST",
    headers: { "Content-Type": "application/json", "CF-Connecting-IP": "203.0.113.10" },
    body: JSON.stringify(body)
  });
}
function mock(ownerHash) {
  const products = [], categories = [], orders = [], orderItems = [], paymentAccounts = [], paymentAttempts = [], paymentRefunds = [];
  let settings = { store_name: "Demo Store", currency: "INR", cod_enabled: 1, shipping_fee_minor: 500, tax_rate_bps: 0, tax_label: "Tax", tax_shipping_enabled: 0 };
  const db = {
    products, categories, orders, orderItems, paymentAccounts, paymentAttempts, paymentRefunds,
    get settings() { return settings; },
    set settings(value) { settings = value; },
    prepare(sql) {
      const query = sql.replace(/\s+/g, " ").trim();
      return {
        bind(...values) {
          return {
            async first() {
              if (query.includes("AS captured_gross_minor")) {
                const rows = paymentAttempts.filter(item => item.project_id === values[0]);
                return {
                  total_count: rows.length,
                  captured_gross_minor: rows.filter(item => ["captured", "refunded"].includes(item.status)).reduce((sum, item) => sum + Number(item.amount_minor || 0), 0),
                  payment_pending_minor: rows.filter(item => ["created", "authorized"].includes(item.status)).reduce((sum, item) => sum + Number(item.amount_minor || 0), 0),
                  failed_count: rows.filter(item => item.status === "failed").length,
                  legacy_refunds_processed_minor: rows.filter(item => item.refund_status === "processed").reduce((sum, item) => sum + Number(item.refund_amount_minor || 0), 0),
                  legacy_refunds_pending_minor: rows.filter(item => ["requested", "pending"].includes(item.refund_status)).reduce((sum, item) => sum + Number(item.refund_amount_minor ?? item.amount_minor ?? 0), 0)
                };
              }
              if (query.includes("AS processed_refund_minor")) {
                const rows = paymentRefunds.filter(item => item.project_id === values[0]);
                return {
                  total_count: rows.length,
                  processed_refund_minor: rows.filter(item => item.status === "processed").reduce((sum, item) => sum + Number(item.amount_minor || 0), 0),
                  pending_refund_minor: rows.filter(item => ["requested", "pending"].includes(item.status)).reduce((sum, item) => sum + Number(item.amount_minor || 0), 0),
                  failed_count: rows.filter(item => item.status === "failed").length
                };
              }
              if (query.includes("SELECT owner_key_hash")) return { owner_key_hash: ownerHash };
              if (query.includes("FROM website_store_payment_accounts WHERE project_id=?")) return paymentAccounts.find(item => item.project_id === values[0]) || null;
              if (query.includes("SELECT id,project_id,customer_email,currency,total_minor,payment_status,status FROM website_store_orders")) return orders.find(item => item.id === values[0] && item.project_id === values[1]) || null;
              if (query.includes("SELECT order_id,gateway_order_id,amount_minor,currency,status FROM website_store_order_payments")) return paymentAttempts.find(item => item.project_id === values[0] && item.idempotency_key === values[1]) || null;
              if (query.includes("SELECT attempt_number,gateway_order_id,amount_minor,currency,status FROM website_store_order_payments")) return paymentAttempts.filter(item => item.project_id === values[0] && item.order_id === values[1]).sort((a,b) => b.attempt_number - a.attempt_number)[0] || null;
              if (query.includes("SELECT key_id,encrypted_key_secret,enabled FROM website_store_payment_accounts")) return paymentAccounts.find(item => item.project_id === values[0]) || null;
              if (query.includes("SELECT COUNT(*) AS count FROM website_store_order_payments")) return { count: paymentAttempts.filter(item => item.project_id === values[0] && (["created","authorized","captured"].includes(item.status) || ["requested","pending"].includes(item.refund_status))).length };
              if (query.includes("SELECT * FROM website_store_products WHERE project_id=? AND slug=?")) return products.find(item => item.project_id === values[0] && item.slug === values[1] && item.is_active === 1) || null;
              if (query.includes("SELECT currency,cod_enabled")) return settings;
              if (query.includes("SELECT store_name,currency")) return settings;
              if (query.includes("INSERT INTO website_store_order_rate_limits")) return { attempt_count: 1 };
              if (query.includes("SELECT id,project_id,sku,name,price_minor")) return products.find(item => item.id === values[0] && item.project_id === values[1] && item.is_active === 1) || null;
              if (query.includes("SELECT id FROM website_store_categories")) return categories.find(item => item.id === values[0] && item.project_id === values[1]) || null;
              if (query.includes("SELECT status,payment_status FROM website_store_orders")) return orders.find(item => item.id === values[0] && item.project_id === values[1]) || null;
              if (query.includes("SELECT status FROM website_store_orders")) return orders.find(item => item.id === values[0] && item.project_id === values[1]) || null;
              if (query.includes("SELECT * FROM website_store_products WHERE id")) return products.find(item => item.id === values[0] && item.project_id === values[1]) || null;
              return null;
            },
            async all() {
              if (query.includes("FROM website_store_order_payments p JOIN website_store_orders")) return { results: paymentAttempts.filter(item => item.project_id === values[0]).sort((a,b) => String(b.created_at || "").localeCompare(String(a.created_at || ""))).slice(0,100).map(item => ({ ...item, order_number: orders.find(order => order.id === item.order_id && order.project_id === item.project_id)?.order_number || "ACU-TEST" })) };
              if (query.includes("FROM website_store_payment_refunds r JOIN website_store_orders")) return { results: paymentRefunds.filter(item => item.project_id === values[0]).sort((a,b) => String(b.created_at || "").localeCompare(String(a.created_at || ""))).slice(0,100).map(item => ({ ...item, order_number: orders.find(order => order.id === item.order_id && order.project_id === item.project_id)?.order_number || "ACU-TEST" })) };
              if (query.includes("website_store_products")) return { results: products.filter(item => item.project_id === values[0] && (!query.includes("is_active=1") || item.is_active === 1)) };
              if (query.includes("website_store_categories")) return { results: categories.filter(item => item.project_id === values[0]) };
              if (query.includes("website_store_orders")) return { results: orders.filter(item => item.project_id === values[0]) };
              if (query.includes("website_store_order_items")) return { results: orderItems.filter(item => item.order_id === values[0]) };
              if (query.includes("website_store_payment_refunds")) return { results: paymentRefunds.filter(item => item.order_id === values[0] && item.project_id === values[1]).sort((a,b) => b.created_at.localeCompare(a.created_at)) };
              if (query.includes("website_store_order_payments")) return { results: paymentAttempts.filter(item => item.order_id === values[0] && item.project_id === values[1]).sort((a,b) => b.attempt_number - a.attempt_number) };
              return { results: [] };
            },
            async run() {
              if (query.startsWith("INSERT INTO website_store_order_payments")) {
                const [id, project_id, order_id, gateway_order_id, amount_minor, currency, attempt_number, idempotency_key, created_at, updated_at] = values;
                paymentAttempts.push({ id, project_id, order_id, provider: "razorpay", payment_method: "razorpay", gateway_order_id, amount_minor, currency, status: "created", attempt_number, idempotency_key, created_at, updated_at });
                return { meta: { changes: 1 } };
              }
              if (query.startsWith("INSERT INTO website_store_payment_accounts")) {
                const [project_id, key_id, encrypted_key_secret, encrypted_webhook_secret, created_at, updated_at] = values;
                const existing = paymentAccounts.find(item => item.project_id === project_id);
                if (existing) Object.assign(existing, { key_id, encrypted_key_secret, encrypted_webhook_secret, enabled: 0, updated_at });
                else paymentAccounts.push({ project_id, provider: "razorpay", key_id, encrypted_key_secret, encrypted_webhook_secret, enabled: 0, created_at, updated_at });
                return { meta: { changes: 1 } };
              }
              if (query.startsWith("DELETE FROM website_store_payment_accounts")) {
                const index = paymentAccounts.findIndex(item => item.project_id === values[0]);
                if (index < 0) return { meta: { changes: 0 } };
                paymentAccounts.splice(index, 1);
                return { meta: { changes: 1 } };
              }
              if (query.startsWith("UPDATE website_store_payment_accounts SET enabled=1")) {
                const [updated_at, project_id] = values;
                const account = paymentAccounts.find(item => item.project_id === project_id);
                if (!account || account.enabled) return { meta: { changes: 0 } };
                Object.assign(account, { enabled: 1, updated_at });
                return { meta: { changes: 1 } };
              }
              if (query.startsWith("UPDATE website_store_payment_accounts SET enabled=0")) {
                const [updated_at, project_id] = values;
                const account = paymentAccounts.find(item => item.project_id === project_id);
                if (!account) return { meta: { changes: 0 } };
                Object.assign(account, { enabled: 0, updated_at });
                return { meta: { changes: 1 } };
              }
              if (query.startsWith("UPDATE website_store_orders SET status=")) {
                const [status, updated_at, id, project_id, expected_status] = values;
                const order = orders.find(item => item.id === id && item.project_id === project_id && item.status === expected_status);
                if (!order) return { meta: { changes: 0 } };
                Object.assign(order, { status, updated_at });
                return { meta: { changes: 1 } };
              }
              if (query.startsWith("UPDATE website_store_orders SET payment_status=")) {
                const [payment_status, updated_at, id, project_id, expected_status, expected_payment_status] = values;
                const order = orders.find(item => item.id === id && item.project_id === project_id && item.status === expected_status && item.payment_status === expected_payment_status);
                if (!order) return { meta: { changes: 0 } };
                Object.assign(order, { payment_status, updated_at });
                return { meta: { changes: 1 } };
              }
              if (query.startsWith("INSERT INTO website_store_categories")) {
                const [id, project_id, name, slug, created_at, updated_at] = values;
                categories.push({ id, project_id, name, slug, created_at, updated_at });
                return { meta: { changes: 1 } };
              }
              if (query.startsWith("UPDATE website_store_categories")) {
                const [name, slug, updated_at, id, project_id] = values;
                const category = categories.find(item => item.id === id && item.project_id === project_id);
                if (!category) return { meta: { changes: 0 } };
                Object.assign(category, { name, slug, updated_at });
                return { meta: { changes: 1 } };
              }
              if (query.startsWith("DELETE FROM website_store_categories")) {
                const [id, project_id] = values;
                const index = categories.findIndex(item => item.id === id && item.project_id === project_id);
                if (index < 0) return { meta: { changes: 0 } };
                categories.splice(index, 1);
                products.forEach(product => { if (product.category_id === id) product.category_id = null; });
                return { meta: { changes: 1 } };
              }
              if (query.startsWith("INSERT INTO website_store_products")) {
                const [id, project_id, category_id, sku, slug, name, description, image_url, price_minor, compare_at_minor, currency, inventory_quantity, is_active, created_at, updated_at] = values;
                products.push({ id, project_id, category_id, sku, slug, name, description, image_url, price_minor, compare_at_minor, currency, inventory_quantity, is_active, created_at, updated_at });
                return { meta: { changes: 1 } };
              }
              if (query.startsWith("INSERT INTO website_store_settings")) {
                const [project_id, store_name, currency, cod_enabled, shipping_fee_minor, tax_rate_bps, tax_label, tax_shipping_enabled] = values;
                settings = { project_id, store_name, currency, cod_enabled, shipping_fee_minor, tax_rate_bps, tax_label, tax_shipping_enabled };
                return { meta: { changes: 1 } };
              }
              if (query.startsWith("INSERT INTO website_store_orders")) {
                const [id, project_id, order_number, customer_name, customer_email, customer_phone, shipping_address_json, currency, subtotal_minor, shipping_minor, tax_minor, tax_rate_bps, tax_label, total_minor, customer_note, created_at, updated_at] = values;
                orders.push({ id, project_id, order_number, customer_name, customer_email, customer_phone, shipping_address_json, currency, subtotal_minor, shipping_minor, tax_minor, tax_rate_bps, tax_label, total_minor, payment_method: "cash_on_delivery", payment_status: "unpaid", status: "placed", customer_note, created_at, updated_at });
                return { meta: { changes: 1 } };
              }
              if (query.startsWith("INSERT INTO website_store_order_items")) {
                const [id, project_id, order_id, product_id, product_name_snapshot, sku_snapshot, unit_price_minor, quantity, line_total_minor] = values;
                const product = products.find(item => item.id === product_id && item.project_id === project_id);
                if (!product || !product.is_active || (product.inventory_quantity != null && product.inventory_quantity < quantity)) throw new Error("PRODUCT_UNAVAILABLE_OR_OUT_OF_STOCK");
                if (product.inventory_quantity != null) product.inventory_quantity -= quantity;
                orderItems.push({ id, project_id, order_id, product_id, product_name_snapshot, sku_snapshot, unit_price_minor, quantity, line_total_minor });
                return { meta: { changes: 1 } };
              }
              return { meta: { changes: 0 } };
            }
          };
        }
      };
    },
    async batch(statements) {
      for (const statement of statements) await statement.run();
      return [];
    }
  };
  return db;
}

test("public Store API requires a valid Website ID", async () => {
  const response = await onRequestGet({ request: new Request("https://site.test/api/website-store"), env: { DB: {} } });
  assert.equal(response.status, 400);
});
test("Store owner actions reject an incorrect Owner Key", async () => {
  const db = mock(await hash("incorrect-but-long-owner-key-1234567890"));
  const response = await onRequestPost({ request: req({ projectId: PROJECT, ownerKey: OWNER, action: "list_products" }), env: { DB: db } });
  assert.equal(response.status, 401);
});
test("Store owner order list includes safe Razorpay attempt history and correct payment method", async () => {
  const db = mock(await hash(OWNER));
  db.orders.push({
    id: "order-0008", project_id: PROJECT, order_number: "ACU-0008",
    customer_name: "Buyer", customer_email: "buyer@example.com", customer_phone: "1234567890",
    shipping_address_json: "{}", currency: "INR", subtotal_minor: 20000, shipping_minor: 500,
    tax_minor: 0, tax_rate_bps: 0, tax_label: "Tax", total_minor: 20500,
    payment_status: "unpaid", status: "placed", created_at: "2026-12-03T10:00:00.000Z",
    gateway_order_id: "order_gatewaynew", gateway_payment_id: null, gateway_payment_status: "created"
  });
  db.paymentAttempts.push(
    { id: "attempt-1", project_id: PROJECT, order_id: "order-0008", gateway_order_id: "order_gatewayold", gateway_payment_id: "pay_failed123", amount_minor: 20500, currency: "INR", status: "failed", attempt_number: 1, idempotency_key: "private-idempotency-1", failure_code: "PAYMENT_FAILED", failure_description: "Bank declined", created_at: "2026-12-03T10:00:00.000Z", updated_at: "2026-12-03T10:01:00.000Z" },
    { id: "attempt-2", project_id: PROJECT, order_id: "order-0008", gateway_order_id: "order_gatewaynew", gateway_payment_id: null, amount_minor: 20500, currency: "INR", status: "created", attempt_number: 2, idempotency_key: "private-idempotency-2", failure_code: "", failure_description: "", created_at: "2026-12-03T10:02:00.000Z", updated_at: "2026-12-03T10:02:00.000Z" }
  );
  db.paymentRefunds.push({ project_id: PROJECT, order_id: "order-0008", amount_minor: 5000, currency: "INR", status: "processed", gateway_refund_id: "rfnd_partial123", failure_description: "", created_at: "2026-12-03T10:05:00.000Z", updated_at: "2026-12-03T10:05:00.000Z" });
  const response = await onRequestPost({ request: req({ projectId: PROJECT, ownerKey: OWNER, action: "list_orders" }), env: { DB: db, PREVIEW_DB_ISOLATED: "true" } });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.orders[0].paymentMethod, "razorpay");
  assert.equal(data.orders[0].paymentGatewayStatus, "created");
  assert.deepEqual(data.orders[0].paymentAttempts.map(x => x.attemptNumber), [2, 1]);
  assert.equal(data.orders[0].paymentAttempts[1].failureCode, "PAYMENT_FAILED");
  assert.equal(data.orders[0].paymentRefunds[0].amountMinor, 5000);
  assert.equal(data.orders[0].paymentRefunds[0].gatewayRefundId, "rfnd_partial123");
  assert.equal(data.orders[0].refundSummary.processedRefundMinor, 5000);
  assert.equal(data.orders[0].refundSummary.reservedRefundMinor, 5000);
  assert.equal(data.orders[0].refundSummary.remainingRefundableMinor, 15500);
  assert.equal(JSON.stringify(data).includes("private-idempotency"), false);
  assert.equal(JSON.stringify(data).includes("encrypted_key_secret"), false);
});

test("Store owner can create categories and validated products", async () => {
  const db = mock(await hash(OWNER));
  const categoryResponse = await onRequestPost({ request: req({ projectId: PROJECT, ownerKey: OWNER, action: "create_category", name: "Accessories" }), env: { DB: db } });
  assert.equal(categoryResponse.status, 201);
  const category = (await categoryResponse.json()).category;
  const productResponse = await onRequestPost({ request: req({
    projectId: PROJECT, ownerKey: OWNER, action: "create_product", name: "Gaming Mouse",
    priceMinor: 129900, currency: "INR", inventoryQuantity: 12, isActive: true,
    categoryId: category.id, imageUrl: "https://images.example/mouse.png"
  }), env: { DB: db } });
  assert.equal(productResponse.status, 201);
  assert.equal(db.products[0].price_minor, 129900);
  assert.equal(db.products[0].is_active, 1);
});
test("Store rejects unsafe image URLs and negative prices", async () => {
  const db = mock(await hash(OWNER));
  const response = await onRequestPost({ request: req({ projectId: PROJECT, ownerKey: OWNER, action: "create_product", name: "Bad", priceMinor: -1, imageUrl: "javascript:alert(1)" }), env: { DB: db } });
  assert.equal(response.status, 400);
});
test("Store settings validate currency, shipping fee and tax rate", async () => {
  const db = mock(await hash(OWNER));
  const response = await onRequestPost({ request: req({ projectId: PROJECT, ownerKey: OWNER, action: "update_settings", currency: "TOOLONG", shippingFeeMinor: -1, taxRateBps: 10001 }), env: { DB: db } });
  assert.equal(response.status, 400);
});
test("Cash-on-delivery checkout calculates the server-side total and reserves stock", async () => {
  const db = mock(null);
  db.products.push({ id: "product-0001", project_id: PROJECT, sku: "SKU-1", name: "Mouse", price_minor: 10000, currency: "INR", inventory_quantity: 8, is_active: 1 });
  const response = await onRequestPost({ request: req({
    projectId: PROJECT, action: "place_order", paymentMethod: "cash_on_delivery",
    customer: { name: "Buyer", email: "buyer@example.com", phone: "+919876543210" },
    shippingAddress: { line1: "12 Main Road", city: "Jaipur", postalCode: "302001", country: "India" },
    items: [{ productId: "product-0001", quantity: 2 }]
  }), env: { DB: db } });
  const data = await response.json();
  assert.equal(response.status, 201);
  assert.equal(data.order.subtotalMinor, 20000);
  assert.equal(data.order.shippingMinor, 500);
  assert.equal(data.order.totalMinor, 20500);
  assert.equal(data.order.paymentStatus, "unpaid");
  assert.equal(db.products[0].inventory_quantity, 6);
  assert.equal(db.orders.length, 1);
});
test("Store checkout applies configured tax server-side and snapshots the rule on the order", async () => {
  const db = mock(await hash(OWNER));
  db.products.push({ id: "product-0001", project_id: PROJECT, sku: "SKU-1", name: "Mouse", price_minor: 10000, currency: "INR", inventory_quantity: 8, is_active: 1 });
  db.settings = { store_name: "Demo Store", currency: "INR", cod_enabled: 1, shipping_fee_minor: 500, tax_rate_bps: 750, tax_label: "GST", tax_shipping_enabled: 1 };
  const response = await onRequestPost({ request: req({ projectId: PROJECT, action: "place_order", paymentMethod: "cash_on_delivery", customer: { name: "Buyer", email: "buyer@example.com", phone: "+919876543210" }, shippingAddress: { line1: "12 Main Road", city: "Jaipur", postalCode: "302001", country: "India" }, items: [{ productId: "product-0001", quantity: 2 }] }), env: { DB: db } });
  const data = await response.json();
  assert.equal(response.status, 201);
  assert.equal(data.order.subtotalMinor, 20000);
  assert.equal(data.order.shippingMinor, 500);
  assert.equal(data.order.taxMinor, 1538);
  assert.equal(data.order.taxLabel, "GST");
  assert.equal(data.order.totalMinor, 22038);
  assert.equal(db.orders[0].tax_rate_bps, 750);
  const orderList = await onRequestPost({ request: req({ projectId: PROJECT, ownerKey: OWNER, action: "list_orders" }), env: { DB: db } });
  const listed = await orderList.json();
  assert.equal(orderList.status, 200);
  assert.equal(listed.orders[0].taxMinor, 1538);
  assert.equal(listed.orders[0].taxRateBps, 750);
  assert.equal(listed.orders[0].taxLabel, "GST");
});

test("Store checkout refuses to proceed without trusted Cloudflare client IP", async () => {
  const db = mock(null);
  const request = new Request("https://preview.example/api/website-store", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ projectId: PROJECT, action: "place_order", paymentMethod: "cash_on_delivery", customer: { name: "Buyer", email: "buyer@example.com", phone: "+919876543210" }, shippingAddress: { line1: "12 Main Road", city: "Jaipur", postalCode: "302001", country: "India" }, items: [{ productId: "product-0001", quantity: 1 }] })
  });
  const response = await onRequestPost({ request, env: { DB: db } });
  assert.equal(response.status, 503);
});


test("public Store product detail responses include verified-origin CORS headers", async () => {
  const db = mock(null);
  db.products.push({ id: "product-0001", project_id: PROJECT, sku: "SKU-1", slug: "gaming-mouse", name: "Gaming Mouse", description: "Wireless mouse", image_url: "https://images.example/mouse.png", price_minor: 129900, compare_at_minor: null, currency: "INR", inventory_quantity: 12, is_active: 1 });
  const request = new Request("https://preview.example/api/website-store?projectId=" + PROJECT + "&productSlug=gaming-mouse", { headers: { Origin: "https://preview.example" } });
  const response = await onRequestGet({ request, env: { DB: db } });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Access-Control-Allow-Origin"), "https://preview.example");
  assert.equal((await response.json()).product.slug, "gaming-mouse");
});

test("missing public Store product detail responses also include verified-origin CORS headers", async () => {
  const db = mock(null);
  const request = new Request("https://preview.example/api/website-store?projectId=" + PROJECT + "&productSlug=missing", { headers: { Origin: "https://preview.example" } });
  const response = await onRequestGet({ request, env: { DB: db } });
  assert.equal(response.status, 404);
  assert.equal(response.headers.get("Access-Control-Allow-Origin"), "https://preview.example");
});


test("Store owner can rename and delete only categories belonging to the current website", async () => {
  const db = mock(await hash(OWNER));
  const created = await onRequestPost({ request: req({ projectId: PROJECT, ownerKey: OWNER, action: "create_category", name: "Old Name" }), env: { DB: db } });
  const category = (await created.json()).category;
  const renamed = await onRequestPost({ request: req({ projectId: PROJECT, ownerKey: OWNER, action: "update_category", id: category.id, name: "New Name" }), env: { DB: db } });
  assert.equal(renamed.status, 200);
  assert.equal((await renamed.json()).category.name, "New Name");
  const foreignDelete = await onRequestPost({ request: req({ projectId: "223e4567-e89b-42d3-a456-426614174000", ownerKey: OWNER, action: "delete_category", id: category.id }), env: { DB: db } });
  assert.equal(foreignDelete.status, 404);
  const deleted = await onRequestPost({ request: req({ projectId: PROJECT, ownerKey: OWNER, action: "delete_category", id: category.id }), env: { DB: db } });
  assert.equal(deleted.status, 200);
  assert.equal(db.categories.length, 0);
});


test("Store owner order listing includes purchased line-item snapshots", async () => {
  const db = mock(await hash(OWNER));
  db.orders.push({ id: "order-0004", project_id: PROJECT, order_number: "ACU-0004", status: "placed", payment_status: "unpaid", shipping_address_json: "{}" });
  db.orderItems.push({ order_id: "order-0004", project_id: PROJECT, product_name_snapshot: "Gaming Mouse", sku_snapshot: "MOUSE-01", unit_price_minor: 129900, quantity: 2, line_total_minor: 259800 });
  const response = await onRequestPost({ request: req({ projectId: PROJECT, ownerKey: OWNER, action: "list_orders" }), env: { DB: db } });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.orders[0].items.length, 1);
  assert.equal(data.orders[0].items[0].product_name_snapshot, "Gaming Mouse");
  assert.equal(data.orders[0].items[0].quantity, 2);
  assert.equal(data.orders[0].items[0].line_total_minor, 259800);
});

test("Store order status updates use compare-and-set to prevent stale concurrent transitions", async () => {
  const db = mock(await hash(OWNER));
  db.orders.push({ id: "order-0001", project_id: PROJECT, status: "placed", payment_status: "unpaid" });
  const response = await onRequestPost({ request: req({ projectId: PROJECT, ownerKey: OWNER, action: "update_order_status", id: "order-0001", status: "confirmed" }), env: { DB: db } });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.status, "confirmed");
  assert.equal(data.paymentStatus, "unpaid");
  assert.equal(db.orders[0].status, "confirmed");
  assert.equal(db.orders[0].payment_status, "unpaid");
});
test("delivering a COD order does not falsely mark its payment collected", async () => {
  const db = mock(await hash(OWNER));
  db.orders.push({ id: "order-0002", project_id: PROJECT, status: "shipped", payment_status: "unpaid" });
  const response = await onRequestPost({ request: req({ projectId: PROJECT, ownerKey: OWNER, action: "update_order_status", id: "order-0002", status: "delivered" }), env: { DB: db } });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.status, "delivered");
  assert.equal(data.paymentStatus, "unpaid");
  assert.equal(db.orders[0].payment_status, "unpaid");
});

test("owner can confirm COD collection only after delivery", async () => {
  const db = mock(await hash(OWNER));
  db.orders.push({ id: "order-0003", project_id: PROJECT, status: "shipped", payment_status: "unpaid" });
  const early = await onRequestPost({ request: req({ projectId: PROJECT, ownerKey: OWNER, action: "mark_order_paid", id: "order-0003" }), env: { DB: db } });
  assert.equal(early.status, 409);
  assert.equal(db.orders[0].payment_status, "unpaid");
  db.orders[0].status = "delivered";
  const paid = await onRequestPost({ request: req({ projectId: PROJECT, ownerKey: OWNER, action: "mark_order_paid", id: "order-0003" }), env: { DB: db } });
  assert.equal(paid.status, 200);
  assert.equal((await paid.json()).paymentStatus, "paid");
  assert.equal(db.orders[0].payment_status, "paid");
});

test("Store payment credential setup is owner-only, encrypted and never returns secret values", async () => {
  const db = mock(await hash(OWNER));
  const env = { DB: db, PAYMENT_ENCRYPTION_KEY: "MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=" };
  const secret = "s".repeat(24), webhook = "w".repeat(24);
  const saved = await onRequestPost({ request: req({ projectId: PROJECT, ownerKey: OWNER, action: "save_payment_credentials", keyId: "rzp_test_abcdefgh1234", keySecret: secret, webhookSecret: webhook }), env });
  const data = await saved.json();
  assert.equal(saved.status, 201);
  assert.equal(data.configuration.configured, true);
  assert.equal(data.configuration.enabled, false);
  assert.equal(db.paymentAccounts.length, 1);
  assert.notEqual(db.paymentAccounts[0].encrypted_key_secret, secret);
  assert.notEqual(db.paymentAccounts[0].encrypted_webhook_secret, webhook);
  assert.equal(JSON.stringify(data).includes(secret), false);
  const read = await onRequestPost({ request: req({ projectId: PROJECT, ownerKey: OWNER, action: "get_payment_configuration" }), env });
  const readData = await read.json();
  assert.equal(read.status, 200);
  assert.equal(readData.configuration.mode, "test");
  assert.equal(JSON.stringify(readData).includes(webhook), false);
});

test("Store payment credential setup rejects invalid input and missing vault configuration", async () => {
  const db = mock(await hash(OWNER));
  const invalid = await onRequestPost({ request: req({ projectId: PROJECT, ownerKey: OWNER, action: "save_payment_credentials", keyId: "invalid", keySecret: "short", webhookSecret: "short" }), env: { DB: db, PAYMENT_ENCRYPTION_KEY: "MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=" } });
  assert.equal(invalid.status, 400);
  const missingVault = await onRequestPost({ request: req({ projectId: PROJECT, ownerKey: OWNER, action: "save_payment_credentials", keyId: "rzp_test_abcdefgh1234", keySecret: "s".repeat(24), webhookSecret: "w".repeat(24) }), env: { DB: db } });
  assert.equal(missingVault.status, 503);
  assert.equal(db.paymentAccounts.length, 0);
});


test("public online payment order creation is fail-closed while the owner has not enabled payments", async () => {
  const db = mock(null);
  db.orders.push({ id: "order-0008", project_id: PROJECT, customer_email: "buyer@example.com", currency: "INR", total_minor: 20500, payment_status: "unpaid", status: "placed" });
  db.paymentAccounts.push({ project_id: PROJECT, key_id: "rzp_test_abcdefgh1234", encrypted_key_secret: "v1.invalid", enabled: 0 });
  const response = await onRequestPost({ request: req({
    projectId: PROJECT, action: "start_online_payment", orderId: "order-0008",
    customerEmail: "buyer@example.com", idempotencyKey: "checkout_key_00000001"
  }), env: { DB: db } });
  const data = await response.json();
  assert.equal(response.status, 503);
  assert.match(data.error, /not enabled/i);
  assert.equal(db.paymentAttempts.length, 0);
});

test("public online payment order creation does not reveal orders across email or project boundaries", async () => {
  const db = mock(null);
  db.orders.push({ id: "order-0008", project_id: PROJECT, customer_email: "buyer@example.com", currency: "INR", total_minor: 20500, payment_status: "unpaid", status: "placed" });
  const wrongEmail = await onRequestPost({ request: req({
    projectId: PROJECT, action: "start_online_payment", orderId: "order-0008",
    customerEmail: "other@example.com", idempotencyKey: "checkout_key_00000001"
  }), env: { DB: db } });
  assert.equal(wrongEmail.status, 404);
  const otherProject = await onRequestPost({ request: req({
    projectId: "223e4567-e89b-42d3-a456-426614174000", action: "start_online_payment", orderId: "order-0008",
    customerEmail: "buyer@example.com", idempotencyKey: "checkout_key_00000002"
  }), env: { DB: db } });
  assert.equal(otherProject.status, 404);
});


test("failed Razorpay payment can be retried as a new auditable gateway attempt on the same order", async () => {
  const { encryptPaymentSecret } = await import("../functions/api/_store-payment-vault.js");
  const db = mock(null);
  db.orders.push({ id: "order-0008", project_id: PROJECT, customer_email: "buyer@example.com", currency: "INR", total_minor: 20500, payment_status: "unpaid", status: "placed" });
  const key = "MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=";
  db.paymentAccounts.push({ project_id: PROJECT, key_id: "rzp_test_abcdefgh1234", encrypted_key_secret: await encryptPaymentSecret("s".repeat(24), { PAYMENT_ENCRYPTION_KEY: key }), enabled: 1 });
  db.paymentAttempts.push({ id: "attempt-1", project_id: PROJECT, order_id: "order-0008", gateway_order_id: "order_previous123", gateway_payment_id: "pay_failed123", amount_minor: 20500, currency: "INR", status: "failed", attempt_number: 1, idempotency_key: "checkout_first_0001" });
  const response = await onRequestPost({ request: req({
    projectId: PROJECT, action: "start_online_payment", orderId: "order-0008",
    customerEmail: "buyer@example.com", idempotencyKey: "checkout_retry_00002"
  }), env: {
    DB: db, PAYMENT_ENCRYPTION_KEY: key,
    RAZORPAY_FETCH: async () => Response.json({ id: "order_retry123", amount: 20500, currency: "INR", status: "created" })
  } });
  const data = await response.json();
  assert.equal(response.status, 201);
  assert.equal(data.payment.attemptNumber, 2);
  assert.equal(data.payment.orderId, "order_retry123");
  assert.equal(db.paymentAttempts.length, 2);
  assert.equal(db.paymentAttempts[1].attempt_number, 2);
  assert.equal(db.orders[0].status, "placed");
});


test("storefront retry creates a fresh idempotency key and remains bound to the original email", async () => {
  const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  assert.match(source, /action:"start_online_payment"[^}]*idempotencyKey:crypto\.randomUUID\(\)\.replace\(\/-\//);
  assert.match(source, /pendingOnlineOrder&&customer\.email\.trim\(\)\.toLowerCase\(\)!==pendingOnlineOrder\.email\.trim\(\)\.toLowerCase\(\)/);
  assert.doesNotMatch(source, /idempotencyKey:pendingOnlineOrder\.idempotencyKey/);
});


test("Razorpay owner activation stays locked until platform gate and credential vault are ready", async () => {
  const { encryptPaymentSecret } = await import("../functions/api/_store-payment-vault.js");
  const db = mock(await hash(OWNER));
  const key = "MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=";
  db.paymentAccounts.push({
    project_id: PROJECT, provider: "razorpay", key_id: "rzp_test_abcdefgh1234",
    encrypted_key_secret: await encryptPaymentSecret("s".repeat(24), { PAYMENT_ENCRYPTION_KEY: key }),
    encrypted_webhook_secret: await encryptPaymentSecret("w".repeat(24), { PAYMENT_ENCRYPTION_KEY: key }),
    enabled: 0
  });
  const blocked = await onRequestPost({ request: req({ projectId: PROJECT, ownerKey: OWNER, action: "enable_online_payments" }), env: { DB: db, PAYMENT_ENCRYPTION_KEY: key } });
  assert.equal(blocked.status, 409);
  assert.equal(db.paymentAccounts[0].enabled, 0);
  const config = await onRequestPost({ request: req({ projectId: PROJECT, ownerKey: OWNER, action: "get_payment_configuration" }), env: { DB: db, PAYMENT_ENCRYPTION_KEY: key } });
  const data = await config.json();
  assert.equal(data.configuration.activationReady, false);
  assert.match(data.configuration.activationReason, /activation gate/i);
});

test("Razorpay test payments can be enabled only with explicit platform gates and decryptable credentials", async () => {
  const { encryptPaymentSecret } = await import("../functions/api/_store-payment-vault.js");
  const db = mock(await hash(OWNER));
  const key = "MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=";
  db.paymentAccounts.push({
    project_id: PROJECT, provider: "razorpay", key_id: "rzp_test_abcdefgh1234",
    encrypted_key_secret: await encryptPaymentSecret("s".repeat(24), { PAYMENT_ENCRYPTION_KEY: key }),
    encrypted_webhook_secret: await encryptPaymentSecret("w".repeat(24), { PAYMENT_ENCRYPTION_KEY: key }),
    enabled: 0
  });
  const response = await onRequestPost({ request: req({ projectId: PROJECT, ownerKey: OWNER, action: "enable_online_payments" }), env: { DB: db, PAYMENT_ENCRYPTION_KEY: key, PAYMENT_ACTIVATION_ALLOWED: "true", PAYMENT_TEST_ENABLED: "true" } });
  assert.equal(response.status, 200);
  assert.equal(db.paymentAccounts[0].enabled, 1);
});

test("owner can disable new online checkout without deleting payment credentials", async () => {
  const db = mock(await hash(OWNER));
  db.paymentAccounts.push({ project_id: PROJECT, provider: "razorpay", key_id: "rzp_test_abcdefgh1234", enabled: 1 });
  const response = await onRequestPost({ request: req({ projectId: PROJECT, ownerKey: OWNER, action: "disable_online_payments" }), env: { DB: db } });
  assert.equal(response.status, 200);
  assert.equal(db.paymentAccounts[0].enabled, 0);
  assert.equal(db.paymentAccounts.length, 1);
});


test("owner cannot replace or remove Razorpay credentials while payment or refund obligations remain", async () => {
  const db = mock(await hash(OWNER));
  db.paymentAccounts.push({ project_id: PROJECT, provider: "razorpay", key_id: "rzp_test_abcdefgh1234", enabled: 0 });
  db.paymentAttempts.push({ project_id: PROJECT, order_id: "order-0001", status: "captured", refund_status: null });
  const removed = await onRequestPost({ request: req({ projectId: PROJECT, ownerKey: OWNER, action: "remove_payment_credentials" }), env: { DB: db } });
  assert.equal(removed.status, 409);
  const replaced = await onRequestPost({ request: req({ projectId: PROJECT, ownerKey: OWNER, action: "save_payment_credentials", keyId: "rzp_test_abcdefgh1234", keySecret: "s".repeat(24), webhookSecret: "w".repeat(24) }), env: { DB: db, PAYMENT_ENCRYPTION_KEY: "MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=" } });
  assert.equal(replaced.status, 409);
  assert.equal(db.paymentAccounts.length, 1);
});


test("owner financial ledger is project-scoped and reconciles captured payments against processed and pending refunds", async () => {
  const db = mock(await hash(OWNER));
  db.orders.push({ id: "order-ledger-1", project_id: PROJECT, order_number: "ACU-LEDGER-1" });
  db.paymentAttempts.push(
    { id: "attempt-captured", project_id: PROJECT, order_id: "order-ledger-1", gateway_payment_id: "pay_ledger_1", amount_minor: 25000, currency: "INR", status: "captured", created_at: "2026-12-03T10:00:00.000Z", updated_at: "2026-12-03T10:00:00.000Z" },
    { id: "attempt-failed", project_id: PROJECT, order_id: "order-ledger-1", gateway_order_id: "order_failed_1", amount_minor: 25000, currency: "INR", status: "failed", created_at: "2026-12-03T10:04:00.000Z" },
    { id: "attempt-other-tenant", project_id: "other-project", order_id: "other-order", amount_minor: 99000, currency: "INR", status: "captured", created_at: "2026-12-03T10:01:00.000Z" }
  );
  db.paymentRefunds.push(
    { id: "refund-processed", project_id: PROJECT, order_id: "order-ledger-1", gateway_payment_id: "pay_ledger_1", gateway_refund_id: "rfnd_done", amount_minor: 5000, currency: "INR", status: "processed", created_at: "2026-12-03T10:02:00.000Z" },
    { id: "refund-pending", project_id: PROJECT, order_id: "order-ledger-1", gateway_payment_id: "pay_ledger_1", gateway_refund_id: null, amount_minor: 2000, currency: "INR", status: "pending", created_at: "2026-12-03T10:03:00.000Z" },
    { id: "refund-failed", project_id: PROJECT, order_id: "order-ledger-1", gateway_payment_id: "pay_ledger_1", gateway_refund_id: "rfnd_failed", amount_minor: 1000, currency: "INR", status: "failed", created_at: "2026-12-03T10:05:00.000Z" }
  );
  const response = await onRequestPost({ request: req({ projectId: PROJECT, ownerKey: OWNER, action: "get_payment_ledger" }), env: { DB: db } });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.summary.capturedGrossMinor, 25000);
  assert.equal(data.summary.refundsProcessedMinor, 5000);
  assert.equal(data.summary.refundsPendingMinor, 2000);
  assert.equal(data.summary.netCapturedMinor, 20000);
  assert.equal(data.summary.paymentPendingMinor, 0);
  assert.equal(data.summary.currency, "INR");
  assert.equal(data.summary.failedCount, 2);
  assert.equal(data.transactions.length, 5);
  assert.equal(data.transactions.some(item => item.id === "attempt-other-tenant"), false);
});


test("owner financial ledger summary includes records beyond the recent transaction window and legacy full refunds", async () => {
  const db = mock(await hash(OWNER));
  db.orders.push({ id: "order-ledger-large", project_id: PROJECT, order_number: "ACU-LEDGER-LARGE" });
  for (let index = 0; index < 120; index++) {
    const status = index === 119 ? "failed" : index === 118 ? "refunded" : "captured";
    db.paymentAttempts.push({
      id: "attempt-large-" + index, project_id: PROJECT, order_id: "order-ledger-large",
      gateway_payment_id: "pay_large_" + index, amount_minor: 10000, currency: "INR", status,
      refund_status: status === "refunded" ? "processed" : null,
      refund_amount_minor: status === "refunded" ? 10000 : null,
      created_at: new Date(Date.UTC(2026, 0, 1, 0, index)).toISOString()
    });
    db.paymentRefunds.push({
      id: "refund-large-" + index, project_id: PROJECT, order_id: "order-ledger-large",
      gateway_payment_id: "pay_large_" + index, gateway_refund_id: "rfnd_large_" + index,
      amount_minor: 1000, currency: "INR", status: "processed",
      created_at: new Date(Date.UTC(2026, 0, 2, 0, index)).toISOString()
    });
  }
  const response = await onRequestPost({ request: req({ projectId: PROJECT, ownerKey: OWNER, action: "get_payment_ledger" }), env: { DB: db } });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.summary.transactionCount, 240);
  assert.equal(data.summary.capturedGrossMinor, 1190000);
  assert.equal(data.summary.refundsProcessedMinor, 130000);
  assert.equal(data.summary.netCapturedMinor, 1060000);
  assert.equal(data.summary.failedCount, 1);
  assert.equal(data.transactions.length, 150);
  assert.equal(data.transactions.some(item => item.id === "attempt-large-0"), false);
  assert.equal(data.transactions.some(item => item.id === "refund-large-0"), false);
});
test("owner payment diagnostics exposes readiness and webhook state without encrypted secrets", async () => {
  const db = mock(await hash(OWNER));
  db.paymentAccounts.push({
    project_id: PROJECT, key_id: "rzp_test_abcdefgh1234", enabled: 0,
    encrypted_key_secret: "encrypted-key-secret-private",
    encrypted_webhook_secret: "encrypted-webhook-secret-private",
    updated_at: "2026-12-03T11:00:00.000Z"
  });
  const response = await onRequestPost({ request: req({ projectId: PROJECT, ownerKey: OWNER, action: "get_payment_diagnostics" }), env: { DB: db, PAYMENT_ENCRYPTION_KEY: "configured" } });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.readiness.configured, true);
  assert.equal(data.readiness.mode, "test");
  assert.equal(data.readiness.enabled, false);
  assert.equal(data.readiness.webhookSecretConfigured, true);
  assert.equal(data.readiness.webhookEndpoint, "/api/website-store-webhook");
  assert.equal(JSON.stringify(data).includes("encrypted-key-secret-private"), false);
  assert.equal(JSON.stringify(data).includes("encrypted-webhook-secret-private"), false);
});


test("online payment verification cannot mark an order paid unless its matching payment attempt is captured", async () => {
  const source = await readFile(new URL("../functions/api/website-store.js", import.meta.url), "utf8");
  assert.ok(source.includes("AND EXISTS (SELECT 1 FROM website_store_order_payments p WHERE p.project_id=? AND p.order_id=? AND p.gateway_order_id=? AND p.gateway_payment_id=? AND p.amount_minor=? AND p.currency=? AND p.status='captured')"));
});
