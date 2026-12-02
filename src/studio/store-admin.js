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
