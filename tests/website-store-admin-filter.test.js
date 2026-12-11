import test from "node:test";
import assert from "node:assert/strict";
import { filterStoreOrders, STORE_ORDER_FILTER_STATUSES, buildStoreOrdersCsv, buildStoreProductsCsv, filterStoreProducts, STORE_PRODUCT_FILTER_STATUSES, filterStoreCategories, buildStoreCategoriesCsv } from "../src/studio/store-admin.js";

const orders = [
  { orderNumber: "ACU-1001", customerName: "Asha Sharma", customerEmail: "asha@example.com", customerPhone: "+91 9876543210", status: "placed", shippingAddress: { city: "Jaipur", postalCode: "302001" } },
  { orderNumber: "ACU-1002", customerName: "Ravi Kumar", customerEmail: "ravi@example.com", status: "shipped", shippingAddress: { city: "Delhi" } },
  { orderNumber: "ACU-1003", customerName: "Asha Verma", customerEmail: "asha.v@example.com", status: "delivered", shippingAddress: { city: "Jaipur" } }
];

test("Store order search matches order number, customer, email, phone and address", () => {
  assert.equal(filterStoreOrders(orders, "acu-1002").length, 1);
  assert.equal(filterStoreOrders(orders, "ASHA").length, 2);
  assert.equal(filterStoreOrders(orders, "9876543210")[0].orderNumber, "ACU-1001");
  assert.equal(filterStoreOrders(orders, "jaipur").length, 2);
});

test("Store order status filter combines with search and supports all statuses", () => {
  assert.equal(filterStoreOrders(orders, "", "shipped")[0].orderNumber, "ACU-1002");
  assert.equal(filterStoreOrders(orders, "asha", "delivered")[0].orderNumber, "ACU-1003");
  assert.equal(filterStoreOrders(orders, "", "all").length, 3);
  assert.deepEqual(STORE_ORDER_FILTER_STATUSES.slice(0, 1), ["all"]);
});

test("Store order filtering handles malformed records and invalid status safely", () => {
  assert.deepEqual(filterStoreOrders(null), []);
  assert.deepEqual(filterStoreOrders([null, {}, ...orders], "", "not-a-status"), []);
  assert.equal(filterStoreOrders([null, {}, ...orders], "").length, 3);
  assert.equal(filterStoreOrders(orders, "no-such-order").length, 0);
});

test("Store order CSV exports selected rows and neutralizes spreadsheet formulas", () => {
  const csv = buildStoreOrdersCsv([
    { orderNumber: "=HYPERLINK(\"https://bad.example\")", customerName: "Asha, Sharma", customerEmail: "asha@example.com", status: "placed", shippingAddress: { city: "Jaipur" }, totalMinor: 12500, items: [{ product_name_snapshot: "Gaming Mouse", sku_snapshot: "MOUSE-01", quantity: 2, line_total_minor: 259800 }] }
  ]);
  assert.match(csv, /Order Number/);
  assert.match(csv, /'=HYPERLINK/);
  assert.match(csv, /"Asha, Sharma"/);
  assert.match(csv, /"Jaipur"/);
  assert.match(csv, /Gaming Mouse \[MOUSE-01\] x2/);
  assert.match(csv, /259800/);
  assert.match(csv, /Item Count/);
  assert.equal(buildStoreOrdersCsv(null).split("\r\n").length, 1);
  const multiRowCsv = buildStoreOrdersCsv([{ orderNumber: "ACU-1" }, { orderNumber: "ACU-2" }]);
  assert.equal(multiRowCsv.split("\r\n").length, 3);
  assert.match(multiRowCsv, /ACU-1/);
  assert.match(multiRowCsv, /ACU-2/);
});


test("Store product CSV exports catalog data with formula protection and CRLF rows", () => {
  const csv = buildStoreProductsCsv([
    { name: "=IMPORTXML(\"https://bad.example\")", slug: "sample-item", sku: "SKU-1", description: "A, useful item", currency: "INR", priceMinor: 12500, compareAtMinor: 15000, inventoryQuantity: 4, categoryId: "cat-1", isActive: true, imageUrl: "https://example.com/item.png" },
    { name: "Second item", slug: "second-item", sku: "SKU-2", currency: "INR", priceMinor: 5000, isActive: false }
  ]);
  assert.match(csv, /Product Name/);
  assert.match(csv, /'=IMPORTXML/);
  assert.match(csv, /"A, useful item"/);
  assert.match(csv, /SKU-1/);
  assert.match(csv, /SKU-2/);
  assert.equal(csv.split("\r\n").length, 3);
  assert.equal(buildStoreProductsCsv(null).split("\r\n").length, 1);
});


test("Store catalog search covers product fields and active/archive filters", () => {
  const products = [
    { name: "Blue Shirt", slug: "blue-shirt", sku: "SHIRT-1", description: "Cotton wear", categoryId: "apparel", isActive: true },
    { name: "Red Mug", slug: "red-mug", sku: "MUG-2", description: "Ceramic cup", categoryId: "home", isActive: false },
    { name: "Green Shirt", slug: "green-shirt", sku: "SHIRT-3", description: "Linen wear", categoryId: "apparel", isActive: true }
  ];
  assert.equal(filterStoreProducts(products, "shirt").length, 2);
  assert.equal(filterStoreProducts(products, "MUG-2")[0].name, "Red Mug");
  assert.equal(filterStoreProducts(products, "home", "archived").length, 1);
  assert.equal(filterStoreProducts(products, "shirt", "active").length, 2);
  assert.equal(filterStoreProducts(products, "", "archived").length, 1);
  assert.deepEqual(STORE_PRODUCT_FILTER_STATUSES, ["all", "active", "archived"]);
});

test("Store catalog filtering safely handles malformed products and filters", () => {
  assert.deepEqual(filterStoreProducts(null), []);
  assert.deepEqual(filterStoreProducts([null, {}, { name: "Valid", isActive: true }], "", "unknown"), []);
  assert.equal(filterStoreProducts([null, {}, { name: "Valid", isActive: true }]).length, 2);
});


test("Store categories can be searched and exported with safe CSV formatting", () => {
  const categories = [
    { id: "cat-1", name: "Gaming, Accessories", slug: "gaming-accessories", created_at: "2026-12-01" },
    { id: "cat-2", name: "=HYPERLINK(\"https://bad.example\")", slug: "unsafe-name" },
    { id: "cat-3", name: "Home & Living", slug: "home-living" }
  ];
  assert.equal(filterStoreCategories(categories, "gaming").length, 1);
  assert.equal(filterStoreCategories(categories, "CAT-3")[0].name, "Home & Living");
  assert.equal(filterStoreCategories(categories, "unknown").length, 0);
  assert.equal(filterStoreCategories(null).length, 0);
  const csv = buildStoreCategoriesCsv(categories);
  assert.match(csv, /"Gaming, Accessories"/);
  assert.match(csv, /2026-12-01/);
  assert.match(csv, /'=HYPERLINK/);
  assert.equal(csv.split("\r\n").length, 4);
  assert.equal(buildStoreCategoriesCsv([]).split("\r\n").length, 1);
});
