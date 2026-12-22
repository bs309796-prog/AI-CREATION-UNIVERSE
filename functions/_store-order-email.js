function line(value, max = 180) {
  return String(value ?? "").replace(/[\\r\\n\\t]+/g, " ").trim().slice(0, max);
}

function formatMoney(minor, currency) {
  const amount = Number(minor);
  const code = /^[A-Z]{3}$/.test(String(currency || "")) ? currency : "INR";
  if (!Number.isSafeInteger(amount) || amount < 0) return code + " --";
  try {
    return new Intl.NumberFormat("en-IN", { style: "currency", currency: code }).format(amount / 100);
  } catch {
    return code + " " + (amount / 100).toFixed(2);
  }
}

export function buildStoreOrderConfirmationEmail(order, items = []) {
  const orderNumber = line(order?.orderNumber, 80) || "your order";
  const customerName = line(order?.customerName, 120) || "Customer";
  const address = order?.shippingAddress || {};
  const itemLines = items.map(item => "- " + line(item.product_name_snapshot, 160) +
    (item.sku_snapshot ? " (SKU " + line(item.sku_snapshot, 60) + ")" : "") +
    " x " + Number(item.quantity || 0) + ": " + formatMoney(item.line_total_minor, order?.currency));
  const text = [
    "Hello " + customerName + ",",
    "",
    "We received your order " + orderNumber + ".",
    "",
    "Order items:",
    ...(itemLines.length ? itemLines : ["- Item details are not available."]),
    "",
    "Subtotal: " + formatMoney(order?.subtotalMinor, order?.currency),
    "Shipping: " + formatMoney(order?.shippingMinor, order?.currency),
    line(order?.taxLabel || "Tax", 40) + ": " + formatMoney(order?.taxMinor || 0, order?.currency),
    "Total: " + formatMoney(order?.totalMinor, order?.currency),
    "Payment: Cash on Delivery (" + line(order?.paymentStatus || "unpaid", 20) + ").",
    "Order status: " + line(order?.status || "placed", 30) + ".",
    "",
    "Shipping address:",
    line(address.line1, 180),
    line(address.line2, 180),
    [address.city, address.state, address.postalCode, address.country].map(value => line(value, 80)).filter(Boolean).join(", "),
    "",
    "This is a transactional order message. It contains no promotional content."
  ].filter(Boolean).join("\\n");
  return {
    kind: "transactional",
    subject: "Order " + orderNumber + " received",
    text,
    marketingContentIncluded: false,
    deliveryStatus: "not_configured"
  };
}

export function buildStoreOrderStatusEmail(order, status) {
  const orderNumber = line(order?.orderNumber, 80) || "your order";
  const customerName = line(order?.customerName, 120) || "Customer";
  const safeStatus = line(status || order?.status || "updated", 30);
  const text = [
    "Hello " + customerName + ",",
    "",
    "There is an update for order " + orderNumber + ".",
    "Current order status: " + safeStatus + ".",
    "Payment status: " + line(order?.paymentStatus || "unpaid", 20) + ".",
    "Cash-on-Delivery payment is recorded as collected only after delivery is confirmed.",
    "",
    "This is a transactional order message. It contains no promotional content."
  ].join("\\n");
  return {
    kind: "transactional",
    subject: "Update for order " + orderNumber,
    text,
    marketingContentIncluded: false,
    deliveryStatus: "not_configured"
  };
}
