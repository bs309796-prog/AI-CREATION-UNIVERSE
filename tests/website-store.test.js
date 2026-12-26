import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Buffer } from "node:buffer";
import { onRequestGet, onRequestPost, onRequestOptions } from "../functions/api/website-store.js";
import { buildStoreOrderConfirmationEmail, buildStoreOrderStatusEmail } from "../functions/_store-order-email.js";
import { preparePaymentWebhookEventInsert, verifyPaymentWebhookSignature } from "../functions/_store-payment-webhook.js";

const PROJECT = "123e4567-e89b-42d3-a456-426614174000";
const OWNER = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijk";
async function hash(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2, "0")).join("");
}
function req(body, origin = "", authorization = "") {
  const headers = { "Content-Type": "application/json", "CF-Connecting-IP": "203.0.113.10" };
  if (origin) headers.Origin = origin;
  if (authorization) headers.Authorization = authorization;
  return new Request("https://builder.example/api/website-store", {
    method: "POST", headers, body: JSON.stringify(body)
  });
}

async function platformToken(userId, secret, issuerBase = "https://auth.example") {
  const encode = value => Buffer.from(value).toString("base64url");
  const header = encode(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const claims = encode(JSON.stringify({
    iss: issuerBase + "/auth/v1",
    aud: "authenticated",
    role: "authenticated",
    session_id: "223e4567-e89b-42d3-a456-426614174001",
    sub: userId,
    email: "owner@example.com",
    email_verified: true,
    exp: Math.floor(Date.now() / 1000) + 300
  }));
  const signingInput = header + "." + claims;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(signingInput));
  return signingInput + "." + Buffer.from(signature).toString("base64url");
}

