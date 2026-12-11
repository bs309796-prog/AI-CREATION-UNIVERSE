const ORDER_STATUSES = new Set(["placed", "confirmed", "processing", "shipped", "delivered", "cancelled"]);

export function filterStoreOrders(orders, search = "", status = "all") {
  const query = String(search ?? "").trim().toLocaleLowerCase();
  const selectedStatus = String(status ?? "all").toLowerCase();
  const rows = Array.isArray(orders) ? orders : [];
  return rows.filter(order => {
    if (!order || typeof order !== "object") return false;
    const orderStatus = String(order.status ?? "").toLowerCase();
    if (!ORDER_STATUSES.has(orderStatus)) return false;
    if (selectedStatus !== "all" && (!ORDER_STATUSES.has(selectedStatus) || orderStatus !== selectedStatus)) return false;
    if (!query) return true;
    const address = order.shippingAddress && typeof order.shippingAddress === "object" ? order.shippingAddress : {};
    const searchable = [
      order.orderNumber, order.customerName, order.customerEmail, order.customerPhone,
      order.paymentStatus, order.status, address.line1, address.line2, address.city,
      address.state, address.postalCode, address.country
    ].map(value => String(value ?? "")).join(" ").toLocaleLowerCase();
    return searchable.includes(query);
  });
}

export const STORE_ORDER_FILTER_STATUSES = ["all", ...ORDER_STATUSES];

import { csvCell } from "./csv.js";

export function buildStoreOrdersCsv(orders) {
  const columns = [
    ["Order Number", order => order.orderNumber],
    ["Created At", order => order.createdAt],
    ["Customer Name", order => order.customerName],
    ["Customer Email", order => order.customerEmail],
    ["Customer Phone", order => order.customerPhone],
    ["Order Status", order => order.status],
    ["Payment Method", order => order.paymentMethod],
    ["Payment Status", order => order.paymentStatus],
    ["Currency", order => order.currency],
    ["Subtotal Minor", order => order.subtotalMinor],
    ["Shipping Minor", order => order.shippingMinor],
    ["Tax Minor", order => order.taxMinor],
    ["Total Minor", order => order.totalMinor],
    ["Address Line 1", order => order.shippingAddress?.line1],
    ["Address Line 2", order => order.shippingAddress?.line2],
    ["City", order => order.shippingAddress?.city],
    ["State", order => order.shippingAddress?.state],
    ["Postal Code", order => order.shippingAddress?.postalCode],
    ["Country", order => order.shippingAddress?.country],
    ["Item Count", order => Array.isArray(order.items) ? order.items.reduce((total, item) => total + Math.max(0, Number(item?.quantity) || 0), 0) : 0],
    ["Items", order => Array.isArray(order.items) ? order.items.map(item => (item?.product_name_snapshot || "Item") + (item?.sku_snapshot ? " [" + item.sku_snapshot + "]" : "") + " x" + (Number(item?.quantity) || 0)).join(" | ") : ""],
    ["Item Line Totals Minor", order => Array.isArray(order.items) ? order.items.map(item => Number(item?.line_total_minor) || 0).join(" | ") : ""]
  ];
  const rows = Array.isArray(orders) ? orders.filter(order => order && typeof order === "object") : [];
  return [columns.map(([label]) => csvCell(label)).join(","), ...rows.map(order =>
    columns.map(([, value]) => csvCell(value(order))).join(",")
  )].join("\r\n");
}


export function buildStoreProductsCsv(products) {
  const columns = [
    ["Product Name", product => product.name],
    ["Slug", product => product.slug],
    ["SKU", product => product.sku],
    ["Description", product => product.description],
    ["Currency", product => product.currency],
    ["Price Minor", product => product.priceMinor],
    ["Compare At Minor", product => product.compareAtMinor],
    ["Inventory Quantity", product => product.inventoryQuantity],
    ["Category ID", product => product.categoryId],
    ["Active", product => product.isActive ? "Yes" : "No"],
    ["Image URL", product => product.imageUrl]
  ];
  const rows = Array.isArray(products) ? products.filter(product => product && typeof product === "object") : [];
  return [columns.map(([label]) => csvCell(label)).join(","), ...rows.map(product =>
    columns.map(([, value]) => csvCell(value(product))).join(",")
  )].join("\r\n");
}


export function filterStoreProducts(products, search = "", status = "all") {
  const query = String(search ?? "").trim().toLocaleLowerCase();
  const selectedStatus = String(status ?? "all").toLowerCase();
  if (!["all", "active", "archived"].includes(selectedStatus)) return [];
  const rows = Array.isArray(products) ? products : [];
  return rows.filter(product => {
    if (!product || typeof product !== "object") return false;
    const isActive = product.isActive === true || product.isActive === 1;
    if (selectedStatus === "active" && !isActive) return false;
    if (selectedStatus === "archived" && isActive) return false;
    if (!query) return true;
    const searchable = [
      product.name, product.slug, product.sku, product.description, product.categoryId
    ].map(value => String(value ?? "")).join(" ").toLocaleLowerCase();
    return searchable.includes(query);
  });
}

export const STORE_PRODUCT_FILTER_STATUSES = ["all", "active", "archived"];


export function filterStoreCategories(categories, search = "") {
  const query = String(search ?? "").trim().toLocaleLowerCase();
  const rows = Array.isArray(categories) ? categories : [];
  return rows.filter(category => category && typeof category === "object" &&
    (!query || [category.name, category.slug, category.id].some(value =>
      String(value ?? "").toLocaleLowerCase().includes(query)
    ))
  );
}

export function buildStoreCategoriesCsv(categories) {
  const columns = [
    ["Category Name", category => category.name],
    ["Category ID", category => category.id],
    ["Slug", category => category.slug],
    ["Created At", category => category.created_at ?? category.createdAt]
  ];
  const rows = Array.isArray(categories) ? categories.filter(category => category && typeof category === "object") : [];
  return [columns.map(([label]) => csvCell(label)).join(","), ...rows.map(category =>
    columns.map(([, value]) => csvCell(value(category))).join(",")
  )].join("\r\n");
}
