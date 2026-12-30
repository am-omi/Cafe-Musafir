export function projectOwnerOrder(order, ownerId) {
  const ownerKey = String(ownerId);
  const items = order.items
    .filter((item) => String(item.owner) === ownerKey)
    .map(({ name, quantity, subtotal }) => ({ name, quantity, subtotal }));
  const breakdown = order.ownerBreakdown?.find((item) => String(item.owner) === ownerKey);
  const sales = breakdown?.sales ?? items.reduce((sum, item) => sum + item.subtotal, 0);
  const paid = breakdown?.paidAmount ?? (order.totalAmount
    ? Math.round(sales * (order.paidAmount / order.totalAmount) * 100) / 100
    : 0);

  return {
    id: String(order._id),
    tokenNumber: order.tokenNumber,
    tableNumber: order.tableNumber,
    status: order.status,
    paymentStatus: order.paymentStatus,
    createdAt: order.createdAt,
    items,
    sales,
    paid,
    unpaid: breakdown?.unpaidAmount ?? Math.max(0, sales - paid)
  };
}