function mock(ownerHash, verifiedOrigin = "", ownerUserId = null) {
  const products = [], categories = [], orders = [], orderItems = [], settingsByProject = {}, queries = [];
  let settings = { store_name: "Demo Store", currency: "INR", cod_enabled: 1, shipping_fee_minor: 500, tax_rate_bps: 0, tax_label: "Tax", tax_shipping_enabled: 0, low_stock_threshold: 5, terms_url: "", privacy_policy_url: "", shipping_policy_url: "", returns_policy_url: "" };
  let batchQueue = Promise.resolve();
  const db = {
    products, categories, orders, orderItems, forceOrderStatusConflict: false, forcePaymentStatusConflict: false,
    checkoutReadBarrier: null, checkoutReadCount: 0, checkoutReadTarget: 0, releaseCheckoutReads: null,
    holdCheckoutReads(count = 2) {
      this.checkoutReadCount = 0; this.checkoutReadTarget = count;
      this.checkoutReadBarrier = new Promise(resolve => { this.releaseCheckoutReads = resolve; });
    },
    get settings() { return settings; },
    set settings(value) { settings = value; },
    settingsByProject,
    queries,
    prepare(sql) {
      const query = sql.replace(/\s+/g, " ").trim();
      queries.push(query);
      return {
        bind(...values) {
          return {
            async first() {
              if (query.includes("FROM website_published_origins")) {
                return verifiedOrigin && verifiedOrigin === values[1] ? { hostname: verifiedOrigin } : null;
              }
              if (query.includes("FROM website_site_domains")) return null;
              if (query.includes("SELECT owner_key_hash")) return { owner_key_hash: ownerHash, owner_user_id: ownerUserId };
              if (query.includes("SELECT * FROM website_store_products WHERE project_id=? AND slug=?")) return products.find(item => item.project_id === values[0] && item.slug === values[1] && item.is_active === 1) || null;
              if (query.includes("SELECT currency,cod_enabled")) return settings;
              if (query.includes("SELECT store_name,currency")) return settingsByProject[values[0]] || settings;
              if (query.includes("SELECT low_stock_threshold,terms_url")) return settings;
              if (query.includes("INSERT INTO website_store_order_rate_limits")) return { attempt_count: 1 };
              if (query.includes("SELECT id,project_id,sku,name,price_minor")) {
                const product = products.find(item => item.id === values[0] && item.project_id === values[1] && item.is_active === 1) || null;
                const barrier = db.checkoutReadBarrier;
                if (barrier) {
                  db.checkoutReadCount += 1;
                  if (db.checkoutReadCount >= db.checkoutReadTarget) db.releaseCheckoutReads?.();
                  await barrier;
                }
                return product;
              }
              if (query.includes("SELECT id FROM website_store_categories")) return categories.find(item => item.id === values[0] && item.project_id === values[1]) || null;
              if (query.includes("SELECT status,payment_status FROM website_store_orders")) return orders.find(item => item.id === values[0] && item.project_id === values[1]) || null;
              if (query.includes("SELECT * FROM website_store_orders WHERE id")) return orders.find(item => item.id === values[0] && item.project_id === values[1]) || null;
              if (query.includes("SELECT status FROM website_store_orders")) return orders.find(item => item.id === values[0] && item.project_id === values[1]) || null;
              if (query.includes("SELECT * FROM website_store_products WHERE id")) return products.find(item => item.id === values[0] && item.project_id === values[1]) || null;
              return null;
            },
            async all() {
              if (query.includes("website_store_products")) { let rows=products.filter(item => item.project_id === values[0] && (!query.includes("is_active=1") || item.is_active === 1)); let offset=1;if(query.includes("category_id=?")){rows=rows.filter(item=>item.category_id===values[offset]);offset++;}if(query.includes("instr(lower(name),?)")){const q=String(values[offset]||"");rows=rows.filter(item=>[item.name,item.slug,item.sku,item.description].some(value=>String(value||"").toLowerCase().includes(q)));}return {results:rows}; }
              if (query.includes("website_store_categories")) return { results: categories.filter(item => item.project_id === values[0]) };
              if (query.includes("website_store_orders")) return { results: orders.filter(item => item.project_id === values[0]) };
              if (query.includes("website_store_order_items")) return { results: orderItems.filter(item => item.order_id === values[0]) };
              return { results: [] };
            },
            async run() {
              if (query.startsWith("UPDATE website_store_orders SET status=")) {
                const [status, updated_at, id, project_id, expected_status] = values;
                const order = orders.find(item => item.id === id && item.project_id === project_id && item.status === expected_status);
                if (!order) return { meta: { changes: 0 } };
                if (db.forceOrderStatusConflict) { db.forceOrderStatusConflict = false; Object.assign(order, { status: "processing" }); return { meta: { changes: 0 } }; }
                const previousStatus = order.status;
                Object.assign(order, { status, updated_at });
                if (status === "cancelled" && previousStatus !== "cancelled") {
                  for (const line of orderItems.filter(item => item.order_id === id && item.project_id === project_id)) {
                    const product = products.find(item => item.id === line.product_id && item.project_id === project_id);
                    if (product && product.inventory_quantity != null) product.inventory_quantity += line.quantity;
                  }
                }
                return { meta: { changes: 1 } };
              }
              if (query.startsWith("UPDATE website_store_orders SET payment_status=")) {
                const [payment_status, updated_at, id, project_id, expected_status, expected_payment_status] = values;
                const order = orders.find(item => item.id === id && item.project_id === project_id && item.status === expected_status && item.payment_status === expected_payment_status);
                if (!order) return { meta: { changes: 0 } };
                if (db.forcePaymentStatusConflict) { db.forcePaymentStatusConflict = false; Object.assign(order, { payment_status: "paid" }); return { meta: { changes: 0 } }; }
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
              if (query.startsWith("UPDATE website_store_products SET category_id=")) {
                const [category_id, sku, slug, name, description, image_url, price_minor, compare_at_minor, currency, inventory_quantity, is_active, updated_at, id, project_id] = values;
                const product = products.find(item => item.id === id && item.project_id === project_id);
                if (!product) return { meta: { changes: 0 } };
                Object.assign(product, { category_id, sku, slug, name, description, image_url, price_minor, compare_at_minor, currency, inventory_quantity, is_active, updated_at });
                return { meta: { changes: 1 } };
              }
              if (query.startsWith("UPDATE website_store_products SET is_active=0")) {
                const [updated_at, id, project_id] = values;
                const product = products.find(item => item.id === id && item.project_id === project_id);
                if (!product) return { meta: { changes: 0 } };
                Object.assign(product, { is_active: 0, updated_at });
                return { meta: { changes: 1 } };
              }
              if (query.startsWith("INSERT INTO website_store_products")) {
                const [id, project_id, category_id, sku, slug, name, description, image_url, price_minor, compare_at_minor, currency, inventory_quantity, is_active, created_at, updated_at] = values;
                products.push({ id, project_id, category_id, sku, slug, name, description, image_url, price_minor, compare_at_minor, currency, inventory_quantity, is_active, created_at, updated_at });
                return { meta: { changes: 1 } };
              }
              if (query.startsWith("INSERT INTO website_store_settings")) {
                const [project_id, store_name, currency, cod_enabled, shipping_fee_minor, tax_rate_bps, tax_label, tax_shipping_enabled, low_stock_threshold, terms_url, privacy_policy_url, shipping_policy_url, returns_policy_url] = values;
                settings = { project_id, store_name, currency, cod_enabled, shipping_fee_minor, tax_rate_bps, tax_label, tax_shipping_enabled, low_stock_threshold, terms_url, privacy_policy_url, shipping_policy_url, returns_policy_url };
                return { meta: { changes: 1 } };
              }
              if (query.startsWith("INSERT INTO website_store_orders")) {
                const [id, project_id, order_number, customer_name, customer_email, customer_phone, shipping_address_json, currency, subtotal_minor, shipping_minor, tax_minor, tax_rate_bps, tax_label, total_minor, customer_note, marketing_email_consent, marketing_email_consent_at, created_at, updated_at] = values;
                orders.push({ id, project_id, order_number, customer_name, customer_email, customer_phone, shipping_address_json, currency, subtotal_minor, shipping_minor, tax_minor, tax_rate_bps, tax_label, total_minor, payment_method: "cash_on_delivery", payment_status: "unpaid", status: "placed", customer_note, marketing_email_consent, marketing_email_consent_at, created_at, updated_at });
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
      const execute = batchQueue.then(async () => {
        const productSnapshot = products.map(product => ({ ...product }));
        const orderCount = orders.length, itemCount = orderItems.length;
        try {
          for (const statement of statements) await statement.run();
          return [];
        } catch (error) {
          products.forEach((product, index) => Object.assign(product, productSnapshot[index]));
          orders.length = orderCount;
          orderItems.length = itemCount;
          throw error;
        }
      });
      batchQueue = execute.catch(() => {});
      return execute;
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
    items: [{ productId: "product-0001", quantity: 2, priceMinor: 1, lineTotalMinor: 1 }]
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


test("public Store listing supports tenant-scoped search and category filters", async () => {
  const db = mock(null);
  db.categories.push({ id: "category-1", project_id: PROJECT, name: "Accessories", slug: "accessories" });
  db.products.push(
    { id: "product-0001", project_id: PROJECT, category_id: "category-1", sku: "MOUSE-1", slug: "gaming-mouse", name: "Gaming Mouse", description: "Wireless RGB", image_url: "https://cdn.example/mouse.png", price_minor: 129900, currency: "INR", inventory_quantity: 5, is_active: 1 },
    { id: "product-0002", project_id: PROJECT, category_id: null, sku: "MUG-1", slug: "coffee-mug", name: "Coffee Mug", description: "Ceramic cup", image_url: "", price_minor: 25000, currency: "INR", inventory_quantity: 8, is_active: 1 },
    { id: "product-0003", project_id: PROJECT, category_id: "category-1", sku: "MOUSE-2", slug: "archived-mouse", name: "Archived Mouse", description: "Old item", image_url: "", price_minor: 10000, currency: "INR", inventory_quantity: 0, is_active: 0 },
    { id: "product-foreign", project_id: "223e4567-e89b-42d3-a456-426614174000", category_id: "category-1", sku: "FOREIGN", slug: "foreign-mouse", name: "Foreign Mouse", description: "", image_url: "", price_minor: 10000, currency: "INR", inventory_quantity: 1, is_active: 1 }
  );
  const listing = await onRequestGet({ request: new Request("https://store.example/api/website-store?projectId=" + PROJECT), env: { DB: db } });
  assert.equal(listing.status, 200);
  assert.deepEqual((await listing.json()).products.map(item => item.id), ["product-0001", "product-0002"]);
  const search = await onRequestGet({ request: new Request("https://store.example/api/website-store?projectId=" + PROJECT + "&search=RGB"), env: { DB: db } });
  assert.deepEqual((await search.json()).products.map(item => item.id), ["product-0001"]);
  const category = await onRequestGet({ request: new Request("https://store.example/api/website-store?projectId=" + PROJECT + "&categoryId=category-1"), env: { DB: db } });
  assert.deepEqual((await category.json()).products.map(item => item.id), ["product-0001"]);
  const noMatch = await onRequestGet({ request: new Request("https://store.example/api/website-store?projectId=" + PROJECT + "&search=not-found"), env: { DB: db } });
  assert.equal(noMatch.status, 200);
  assert.deepEqual((await noMatch.json()).products, []);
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
  const paidData = await paid.json();
  assert.equal(paidData.paymentStatus, "paid");
  assert.equal(paidData.emailDeliveryStatus, "not_configured");
  assert.equal(paidData.statusEmailPreview.kind, "transactional");
  assert.equal(db.orders[0].payment_status, "paid");
});



test("Store GET rejects an unverified Origin with 403 instead of throwing", async () => {
  const db = mock(null);
  const request = new Request("https://preview.example/api/website-store?projectId=" + PROJECT, {
    headers: { Origin: "https://unverified.example" }
  });
  const response = await onRequestGet({ request, env: { DB: db } });
  assert.equal(response.status, 403);
  assert.equal((await response.json()).success, false);
});

test("Store POST rejects an unverified Origin with 403 instead of throwing", async () => {
  const db = mock(await hash(OWNER));
  const request = new Request("https://preview.example/api/website-store", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "https://unverified.example" },
    body: JSON.stringify({ projectId: PROJECT, ownerKey: OWNER, action: "get_settings" })
  });
  const response = await onRequestPost({ request, env: { DB: db } });
  assert.equal(response.status, 403);
  assert.equal((await response.json()).success, false);
});


test("Store checkout rejects an unregistered cross-origin website before touching another project's data", async () => {
  const db = mock(null);
  db.products.push({ id: "product-0001", project_id: PROJECT, sku: "SKU-1", name: "Mouse", price_minor: 10000, currency: "INR", inventory_quantity: 8, is_active: 1 });
  const response = await onRequestPost({ request: req({
    projectId: PROJECT, action: "place_order", paymentMethod: "cash_on_delivery",
    customer: { name: "Buyer", email: "buyer@example.com", phone: "+919876543210" },
    shippingAddress: { line1: "12 Main Road", city: "Jaipur", postalCode: "302001", country: "India" },
    items: [{ productId: "product-0001", quantity: 1 }]
  }, "https://attacker.example"), env: { DB: db } });
  assert.equal(response.status, 403);
  assert.equal(db.orders.length, 0);
  assert.equal(db.products[0].inventory_quantity, 8);
});

test("Store checkout accepts a cross-origin website only when its hostname is verified for the project", async () => {
  const db = mock(null, "shop.example.com");
  db.products.push({ id: "product-0001", project_id: PROJECT, sku: "SKU-1", name: "Mouse", price_minor: 10000, currency: "INR", inventory_quantity: 8, is_active: 1 });
  const response = await onRequestPost({ request: req({
    projectId: PROJECT, action: "place_order", paymentMethod: "cash_on_delivery",
    customer: { name: "Buyer", email: "buyer@example.com", phone: "+919876543210" },
    shippingAddress: { line1: "12 Main Road", city: "Jaipur", postalCode: "302001", country: "India" },
    items: [{ productId: "product-0001", quantity: 1 }]
  }, "https://shop.example.com"), env: { DB: db } });
  assert.equal(response.status, 201);
  assert.equal(db.orders.length, 1);
  assert.equal(db.products[0].inventory_quantity, 7);
});


test("Store GET blocks branch Preview database access unless isolated D1 is explicitly enabled", async () => {
  const request = new Request(`https://website-studio-step1-editor.ai-creation-universe.pages.dev/api/website-store?projectId=${PROJECT}`);
  const blocked = await onRequestGet({ request, env: { DB: mock(null) } });
  assert.equal(blocked.status, 503);
  const allowed = await onRequestGet({ request, env: { DB: mock(null), PREVIEW_DB_ISOLATED: "true" } });
  assert.equal(allowed.status, 200);
});

test("Store OPTIONS blocks branch Preview database access unless isolated D1 is explicitly enabled", async () => {
  const request = new Request(`https://website-studio-step1-editor.ai-creation-universe.pages.dev/api/website-store?projectId=${PROJECT}`, { method: "OPTIONS" });
  const blocked = await onRequestOptions({ request, env: { DB: mock(null) } });
  assert.equal(blocked.status, 503);
});


test("Store product update validates and replaces HTTPS images, permits clearing, and archive hides it publicly", async () => {
  const db = mock(await hash(OWNER));
  const categoryResponse = await onRequestPost({ request: req({ projectId: PROJECT, ownerKey: OWNER, action: "create_category", name: "Accessories" }), env: { DB: db } });
  const category = (await categoryResponse.json()).category;
  const created = await onRequestPost({ request: req({
    projectId: PROJECT, ownerKey: OWNER, action: "create_product", name: "Gaming Mouse",
    priceMinor: 129900, currency: "INR", inventoryQuantity: 12, isActive: true,
    categoryId: category.id, imageUrl: "https://images.example/mouse-old.webp"
  }), env: { DB: db } });
  assert.equal(created.status, 201);
  const product = (await created.json()).product;

  const updated = await onRequestPost({ request: req({
    projectId: PROJECT, ownerKey: OWNER, action: "update_product", id: product.id,
    name: "Gaming Mouse Pro", categoryId: category.id, priceMinor: 149900,
    imageUrl: "https://cdn.example/mouse-pro.webp"
  }), env: { DB: db } });
  assert.equal(updated.status, 200);
  assert.equal((await updated.json()).product.imageUrl, "https://cdn.example/mouse-pro.webp");
  assert.equal(db.products[0].name, "Gaming Mouse Pro");
  assert.equal(db.products[0].image_url, "https://cdn.example/mouse-pro.webp");
  assert.equal(db.products[0].price_minor, 149900);

  const unsafeUpdate = await onRequestPost({ request: req({
    projectId: PROJECT, ownerKey: OWNER, action: "update_product", id: product.id,
    imageUrl: "http://insecure.example/image.png"
  }), env: { DB: db } });
  assert.equal(unsafeUpdate.status, 400);
  assert.equal(db.products[0].image_url, "https://cdn.example/mouse-pro.webp");

  const cleared = await onRequestPost({ request: req({
    projectId: PROJECT, ownerKey: OWNER, action: "update_product", id: product.id, imageUrl: ""
  }), env: { DB: db } });
  assert.equal(cleared.status, 200);
  assert.equal(db.products[0].image_url, "");

  const restoredImage = await onRequestPost({ request: req({
    projectId: PROJECT, ownerKey: OWNER, action: "update_product", id: product.id,
    imageUrl: "https://cdn.example/mouse-final.webp"
  }), env: { DB: db } });
  assert.equal(restoredImage.status, 200);
  const publicList = await onRequestGet({
    request: new Request("https://store.example/api/website-store?projectId=" + PROJECT),
    env: { DB: db }
  });
  assert.equal(publicList.status, 200);
  assert.equal((await publicList.json()).products[0].imageUrl, "https://cdn.example/mouse-final.webp");

  const archived = await onRequestPost({ request: req({ projectId: PROJECT, ownerKey: OWNER, action: "archive_product", id: product.id }), env: { DB: db } });
  assert.equal(archived.status, 200);
  assert.equal(db.products[0].is_active, 0);
  const hidden = await onRequestGet({
    request: new Request("https://store.example/api/website-store?projectId=" + PROJECT),
    env: { DB: db }
  });
  assert.equal(hidden.status, 200);
  assert.deepEqual((await hidden.json()).products, []);
  const detail = await onRequestGet({
    request: new Request("https://store.example/api/website-store?projectId=" + PROJECT + "&productSlug=gaming-mouse-pro"),
    env: { DB: db }
  });
  assert.equal(detail.status, 404);
});

test("deleting a Store category leaves its products and clears their category assignment", async () => {
  const db = mock(await hash(OWNER));
  const createdCategory = await onRequestPost({ request: req({ projectId: PROJECT, ownerKey: OWNER, action: "create_category", name: "Accessories" }), env: { DB: db } });
  const category = (await createdCategory.json()).category;
  const createdProduct = await onRequestPost({ request: req({
    projectId: PROJECT, ownerKey: OWNER, action: "create_product", name: "Mouse",
    priceMinor: 5000, categoryId: category.id, imageUrl: "https://cdn.example/mouse.png"
  }), env: { DB: db } });
  assert.equal(createdProduct.status, 201);
  const deleted = await onRequestPost({ request: req({ projectId: PROJECT, ownerKey: OWNER, action: "delete_category", id: category.id }), env: { DB: db } });
  assert.equal(deleted.status, 200);
  assert.equal(db.products.length, 1);
  assert.equal(db.products[0].category_id, null);
});

test("Store Manager exposes product image editing, update, archive and category delete safeguards", async () => {
  const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  assert.ok(source.includes('id="ws-store-product-image"'), "product image URL input should be labelled");
  assert.ok(source.includes('value={storeDraft.imageUrl}'), "image URL input should stay connected to the product draft");
  assert.ok(source.includes('storeDraft.id ? "update_product" : "create_product"'), "save should create or update the selected product");
  assert.ok(source.includes('storeRequest("archive_product", { id })'), "product removal should use safe archive behavior");
  assert.ok(source.includes('window.confirm("Archive this product?'), "archive requires explicit confirmation");
  assert.ok(source.includes('storeRequest("delete_category", { id })'), "category deletion should use the owner API");
  assert.ok(source.includes("Products in it will remain in the store but become uncategorized."), "category deletion should preserve products");
});

test("published storefront exposes accessible search, category filtering, server refresh and explicit empty/error states", async () => {
  const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  const start = source.indexOf("function buildPublicCatalogBootstrap(");
  const end = source.indexOf("\n function appendInline(parent,source){", start);
  assert.ok(start >= 0 && end > start, "public catalog bootstrap should exist as a separate renderer helper");
  const bootstrap = source.slice(start, end);
  assert.match(bootstrap, /data-acu-catalog="products"/);
  assert.match(bootstrap, /isPreviewDocument \|\| !page\.sections\.some/);
  assert.match(bootstrap, /setAttribute\("aria-label","Search products"\)/);
  assert.match(bootstrap, /setAttribute\("aria-label","Filter products by category"\)/);
  assert.match(bootstrap, /params\.set\("search",search\.value\.trim\(\)\)/);
  assert.match(bootstrap, /params\.set\("categoryId",category\.value\)/);
  assert.match(bootstrap, /No products are currently available\./);
  assert.match(bootstrap, /No products match your filters\./);
  assert.match(bootstrap, /setAttribute\("aria-live","polite"\)/);
  assert.match(bootstrap, /data-acu-catalog-error/);
  assert.match(bootstrap, /requestVersion/);
  assert.match(bootstrap, /!settings\.cod_enabled/);
  assert.doesNotMatch(bootstrap, /!storeSettings\.cod_enabled/);
  assert.match(bootstrap, /img\.loading="lazy"/);
});


test("published storefront cart exposes accessible quantity controls, stock limits and server-authoritative totals", async () => {
  const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  const start = source.indexOf("function buildPublicCatalogBootstrap(");
  const end = source.indexOf("\n function appendInline(parent,source){", start);
  assert.ok(start >= 0 && end > start, "public catalog bootstrap should be available for inspection");
  const bootstrap = source.slice(start, end);
  assert.match(bootstrap, /Decrease "\+item\.product\.name\+" quantity/);
  assert.match(bootstrap, /Increase "\+item\.product\.name\+" quantity/);
  assert.match(bootstrap, /current\.quantity\+=1/);
  assert.match(bootstrap, /current\.quantity>=20/);
  assert.match(bootstrap, /quantity>20/);
  assert.match(bootstrap, /current\.quantity-=1/);
  assert.match(bootstrap, /item\.product\.inventoryQuantity!=null&&item\.quantity>=item\.product\.inventoryQuantity/);
  assert.match(bootstrap, /Remove "\+item\.product\.name\+" from cart/);
  assert.match(bootstrap, /Final total is calculated by the server at checkout/);
  assert.match(bootstrap, /Server-calculated total:/);
});


test("Store checkout validates customer, address, payment method and cart shape before creating orders", async () => {
  const db = mock(null);
  db.products.push({ id: "product-0001", project_id: PROJECT, sku: "SKU-1", name: "Mouse", price_minor: 10000, currency: "INR", inventory_quantity: 5, is_active: 1 });
  const valid = {
    projectId: PROJECT, action: "place_order", paymentMethod: "cash_on_delivery",
    customer: { name: "Buyer", email: "buyer@example.com", phone: "+919876543210" },
    shippingAddress: { line1: "12 Main Road", city: "Jaipur", postalCode: "302001", country: "India" },
    items: [{ productId: "product-0001", quantity: 2 }]
  };
  const invalid = [
    { ...valid, customer: { ...valid.customer, name: " " } },
    { ...valid, customer: { ...valid.customer, email: "not-an-email" } },
    { ...valid, customer: { ...valid.customer, phone: "123" } },
    { ...valid, shippingAddress: { ...valid.shippingAddress, line1: "" } },
    { ...valid, shippingAddress: { ...valid.shippingAddress, city: "" } },
    { ...valid, shippingAddress: { ...valid.shippingAddress, postalCode: "" } },
    { ...valid, shippingAddress: { ...valid.shippingAddress, country: "" } },
    { ...valid, paymentMethod: "card" },
    { ...valid, items: [] },
    { ...valid, items: Array.from({ length: 21 }, (_, index) => ({ productId: "product-" + String(index).padStart(4, "0"), quantity: 1 })) }
  ];
  for (const payload of invalid) {
    const response = await onRequestPost({ request: req(payload), env: { DB: db } });
    assert.equal(response.status, 400);
  }
  assert.equal(db.orders.length, 0);
  assert.equal(db.orderItems.length, 0);
  assert.equal(db.products[0].inventory_quantity, 5);
});

test("Store checkout rejects invalid, duplicate, over-limit and unavailable product quantities without mutations", async () => {
  const db = mock(null);
  db.products.push({ id: "product-0001", project_id: PROJECT, sku: "SKU-1", name: "Mouse", price_minor: 10000, currency: "INR", inventory_quantity: 1, is_active: 1 });
  const valid = {
    projectId: PROJECT, action: "place_order", paymentMethod: "cash_on_delivery",
    customer: { name: "Buyer", email: "buyer@example.com", phone: "+919876543210" },
    shippingAddress: { line1: "12 Main Road", city: "Jaipur", postalCode: "302001", country: "India" }
  };
  const invalidLines = [
    [{ productId: "product-0001", quantity: 0 }],
    [{ productId: "product-0001", quantity: 21 }],
    [{ productId: "bad", quantity: 1 }],
    [{ productId: "product-0001", quantity: 1 }, { productId: "product-0001", quantity: 1 }],
    [{ productId: "product-0001", quantity: 2 }],
    [{ productId: "product-9999", quantity: 1 }]
  ];
  for (const items of invalidLines) {
    const response = await onRequestPost({ request: req({ ...valid, items }), env: { DB: db } });
    assert.ok([400, 409].includes(response.status));
  }
  assert.equal(db.orders.length, 0);
  assert.equal(db.orderItems.length, 0);
  assert.equal(db.products[0].inventory_quantity, 1);
});

test("Store checkout fails closed when COD is disabled or product currency differs from store currency", async () => {
  const disabled = mock(null);
  disabled.products.push({ id: "product-0001", project_id: PROJECT, sku: "SKU-1", name: "Mouse", price_minor: 10000, currency: "INR", inventory_quantity: 5, is_active: 1 });
  disabled.settings = { ...disabled.settings, cod_enabled: 0 };
  const base = {
    projectId: PROJECT, action: "place_order", paymentMethod: "cash_on_delivery",
    customer: { name: "Buyer", email: "buyer@example.com", phone: "+919876543210" },
    shippingAddress: { line1: "12 Main Road", city: "Jaipur", postalCode: "302001", country: "India" },
    items: [{ productId: "product-0001", quantity: 1 }]
  };
  const disabledResponse = await onRequestPost({ request: req(base), env: { DB: disabled } });
  assert.equal(disabledResponse.status, 409);
  assert.equal(disabled.orders.length, 0);
  assert.equal(disabled.products[0].inventory_quantity, 5);

  const mismatch = mock(null);
  mismatch.products.push({ id: "product-0001", project_id: PROJECT, sku: "SKU-1", name: "Mouse", price_minor: 10000, currency: "USD", inventory_quantity: 5, is_active: 1 });
  const mismatchResponse = await onRequestPost({ request: req(base), env: { DB: mismatch } });
  assert.equal(mismatchResponse.status, 409);
  assert.equal(mismatch.orders.length, 0);
  assert.equal(mismatch.products[0].inventory_quantity, 5);
});


test("Store order-item snapshots remain unchanged after product edits and archiving", async () => {
  const db = mock(await hash(OWNER));
  const created = await onRequestPost({ request: req({
    projectId: PROJECT, ownerKey: OWNER, action: "create_product",
    name: "Original Mouse", sku: "MOUSE-OLD", slug: "original-mouse",
    priceMinor: 10000, currency: "INR", inventoryQuantity: 5, isActive: true
  }), env: { DB: db } });
  assert.equal(created.status, 201);
  const product = (await created.json()).product;
  const checkout = await onRequestPost({ request: req({
    projectId: PROJECT, action: "place_order", paymentMethod: "cash_on_delivery",
    customer: { name: "Buyer", email: "buyer@example.com", phone: "+919876543210" },
    shippingAddress: { line1: "12 Main Road", city: "Jaipur", postalCode: "302001", country: "India" },
    items: [{ productId: product.id, quantity: 2 }]
  }), env: { DB: db } });
  assert.equal(checkout.status, 201);
  const order = (await checkout.json()).order;
  assert.equal(db.orderItems.length, 1);
  const snapshot = { ...db.orderItems[0] };
  assert.equal(snapshot.product_name_snapshot, "Original Mouse");
  assert.equal(snapshot.sku_snapshot, "MOUSE-OLD");
  assert.equal(snapshot.unit_price_minor, 10000);
  assert.equal(snapshot.quantity, 2);
  assert.equal(snapshot.line_total_minor, 20000);

  const updated = await onRequestPost({ request: req({
    projectId: PROJECT, ownerKey: OWNER, action: "update_product", id: product.id,
    name: "Wireless Mouse Pro", sku: "MOUSE-NEW", slug: "wireless-mouse-pro",
    priceMinor: 19900, description: "Updated catalog description", inventoryQuantity: 3,
    currency: "INR", isActive: true
  }), env: { DB: db } });
  assert.equal(updated.status, 200);
  assert.equal((await updated.json()).product.name, "Wireless Mouse Pro");
  assert.equal(db.products[0].price_minor, 19900);
  assert.equal(db.products[0].sku, "MOUSE-NEW");
  assert.deepEqual(db.orderItems[0], snapshot);

  const archived = await onRequestPost({ request: req({
    projectId: PROJECT, ownerKey: OWNER, action: "archive_product", id: product.id
  }), env: { DB: db } });
  assert.equal(archived.status, 200);
  assert.deepEqual(db.orderItems[0], snapshot);

  const listed = await onRequestPost({ request: req({
    projectId: PROJECT, ownerKey: OWNER, action: "list_orders"
  }), env: { DB: db } });
  assert.equal(listed.status, 200);
  const listedOrder = (await listed.json()).orders.find(item => item.id === order.id);
  assert.ok(listedOrder);
  assert.deepEqual({
    product_name_snapshot: listedOrder.items[0].product_name_snapshot,
    sku_snapshot: listedOrder.items[0].sku_snapshot,
    unit_price_minor: listedOrder.items[0].unit_price_minor,
    quantity: listedOrder.items[0].quantity,
    line_total_minor: listedOrder.items[0].line_total_minor
  }, {
    product_name_snapshot: "Original Mouse",
    sku_snapshot: "MOUSE-OLD",
    unit_price_minor: 10000,
    quantity: 2,
    line_total_minor: 20000
  });
  assert.equal(listedOrder.totalMinor, 20500);
});


test("COD order state machine permits only documented transitions and keeps payment separate", async () => {
  const db = mock(await hash(OWNER));
  db.orders.push({ id: "order-0010", project_id: PROJECT, status: "placed", payment_status: "unpaid" });
  const transition = async (id, status) => onRequestPost({
    request: req({ projectId: PROJECT, ownerKey: OWNER, action: "update_order_status", id, status }),
    env: { DB: db }
  });
  const invalidFirst = await transition("order-0010", "shipped");
  assert.equal(invalidFirst.status, 409);
  assert.equal(db.orders[0].status, "placed");
  for (const status of ["confirmed", "processing", "shipped", "delivered"]) {
    const response = await transition("order-0010", status);
    const data = await response.json();
    assert.equal(response.status, 200);
    assert.equal(data.status, status);
    assert.equal(data.paymentStatus, "unpaid");
    assert.equal(data.emailDeliveryStatus, "not_configured");
    assert.equal(data.statusEmailPreview.kind, "transactional");
  }
  assert.equal(db.orders[0].status, "delivered");
  assert.equal(db.orders[0].payment_status, "unpaid");
  const paid = await onRequestPost({ request: req({ projectId: PROJECT, ownerKey: OWNER, action: "mark_order_paid", id: "order-0010" }), env: { DB: db } });
  assert.equal(paid.status, 200);
  assert.equal((await paid.json()).paymentStatus, "paid");
  const repeated = await onRequestPost({ request: req({ projectId: PROJECT, ownerKey: OWNER, action: "mark_order_paid", id: "order-0010" }), env: { DB: db } });
  assert.equal(repeated.status, 200);
  assert.equal((await repeated.json()).alreadyPaid, true);
  const afterDeliveryCancel = await transition("order-0010", "cancelled");
  assert.equal(afterDeliveryCancel.status, 409);
  assert.equal(db.orders[0].status, "delivered");
});

test("COD order cancellation is allowed only before delivery and terminal states cannot reopen", async () => {
  const db = mock(await hash(OWNER));
  for (const status of ["placed", "confirmed", "processing", "shipped"]) {
    const id = "order-cancel-" + status;
    db.orders.push({ id, project_id: PROJECT, status, payment_status: "unpaid" });
    const response = await onRequestPost({ request: req({ projectId: PROJECT, ownerKey: OWNER, action: "update_order_status", id, status: "cancelled" }), env: { DB: db } });
    assert.equal(response.status, 200);
    assert.equal(db.orders.find(order => order.id === id).status, "cancelled");
  }
  db.orders.push({ id: "order-terminal", project_id: PROJECT, status: "cancelled", payment_status: "unpaid" });
  const reopen = await onRequestPost({ request: req({ projectId: PROJECT, ownerKey: OWNER, action: "update_order_status", id: "order-terminal", status: "confirmed" }), env: { DB: db } });
  assert.equal(reopen.status, 409);
  assert.equal(db.orders.find(order => order.id === "order-terminal").status, "cancelled");
});

test("COD order state and payment mutations require owner authorization and remain tenant-scoped", async () => {
  const db = mock(await hash(OWNER));
  db.orders.push({ id: "order-auth-01", project_id: PROJECT, status: "placed", payment_status: "unpaid" });
  const unauthorized = await onRequestPost({ request: req({ projectId: PROJECT, ownerKey: "wrong-owner-key", action: "update_order_status", id: "order-auth-01", status: "confirmed" }), env: { DB: db } });
  assert.equal(unauthorized.status, 401);
  assert.equal(db.orders[0].status, "placed");
  const invalidStatus = await onRequestPost({ request: req({ projectId: PROJECT, ownerKey: OWNER, action: "update_order_status", id: "order-auth-01", status: "paid" }), env: { DB: db } });
  assert.equal(invalidStatus.status, 400);
  const invalidId = await onRequestPost({ request: req({ projectId: PROJECT, ownerKey: OWNER, action: "update_order_status", id: "bad", status: "confirmed" }), env: { DB: db } });
  assert.equal(invalidId.status, 400);
  const foreign = await onRequestPost({ request: req({ projectId: "223e4567-e89b-42d3-a456-426614174000", ownerKey: OWNER, action: "update_order_status", id: "order-auth-01", status: "confirmed" }), env: { DB: db } });
  assert.equal(foreign.status, 404);
  const unauthorizedPayment = await onRequestPost({ request: req({ projectId: PROJECT, ownerKey: "wrong-owner-key", action: "mark_order_paid", id: "order-auth-01" }), env: { DB: db } });
  assert.equal(unauthorizedPayment.status, 401);
  assert.equal(db.orders[0].status, "placed");
  assert.equal(db.orders[0].payment_status, "unpaid");
});

test("COD order compare-and-set conflicts return 409 instead of overwriting concurrent changes", async () => {
  const db = mock(await hash(OWNER));
  db.orders.push({ id: "order-race-01", project_id: PROJECT, status: "placed", payment_status: "unpaid" });
  db.forceOrderStatusConflict = true;
  const statusConflict = await onRequestPost({ request: req({ projectId: PROJECT, ownerKey: OWNER, action: "update_order_status", id: "order-race-01", status: "confirmed" }), env: { DB: db } });
  assert.equal(statusConflict.status, 409);
  assert.equal(db.orders[0].status, "processing");

  db.orders.push({ id: "order-race-02", project_id: PROJECT, status: "delivered", payment_status: "unpaid" });
  db.forcePaymentStatusConflict = true;
  const paymentConflict = await onRequestPost({ request: req({ projectId: PROJECT, ownerKey: OWNER, action: "mark_order_paid", id: "order-race-02" }), env: { DB: db } });
  assert.equal(paymentConflict.status, 409);
  assert.equal(db.orders.find(order => order.id === "order-race-02").payment_status, "paid");
  const retry = await onRequestPost({ request: req({ projectId: PROJECT, ownerKey: OWNER, action: "mark_order_paid", id: "order-race-02" }), env: { DB: db } });
  assert.equal(retry.status, 200);
  assert.equal((await retry.json()).alreadyPaid, true);
});


test("concurrent COD checkouts cannot oversell stock and failed atomic batches leave no partial order", async () => {
  const db = mock(null);
  db.products.push({ id: "product-stock-01", project_id: PROJECT, sku: "STOCK-1", name: "Limited Mouse", price_minor: 10000, currency: "INR", inventory_quantity: 3, is_active: 1 });
  db.holdCheckoutReads(2);
  const payload = {
    projectId: PROJECT, action: "place_order", paymentMethod: "cash_on_delivery",
    customer: { name: "Buyer", email: "buyer@example.com", phone: "+919876543210" },
    shippingAddress: { line1: "12 Main Road", city: "Jaipur", postalCode: "302001", country: "India" },
    items: [{ productId: "product-stock-01", quantity: 2 }]
  };
  const [first, second] = await Promise.all([
    onRequestPost({ request: req(payload), env: { DB: db } }),
    onRequestPost({ request: req(payload), env: { DB: db } })
  ]);
  assert.deepEqual([first.status, second.status].sort((a, b) => a - b), [201, 409]);
  assert.equal(db.products[0].inventory_quantity, 1);
  assert.equal(db.orders.length, 1);
  assert.equal(db.orderItems.length, 1);
  assert.equal(db.orders[0].total_minor, 20500);
});

test("cancelling a placed COD order releases its reserved stock exactly once", async () => {
  const db = mock(await hash(OWNER));
  db.products.push({ id: "product-stock-02", project_id: PROJECT, sku: "STOCK-2", name: "Stocked Mouse", price_minor: 10000, currency: "INR", inventory_quantity: 5, is_active: 1 });
  const checkout = await onRequestPost({ request: req({
    projectId: PROJECT, action: "place_order", paymentMethod: "cash_on_delivery",
    customer: { name: "Buyer", email: "buyer@example.com", phone: "+919876543210" },
    shippingAddress: { line1: "12 Main Road", city: "Jaipur", postalCode: "302001", country: "India" },
    items: [{ productId: "product-stock-02", quantity: 2 }]
  }), env: { DB: db } });
  assert.equal(checkout.status, 201);
  const orderId = (await checkout.json()).order.id;
  assert.equal(db.products[0].inventory_quantity, 3);
  const cancelled = await onRequestPost({ request: req({ projectId: PROJECT, ownerKey: OWNER, action: "update_order_status", id: orderId, status: "cancelled" }), env: { DB: db } });
  assert.equal(cancelled.status, 200);
  assert.equal(db.products[0].inventory_quantity, 5);
  const repeated = await onRequestPost({ request: req({ projectId: PROJECT, ownerKey: OWNER, action: "update_order_status", id: orderId, status: "cancelled" }), env: { DB: db } });
  assert.equal(repeated.status, 409);
  assert.equal(db.products[0].inventory_quantity, 5);
});

test("Store migration defines atomic stock guard, reservation and one-time cancellation release triggers", async () => {
  const migration = await readFile(new URL("../migrations/0013_website_storefront.sql", import.meta.url), "utf8");
  assert.match(migration, /website_store_order_item_stock_guard BEFORE INSERT/);
  assert.ok(migration.includes("inventory_quantity>=NEW.quantity"));
  assert.match(migration, /website_store_order_item_reserve_stock AFTER INSERT/);
  assert.ok(migration.includes("inventory_quantity=inventory_quantity-NEW.quantity"));
  assert.match(migration, /website_store_order_cancel_restock AFTER UPDATE OF status/);
  assert.ok(migration.includes("NEW.status='cancelled' AND OLD.status<>'cancelled'"));
  assert.ok(migration.includes("inventory_quantity=inventory_quantity+(SELECT COALESCE(SUM(oi.quantity)"));
});


test("Store low-stock threshold settings default, persist and reject invalid values", async () => {
  const db = mock(await hash(OWNER));
  const defaults = await onRequestPost({ request: req({ projectId: PROJECT, ownerKey: OWNER, action: "get_settings" }), env: { DB: db } });
  assert.equal(defaults.status, 200);
  assert.equal((await defaults.json()).settings.low_stock_threshold, 5);
  const payload = {
    projectId: PROJECT, ownerKey: OWNER, action: "update_settings", storeName: "Demo Store",
    currency: "INR", codEnabled: true, shippingFeeMinor: 500, taxRateBps: 0,
    taxLabel: "Tax", taxShippingEnabled: false, lowStockThreshold: 2
  };
  const saved = await onRequestPost({ request: req(payload), env: { DB: db } });
  assert.equal(saved.status, 200);
  assert.equal((await saved.json()).settings.low_stock_threshold, 2);
  assert.equal(db.settings.low_stock_threshold, 2);
  for (const lowStockThreshold of [-1, 1.5, 100001, "not-a-number"]) {
    const invalid = await onRequestPost({ request: req({ ...payload, lowStockThreshold }), env: { DB: db } });
    assert.equal(invalid.status, 400);
  }
  assert.equal(db.settings.low_stock_threshold, 2);
});

test("Store Manager delivers accessible in-app low-stock alerts and refreshes after stock-restoring order changes", async () => {
  const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  assert.ok(source.includes("const lowStockProducts = storeProducts.filter(product => product.isActive && product.inventoryQuantity != null"));
  assert.ok(source.includes("Number(product.inventoryQuantity) <= Number(storeSettings.low_stock_threshold ?? 5)"));
  assert.ok(source.includes('id="ws-store-low-stock-threshold"'));
  assert.ok(source.includes("Low-stock alerts ("));
  assert.ok(source.includes("data-low-stock-alert-count={lowStockProducts.length}"));
  assert.ok(source.includes('aria-live="polite" aria-atomic="true"'));
  assert.ok(source.includes("No active products are at or below the low-stock threshold"));
  assert.ok(source.includes("No email or external notification is sent."));
  assert.ok(source.includes('storeRequest("list_orders"), storeRequest("list_products")'));
  const migration = await readFile(new URL("../migrations/0018_website_store_low_stock_threshold.sql", import.meta.url), "utf8");
  assert.ok(migration.includes("ADD COLUMN low_stock_threshold INTEGER NOT NULL DEFAULT 5"));
  assert.ok(migration.includes("CHECK(low_stock_threshold BETWEEN 0 AND 100000)"));
});


test("Store settings accept documented tax and shipping boundaries and reject unsafe values", async () => {
  const db = mock(await hash(OWNER));
  const base = {
    projectId: PROJECT, ownerKey: OWNER, action: "update_settings", storeName: "Boundary Store",
    currency: "INR", codEnabled: true, shippingFeeMinor: 0, taxRateBps: 0,
    taxLabel: "GST", taxShippingEnabled: false, lowStockThreshold: 0
  };
  const zero = await onRequestPost({ request: req(base), env: { DB: db } });
  assert.equal(zero.status, 200);
  assert.equal((await zero.json()).settings.tax_rate_bps, 0);
  assert.equal(db.settings.shipping_fee_minor, 0);
  const maximum = await onRequestPost({ request: req({ ...base, shippingFeeMinor: Number.MAX_SAFE_INTEGER, taxRateBps: 10000, taxShippingEnabled: true, lowStockThreshold: 100000 }), env: { DB: db } });
  assert.equal(maximum.status, 200);
  assert.equal(db.settings.tax_rate_bps, 10000);
  assert.equal(db.settings.low_stock_threshold, 100000);
  for (const invalid of [
    { shippingFeeMinor: -1 }, { shippingFeeMinor: Number.MAX_SAFE_INTEGER + 1 },
    { taxRateBps: -1 }, { taxRateBps: 10001 }, { taxRateBps: 12.5 },
    { lowStockThreshold: -1 }, { lowStockThreshold: 100001 }, { lowStockThreshold: 1.5 }
  ]) {
    const response = await onRequestPost({ request: req({ ...base, ...invalid }), env: { DB: db } });
    assert.equal(response.status, 400);
  }
  assert.equal(db.settings.tax_rate_bps, 10000);
});

test("Store tax calculation handles tax-exclusive shipping, zero rate and 100-percent boundary", async () => {
  const place = async settings => {
    const db = mock(null);
    db.products.push({ id: "product-tax-01", project_id: PROJECT, sku: "TAX-1", name: "Tax Test", price_minor: 10000, currency: "INR", inventory_quantity: 5, is_active: 1 });
    db.settings = { store_name: "Tax Store", currency: "INR", cod_enabled: 1, shipping_fee_minor: 500, tax_rate_bps: 0, tax_label: "GST", tax_shipping_enabled: 0, low_stock_threshold: 5, ...settings };
    const response = await onRequestPost({ request: req({
      projectId: PROJECT, action: "place_order", paymentMethod: "cash_on_delivery",
      customer: { name: "Buyer", email: "buyer@example.com", phone: "+919876543210" },
      shippingAddress: { line1: "12 Main Road", city: "Jaipur", postalCode: "302001", country: "India" },
      items: [{ productId: "product-tax-01", quantity: 2 }]
    }), env: { DB: db } });
    return { response, db };
  };
  const exclusive = await place({ tax_rate_bps: 750, tax_shipping_enabled: 0 });
  const exclusiveOrder = (await exclusive.response.json()).order;
  assert.equal(exclusive.response.status, 201);
  assert.equal(exclusiveOrder.taxMinor, 1500);
  assert.equal(exclusiveOrder.totalMinor, 22000);

  const zero = await place({ tax_rate_bps: 0, tax_shipping_enabled: 1 });
  const zeroOrder = (await zero.response.json()).order;
  assert.equal(zeroOrder.taxMinor, 0);
  assert.equal(zeroOrder.totalMinor, 20500);

  const maximum = await place({ tax_rate_bps: 10000, tax_shipping_enabled: 1 });
  const maximumOrder = (await maximum.response.json()).order;
  assert.equal(maximumOrder.taxMinor, 20500);
  assert.equal(maximumOrder.totalMinor, 41000);
});

test("Store Manager preserves saved shipping and tax values when another setting is changed", async () => {
  const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  assert.ok(source.includes("const fee = Number(storeSettings.shipping_fee_major ?? (Number(storeSettings.shipping_fee_minor || 0) / 100));"));
  assert.ok(source.includes("const taxRate = Number(storeSettings.tax_rate_percent ?? (Number(storeSettings.tax_rate_bps || 0) / 100));"));
  assert.ok(source.includes("shippingFeeMinor: Math.round(fee * 100)"));
  assert.ok(source.includes("taxRateBps: Math.round(taxRate * 100)"));
});


test("Storefront policy links persist safely and are exposed to verified customer origins", async () => {
  const db = mock(await hash(OWNER), "store.example");
  const base = {
    projectId: PROJECT, ownerKey: OWNER, action: "update_settings", storeName: "Policy Store",
    currency: "INR", codEnabled: true, shippingFeeMinor: 500, taxRateBps: 0,
    taxLabel: "Tax", taxShippingEnabled: false, lowStockThreshold: 5
  };
  const saved = await onRequestPost({ request: req({
    ...base, termsUrl: "/terms-and-conditions", privacyPolicyUrl: "https://example.com/privacy",
    shippingPolicyUrl: "https://example.com/shipping", returnsPolicyUrl: "/returns-and-refunds"
  }), env: { DB: db } });
  assert.equal(saved.status, 200);
  const savedSettings = (await saved.json()).settings;
  assert.equal(savedSettings.terms_url, "/terms-and-conditions");
  assert.equal(savedSettings.privacy_policy_url, "https://example.com/privacy");
  assert.equal(savedSettings.shipping_policy_url, "https://example.com/shipping");
  assert.equal(savedSettings.returns_policy_url, "/returns-and-refunds");

  const preserved = await onRequestPost({ request: req(base), env: { DB: db } });
  assert.equal(preserved.status, 200);
  assert.equal(db.settings.terms_url, "/terms-and-conditions");
  assert.equal(db.settings.privacy_policy_url, "https://example.com/privacy");

  const unsafe = [
    { termsUrl: "javascript:alert(1)" },
    { privacyPolicyUrl: "http://example.com/privacy" },
    { shippingPolicyUrl: "//evil.example/shipping" },
    { returnsPolicyUrl: "https://user:pass@example.com/returns" }
  ];
  for (const fields of unsafe) {
    const response = await onRequestPost({ request: req({ ...base, ...fields }), env: { DB: db } });
    assert.equal(response.status, 400);
  }
  assert.equal(db.settings.terms_url, "/terms-and-conditions");

  const publicResponse = await onRequestGet({
    request: new Request("https://builder.example/api/website-store?projectId=" + PROJECT, { headers: { Origin: "https://store.example" } }),
    env: { DB: db }
  });
  assert.equal(publicResponse.status, 200);
  const publicSettings = (await publicResponse.json()).settings;
  assert.equal(publicSettings.terms_url, "/terms-and-conditions");
  assert.equal(publicSettings.privacy_policy_url, "https://example.com/privacy");
});

test("Published checkout renders configured policy links as safe accessible anchors", async () => {
  const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  for (const id of ["ws-store-terms-url", "ws-store-privacy-url", "ws-store-shipping-policy-url", "ws-store-returns-policy-url"]) {
    assert.ok(source.includes('id="' + id + '"'));
  }
  assert.ok(source.includes('data-cart-policies role="group" aria-label="Store policies"'));
  assert.ok(source.includes('["Terms & Conditions",settings.terms_url]'));
  assert.ok(source.includes('["Privacy Policy",settings.privacy_policy_url]'));
  assert.ok(source.includes('["Shipping Policy",settings.shipping_policy_url]'));
  assert.ok(source.includes('["Returns & Refunds",settings.returns_policy_url]'));
  assert.ok(source.includes('link.href=href'));
  assert.ok(source.includes('link.target="_blank";link.rel="noopener noreferrer"'));
  assert.ok(source.includes("Review the store policies before placing your order."));
  assert.ok(source.includes("Store policies have not been configured by the owner."));
  const migration = await readFile(new URL("../migrations/0019_website_store_policy_links.sql", import.meta.url), "utf8");
  for (const column of ["terms_url", "privacy_policy_url", "shipping_policy_url", "returns_policy_url"]) {
    assert.ok(migration.includes("ADD COLUMN " + column + " TEXT NOT NULL DEFAULT ''"));
  }
});


test("Checkout stores optional marketing consent separately and never claims an email was sent", async () => {
  const db = mock(await hash(OWNER));
  db.products.push({ id: "product-email-01", project_id: PROJECT, sku: "EMAIL-1", name: "Email Test Item", price_minor: 12000, currency: "INR", inventory_quantity: 10, is_active: 1 });
  const base = {
    projectId: PROJECT, action: "place_order", paymentMethod: "cash_on_delivery",
    customer: { name: "Buyer", email: "buyer@example.com", phone: "+919876543210" },
    shippingAddress: { line1: "12 Main Road", city: "Jaipur", postalCode: "302001", country: "India" },
    items: [{ productId: "product-email-01", quantity: 1 }]
  };
  const noConsent = await onRequestPost({ request: req(base), env: { DB: db } });
  assert.equal(noConsent.status, 201);
  const noConsentData = await noConsent.json();
  assert.equal(noConsentData.order.marketingEmailConsent, false);
  assert.equal(noConsentData.emailDeliveryStatus, "not_configured");
  assert.match(noConsentData.emailMessage, /no email was sent/i);
  assert.equal(db.orders[0].marketing_email_consent, 0);
  assert.equal(db.orders[0].marketing_email_consent_at, null);

  const consent = await onRequestPost({ request: req({ ...base, marketingEmailConsent: true }), env: { DB: db } });
  assert.equal(consent.status, 201);
  const consentData = await consent.json();
  assert.equal(consentData.order.marketingEmailConsent, true);
  assert.equal(db.orders[1].marketing_email_consent, 1);
  assert.ok(db.orders[1].marketing_email_consent_at);

  const invalid = await onRequestPost({ request: req({ ...base, marketingEmailConsent: "yes" }), env: { DB: db } });
  assert.equal(invalid.status, 400);
  assert.equal(db.orders.length, 2);
  const listed = await onRequestPost({ request: req({ projectId: PROJECT, ownerKey: OWNER, action: "list_orders" }), env: { DB: db } });
  assert.equal(listed.status, 200);
  const listedOrders = (await listed.json()).orders;
  const consentedOrder = listedOrders.find(order => order.marketingEmailConsent);
  assert.ok(consentedOrder);
  assert.equal(consentedOrder.emailPreview.deliveryStatus, "not_configured");
  assert.equal(consentedOrder.emailPreview.marketingContentIncluded, false);
  assert.equal(consentedOrder.statusEmailPreview.deliveryStatus, "not_configured");
});

test("Owner order list exposes plain-text transactional confirmation and status previews without marketing content", async () => {
  const order = {
    orderNumber: "ACU-TEST-123", customerName: "A Buyer", currency: "INR",
    subtotalMinor: 24000, shippingMinor: 500, taxMinor: 1800, taxLabel: "GST",
    totalMinor: 26300, paymentStatus: "unpaid", status: "placed",
    shippingAddress: { line1: "12 Main Road", city: "Jaipur", postalCode: "302001", country: "India" }
  };
  const items = [{ product_name_snapshot: "Mouse", sku_snapshot: "MOUSE-1", quantity: 2, line_total_minor: 24000 }];
  const confirmation = buildStoreOrderConfirmationEmail(order, items);
  assert.equal(confirmation.kind, "transactional");
  assert.equal(confirmation.deliveryStatus, "not_configured");
  assert.equal(confirmation.marketingContentIncluded, false);
  assert.match(confirmation.subject, /ACU-TEST-123/);
  assert.match(confirmation.text, /Mouse/);
  assert.ok(confirmation.text.includes("₹240.00"));
  assert.match(confirmation.text, /12 Main Road/);
  assert.match(confirmation.text, /no promotional content/i);
  assert.doesNotMatch(confirmation.text, /special offer|discount code|subscribe now/i);

  const status = buildStoreOrderStatusEmail(order, "shipped");
  assert.equal(status.deliveryStatus, "not_configured");
  assert.equal(status.marketingContentIncluded, false);
  assert.match(status.subject, /ACU-TEST-123/);
  assert.match(status.text, /Current order status: shipped/);
  assert.match(status.text, /Payment status: unpaid/);
});

test("Store checkout consent and email preview UI stays optional and clearly marks undelivered previews", async () => {
  const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  assert.ok(source.includes('name="marketingEmailConsent" type="checkbox"'));
  const checkoutMarkupStart = source.indexOf("panel.innerHTML=");
  const policyPosition = source.indexOf('data-cart-policies role="group" aria-label="Store policies"', checkoutMarkupStart);
  const consentPosition = source.indexOf('name="marketingEmailConsent"', checkoutMarkupStart);
  const submitPosition = source.indexOf('data-cart-submit', checkoutMarkupStart);
  assert.ok(checkoutMarkupStart >= 0 && policyPosition > checkoutMarkupStart && policyPosition < consentPosition && consentPosition < submitPosition);
  assert.ok(source.includes('marketingEmailConsent:f.get("marketingEmailConsent")==="on"'));
  assert.ok(source.includes("This is not required to place an order."));
  assert.ok(source.includes("Email confirmation is not sent because email delivery is not configured."));
  assert.ok(source.includes("Transactional order email preview (not sent)"));
  assert.ok(source.includes("Status update email preview (not sent)"));
  assert.ok(source.includes("Marketing email consent:"));
  const migration = await readFile(new URL("../migrations/0020_website_store_email_consent.sql", import.meta.url), "utf8");
  assert.ok(migration.includes("marketing_email_consent INTEGER NOT NULL DEFAULT 0"));
  assert.ok(migration.includes("marketing_email_consent_at TEXT"));
});


test("Payment gateway remains dormant until explicit owner approval", async () => {
  const api = await readFile(new URL("../functions/api/website-store.js", import.meta.url), "utf8");
  const ui = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  const spec = await readFile(new URL("../docs/WEBSITE-STUDIO-PAYMENT-GATEWAY-DORMANT-SPEC.md", import.meta.url), "utf8");
  assert.ok(spec.includes("**Status:** DORMANT"));
  assert.ok(spec.includes("Explicit owner approval is required"));
  assert.ok(spec.includes("No gateway package"));
  assert.ok(spec.includes("COD is the only enabled checkout method"));
  assert.ok(api.includes('if(b.paymentMethod!=="cash_on_delivery")'));
  assert.ok(api.includes("Online payments are not enabled."));
  assert.doesNotMatch(api, /razorpay|stripe|payu|paypal/i);
  assert.doesNotMatch(ui, /razorpay|stripe|payu|paypal/i);
  const db = mock(null);
  const rejected = await onRequestPost({ request: req({ projectId: PROJECT, action: "place_order", paymentMethod: "card" }), env: { DB: db } });
  assert.equal(rejected.status, 400);
  assert.equal(db.orders.length, 0);
});


test("Dormant payment webhook signatures verify exact raw body, HMAC and timestamp tolerance", async () => {
  const rawBody = JSON.stringify({ id: "evt_test_001", type: "payment.succeeded", amount: 2500, currency: "INR" });
  const secret = "test-webhook-secret-with-at-least-32-characters";
  const timestamp = 1800000000;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signed = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(timestamp + "." + rawBody));
  const hex = Array.from(new Uint8Array(signed), byte => byte.toString(16).padStart(2, "0")).join("");
  const signatureHeader = "t=" + timestamp + ",v1=" + hex;
  const valid = await verifyPaymentWebhookSignature({ rawBody, signatureHeader, secret, nowSeconds: timestamp });
  assert.equal(valid, true);
  assert.equal(await verifyPaymentWebhookSignature({ rawBody, signatureHeader, secret, nowSeconds: timestamp + 300 }), true);
  assert.equal(await verifyPaymentWebhookSignature({ rawBody: rawBody + " ", signatureHeader, secret, nowSeconds: timestamp }), false);
  assert.equal(await verifyPaymentWebhookSignature({ rawBody, signatureHeader, secret: "wrong-secret-with-more-than-32-characters", nowSeconds: timestamp }), false);
  assert.equal(await verifyPaymentWebhookSignature({ rawBody, signatureHeader, secret, nowSeconds: timestamp + 301 }), false);
  assert.equal(await verifyPaymentWebhookSignature({ rawBody, signatureHeader: "not-a-signature", secret, nowSeconds: timestamp }), false);
  assert.equal(await verifyPaymentWebhookSignature({ rawBody, signatureHeader, secret: "short", nowSeconds: timestamp }), false);
  assert.equal(await verifyPaymentWebhookSignature({ rawBody: "", signatureHeader, secret, nowSeconds: timestamp }), false);
  assert.equal(await verifyPaymentWebhookSignature({ rawBody, signatureHeader, secret, nowSeconds: timestamp - 301 }), false);
  assert.equal(await verifyPaymentWebhookSignature({ rawBody, signatureHeader, secret, nowSeconds: timestamp, toleranceSeconds: 0 }), false);
  assert.equal(await verifyPaymentWebhookSignature({ rawBody, signatureHeader, secret, nowSeconds: timestamp, toleranceSeconds: 901 }), false);
  assert.equal(await verifyPaymentWebhookSignature({ rawBody, signatureHeader, secret, nowSeconds: timestamp + 1.5 }), false);
  assert.equal(await verifyPaymentWebhookSignature({ rawBody, signatureHeader: "t=" + timestamp + ",v1=" + "0".repeat(64), secret, nowSeconds: timestamp }), false);
});

test("Dormant webhook event insert is replay-idempotent and stores only a payload hash", async () => {
  const seen = new Map();
  const attempted = [];
  const db = {
    prepare(sql) {
      assert.ok(sql.includes("ON CONFLICT(provider,event_id) DO NOTHING"));
      return {
        bind(...values) {
          attempted.push(values);
          return {
            values,
            async run() {
              const key = values[2] + ":" + values[3];
              if (seen.has(key)) return { meta: { changes: 0 } };
              seen.set(key, values);
              return { meta: { changes: 1 } };
            }
          };
        }
      };
    }
  };
  const args = {
    projectId: PROJECT, provider: "test-provider", eventId: "evt_replay_001",
    eventType: "payment.succeeded", rawBody: '{"id":"evt_replay_001","amount":2500}'
  };
  const first = await preparePaymentWebhookEventInsert(db, args);
  const firstResult = await first.run();
  assert.equal(firstResult.meta.changes, 1);
  const second = await preparePaymentWebhookEventInsert(db, { ...args, receivedAt: "2026-12-22T00:00:00.000Z" });
  const secondResult = await second.run();
  assert.equal(secondResult.meta.changes, 0);
  const changedPayload = await preparePaymentWebhookEventInsert(db, { ...args, rawBody: '{"id":"evt_replay_001","amount":9999}' });
  assert.equal((await changedPayload.run()).meta.changes, 0);
  assert.notEqual(attempted[0][5], attempted[2][5], "same event ID with changed raw body must produce a different digest for anomaly detection");
  assert.equal(seen.size, 1);
  const stored = [...seen.values()][0];
  assert.equal(stored[1], PROJECT);
  assert.equal(stored[2], "test-provider");
  assert.equal(stored[3], "evt_replay_001");
  assert.match(stored[5], /^[a-f0-9]{64}$/);
  assert.equal(stored.includes(args.rawBody), false);

  const otherProvider = await preparePaymentWebhookEventInsert(db, { ...args, provider: "another-test-provider" });
  assert.equal((await otherProvider.run()).meta.changes, 1);
  await assert.rejects(() => preparePaymentWebhookEventInsert(db, { ...args, eventId: "" }), TypeError);
  await assert.rejects(() => preparePaymentWebhookEventInsert(db, { ...args, eventId: "evt\ninvalid" }), TypeError);
});

test("Dormant payment specification defines refund, cancellation and dispute states without money movement", async () => {
  const spec = await readFile(new URL("../docs/WEBSITE-STUDIO-PAYMENT-GATEWAY-DORMANT-SPEC.md", import.meta.url), "utf8");
  const api = await readFile(new URL("../functions/api/website-store.js", import.meta.url), "utf8");
  assert.match(spec, /Fulfilment\/order status[\s\S]*?Payment status[\s\S]*?Refund status[\s\S]*?Dispute status/);
  assert.match(spec, /cumulative successful refund amount[\s\S]*?never exceed the captured amount/);
  assert.match(spec, /Cancellation after capture requires a separately tracked refund request/);
  assert.match(spec, /COD remains distinct[\s\S]*?releases reserved stock exactly once/);
  assert.match(spec, /no payment\/refund\/dispute API, no schema migration, no provider connection and no live\/test-mode money movement/);
  assert.doesNotMatch(api, /refund_payment|create_refund|payment_dispute|gateway_webhook/);
  assert.match(spec, /separate explicit owner approval/);
});

test("Webhook replay ledger migration is dormant and payment API has no active webhook route", async () => {
  const migration = await readFile(new URL("../migrations/0021_website_store_payment_webhook_events.sql", import.meta.url), "utf8");
  const api = await readFile(new URL("../functions/api/website-store.js", import.meta.url), "utf8");
  const spec = await readFile(new URL("../docs/WEBSITE-STUDIO-PAYMENT-GATEWAY-DORMANT-SPEC.md", import.meta.url), "utf8");
  assert.ok(migration.includes("UNIQUE(provider, event_id)"));
  assert.ok(migration.includes("payload_sha256"));
  assert.ok(!migration.includes("raw_payload"));
  assert.ok(!api.includes("verifyPaymentWebhookSignature"));
  assert.ok(spec.includes("No gateway package, provider binding, payment-intent route, webhook route"));
  assert.ok(spec.includes("DORMANT"));
  assert.ok(spec.includes("five-minute timestamp tolerance"));
  assert.ok(spec.includes("different digest as a security anomaly"));
  assert.ok(spec.includes("atomically"));
});


test("Dormant carrier specification defines provider, idempotency, failure, tracking and privacy boundaries without activation", async () => {
  const spec = await readFile(new URL("../docs/WEBSITE-STUDIO-PAYMENT-GATEWAY-DORMANT-SPEC.md", import.meta.url), "utf8");
  const api = await readFile(new URL("../functions/api/website-store.js", import.meta.url), "utf8");
  assert.match(spec, /Future shipping and carrier integration contract — design only/);
  assert.match(spec, /quoteShipment\(input\)[\s\S]*?createShipment\(input, idempotencyKey\)[\s\S]*?getShipment\(providerShipmentId\)[\s\S]*?cancelShipment\(providerShipmentId, idempotencyKey\)/);
  assert.match(spec, /stable idempotency key scoped to project, order, operation/);
  assert.match(spec, /unknown outcome, not as failure/);
  assert.match(spec, /bounded exponential backoff with jitter/);
  assert.match(spec, /reconciliation_required/);
  assert.match(spec, /verify the exact raw request body[\s\S]*?signature/);
  assert.match(spec, /redact them from routine logs and diagnostics/);
  assert.match(spec, /no carrier adapter, carrier API route, carrier webhook route, carrier account, credential/);
  assert.match(spec, /separate explicit owner approval/);
  assert.doesNotMatch(api, /createShipment|quoteShipment|carrier_webhook|book_carrier_label/);
});


test("Tax and invoice contract defines jurisdiction, GST, immutable documents and dormant failure boundaries", async () => {
  const spec = await readFile(new URL("../docs/WEBSITE-STUDIO-PAYMENT-GATEWAY-DORMANT-SPEC.md", import.meta.url), "utf8");
  const api = await readFile(new URL("../functions/api/website-store.js", import.meta.url), "utf8");
  const migration = await readFile(new URL("../migrations/0017_website_store_tax_settings.sql", import.meta.url), "utf8");
  assert.match(spec, /Jurisdiction-aware tax and invoice contract — design only/);
  assert.match(spec, /validated transaction facts and effective-dated rules/);
  assert.match(spec, /HSN\/SAC/);
  assert.match(spec, /CGST\/SGST\/IGST/);
  assert.match(spec, /Intra-State versus inter-State treatment/);
  assert.match(spec, /unique, non-reusable number/);
  assert.match(spec, /immutable order-time snapshot/);
  assert.match(spec, /credit notes, debit notes/);
  assert.match(spec, /currency-aware/);
  assert.match(spec, /calculation_mismatch/);
  assert.match(spec, /invoice_number_conflict/);
  assert.match(spec, /reconciliation_required/);
  assert.match(spec, /not promoted to a verified tax engine/);
  assert.match(spec, /No new migration, D1 write, provider account/);
  assert.doesNotMatch(api, /resolveJurisdiction|calculateTax|issueTaxInvoice|createTaxInvoice|tax_invoice/);
  assert.match(api, /tax_rate_bps/);
  assert.doesNotMatch(migration, /GSTIN|invoice_number|jurisdiction_id/i);
});


test("Store OPTIONS echoes only a verified HTTPS origin and rejects unregistered or insecure origins", async () => {
  const verified = await onRequestOptions({
    request: new Request("https://builder.example/api/website-store?projectId=" + PROJECT, {
      method: "OPTIONS", headers: { Origin: "https://shop.example.com" }
    }),
    env: { DB: mock(null, "shop.example.com") }
  });
  assert.equal(verified.status, 204);
  assert.equal(verified.headers.get("Access-Control-Allow-Origin"), "https://shop.example.com");
  assert.match(verified.headers.get("Access-Control-Allow-Methods"), /GET/);
  assert.match(verified.headers.get("Access-Control-Allow-Methods"), /POST/);
  assert.equal(verified.headers.get("Access-Control-Allow-Credentials"), null);

  const unverified = await onRequestOptions({
    request: new Request("https://builder.example/api/website-store?projectId=" + PROJECT, {
      method: "OPTIONS", headers: { Origin: "https://attacker.example" }
    }),
    env: { DB: mock(null) }
  });
  assert.equal(unverified.status, 403);
  assert.equal(unverified.headers.get("Access-Control-Allow-Origin"), null);

  const insecure = await onRequestOptions({
    request: new Request("https://builder.example/api/website-store?projectId=" + PROJECT, {
      method: "OPTIONS", headers: { Origin: "http://shop.example.com" }
    }),
    env: { DB: mock(null, "shop.example.com") }
  });
  assert.equal(insecure.status, 403);
  assert.equal(insecure.headers.get("Access-Control-Allow-Origin"), null);
});


test("Store POST echoes the exact verified origin without enabling credentialed CORS", async () => {
  const db = mock(await hash(OWNER), "shop.example.com");
  const response = await onRequestPost({
    request: req({ projectId: PROJECT, ownerKey: OWNER, action: "get_settings" }, "https://shop.example.com"),
    env: { DB: db }
  });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Access-Control-Allow-Origin"), "https://shop.example.com");
  assert.equal(response.headers.get("Access-Control-Allow-Credentials"), null);
  assert.match(response.headers.get("Vary") || "", /Origin/);
});


test("unregistered external origins fail closed before order creation or stock mutation", async () => {
  const origins = [
    "https://attacker.example",
    "http://shop.example.com",
    "https://shop.example.com:8443"
  ];
  for (const origin of origins) {
    const db = mock(null);
    db.products.push({
      id: "product-guard-001",
      project_id: PROJECT,
      sku: "GUARD-001",
      name: "Guarded Mouse",
      price_minor: 12500,
      currency: "INR",
      inventory_quantity: 4,
      is_active: 1
    });
    const response = await onRequestPost({
      request: req({
        projectId: PROJECT,
        action: "place_order",
        paymentMethod: "cash_on_delivery",
        customer: { name: "Test Buyer", email: "buyer@example.com", phone: "+919876543210" },
        shippingAddress: { line1: "12 Test Road", city: "Jaipur", postalCode: "302001", country: "India" },
        items: [{ productId: "product-guard-001", quantity: 2 }]
      }, origin),
      env: { DB: db }
    });
    assert.equal(response.status, 403, origin);
    assert.equal(db.orders.length, 0, origin);
    assert.equal(db.orderItems.length, 0, origin);
    assert.equal(db.products[0].inventory_quantity, 4, origin);
  }
});


test("public Store reads isolate products, categories, product detail and settings by tenant", async () => {
  const otherProject = "223e4567-e89b-42d3-a456-426614174000";
  const db = mock(null);
  db.settingsByProject[PROJECT] = {
    store_name: "Tenant A Public Store",
    currency: "INR",
    cod_enabled: 1,
    shipping_fee_minor: 250,
    tax_rate_bps: 0,
    tax_label: "Tax A",
    tax_shipping_enabled: 0,
    terms_url: "",
    privacy_policy_url: "",
    shipping_policy_url: "",
    returns_policy_url: ""
  };
  db.settingsByProject[otherProject] = {
    store_name: "TENANT B PRIVATE STORE",
    currency: "USD",
    cod_enabled: 0,
    shipping_fee_minor: 99999,
    tax_rate_bps: 850,
    tax_label: "PRIVATE TAX B",
    tax_shipping_enabled: 1,
    terms_url: "https://tenant-b.example/terms",
    privacy_policy_url: "https://tenant-b.example/privacy",
    shipping_policy_url: "",
    returns_policy_url: ""
  };
  db.categories.push(
    { id: "category-a", project_id: PROJECT, name: "Tenant A Category", slug: "tenant-a" },
    { id: "category-b", project_id: otherProject, name: "TENANT B SECRET CATEGORY", slug: "tenant-b" }
  );
  db.products.push(
    { id: "product-a-001", project_id: PROJECT, category_id: "category-a", sku: "A-001", slug: "tenant-a-item", name: "Tenant A Product", description: "Public A", image_url: "", price_minor: 1500, currency: "INR", inventory_quantity: 3, is_active: 1 },
    { id: "product-b-001", project_id: otherProject, category_id: "category-b", sku: "B-SECRET", slug: "tenant-b-secret-item", name: "TENANT B PRIVATE PRODUCT", description: "Confidential B data", image_url: "", price_minor: 999999, currency: "USD", inventory_quantity: 77, is_active: 1 }
  );

  const listing = await onRequestGet({
    request: new Request("https://builder.example/api/website-store?projectId=" + PROJECT),
    env: { DB: db }
  });
  assert.equal(listing.status, 200);
  const publicData = await listing.json();
  assert.deepEqual(publicData.products.map(item => item.id), ["product-a-001"]);
  assert.deepEqual(publicData.categories.map(item => item.id), ["category-a"]);
  assert.equal(publicData.settings.store_name, "Tenant A Public Store");
  assert.equal(publicData.settings.currency, "INR");
  assert.doesNotMatch(JSON.stringify(publicData), /TENANT B|PRIVATE|tenant-b\.example|product-b-001|category-b/);
  assert.ok(db.queries.some(query => query === "SELECT * FROM website_store_products WHERE project_id=? AND is_active=1 ORDER BY updated_at DESC LIMIT 100"));
  assert.ok(db.queries.some(query => query === "SELECT id,name,slug,created_at FROM website_store_categories WHERE project_id=? ORDER BY name LIMIT 100"));
  assert.ok(db.queries.some(query => query.includes("FROM website_store_settings WHERE project_id=? LIMIT 1")));
  assert.ok(db.queries.every(query => !/FROM website_store_(?:products|categories|settings)/.test(query) || query.includes("WHERE project_id=?")));

  const foreignProduct = await onRequestGet({
    request: new Request("https://builder.example/api/website-store?projectId=" + PROJECT + "&productSlug=tenant-b-secret-item"),
    env: { DB: db }
  });
  assert.equal(foreignProduct.status, 404);
  assert.equal((await foreignProduct.json()).success, false);
});


test("every owner-only Store action rejects requests without Owner Key or platform owner session", async () => {
  const ownerActions = [
    "get_settings", "update_settings", "list_products", "list_categories",
    "create_category", "update_category", "delete_category", "create_product",
    "update_product", "archive_product", "list_orders", "update_order_status",
    "mark_order_paid"
  ];
  for (const action of ownerActions) {
    const db = mock(null);
    const beforeSettings = structuredClone(db.settings);
    const response = await onRequestPost({
      request: req({ projectId: PROJECT, action }),
      env: { DB: db }
    });
    assert.equal(response.status, 401, action);
    assert.deepEqual(db.products, [], action);
    assert.deepEqual(db.categories, [], action);
    assert.deepEqual(db.orders, [], action);
    assert.deepEqual(db.orderItems, [], action);
    assert.deepEqual(db.settings, beforeSettings, action);
  }
});

test("a verified platform account linked as the website owner can use owner Store actions without an Owner Key", async () => {
  const userId = "423e4567-e89b-42d3-a456-426614174000";
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async url => String(url).includes("/rpc/acu_is_current_auth_session") ? Response.json(true) : Response.json({ id: userId, email: "owner@example.com", email_confirmed_at: "2026-12-24T00:00:00Z" });
  const secret = "test-only-platform-jwt-secret-with-sufficient-entropy";
  const token = await platformToken(userId, secret);
  const unrelatedOwnerDb = mock(null, "", "523e4567-e89b-42d3-a456-426614174000");
  const unrelatedOwnerResponse = await onRequestPost({
    request: req({ projectId: PROJECT, action: "list_products" }, "", "Bearer " + token),
    env: { DB: unrelatedOwnerDb, SUPABASE_URL: "https://auth.example", SUPABASE_JWT_SECRET: secret, SUPABASE_ANON_KEY: "test-publishable-key" }
  });
  assert.equal(unrelatedOwnerResponse.status, 401);

  const db = mock(null, "", userId);
  const response = await onRequestPost({
    request: req({ projectId: PROJECT, action: "list_products" }, "", "Bearer " + token),
    env: { DB: db, SUPABASE_URL: "https://auth.example", SUPABASE_JWT_SECRET: secret, SUPABASE_ANON_KEY: "test-publishable-key" }
  });
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).products, []);
  globalThis.fetch = originalFetch;
});
