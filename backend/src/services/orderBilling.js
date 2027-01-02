import { MAX_ITEM_QUANTITY } from '../constants/orders.js';
import { HttpError } from '../utils/HttpError.js';
import { roundMoney } from '../utils/money.js';

function getPaymentStatus(paidAmount, remainingAmount) {
  if (paidAmount === 0 && remainingAmount === 0) return 'unpaid';
  if (paidAmount > 0 && remainingAmount === 0) return 'paid';
  return paidAmount > 0 ? 'partially_paid' : 'unpaid';
}

/** Combines repeated products. A changed price gets its own line, so agreed prices stay fixed. */
export function mergeItems(items) {
  const lines = new Map();
  for (const item of items) {
    const key = `${item.product}:${item.price}:${item.status || 'pending'}:${item.batchId || ''}`;
    const quantity = (lines.get(key)?.quantity || 0) + item.quantity;
    if (quantity > MAX_ITEM_QUANTITY) {
      throw new HttpError(400, `You can order at most ${MAX_ITEM_QUANTITY} of ${item.name}.`);
    }
    lines.set(key, { ...(lines.get(key) || item), quantity, subtotal: roundMoney(item.price * quantity) });
  }
  return [...lines.values()];
}

/** Shares sales and payments between owners in proportion to their items. */
function createOwnerBreakdown(items, totalAmount, paidAmount) {
  const rows = new Map();
  for (const { owner, ownerName, subtotal } of items.filter((item) => item.status !== 'cancelled')) {
    const key = String(owner);
    rows.set(key, { owner, ownerName, sales: (rows.get(key)?.sales || 0) + subtotal });
  }
  return [...rows.values()].map((row) => {
    const ownerPaid = paidAmount === totalAmount ? row.sales : roundMoney(row.sales * (paidAmount / totalAmount));
    return { ...row, paidAmount: ownerPaid, unpaidAmount: Math.max(0, row.sales - ownerPaid) };
  });
}

/** Works out every amount on a bill from its items and the money received. */
export function calculateBill(items, paidAmount = 0) {
  const activeItems = items.filter((item) => item.status !== 'cancelled');
  const totalAmount = roundMoney(activeItems.reduce((sum, item) => sum + item.subtotal, 0));
  const remainingAmount = Math.max(0, roundMoney(totalAmount - paidAmount));
  return {
    totalAmount,
    paidAmount,
    remainingAmount,
    paymentStatus: getPaymentStatus(paidAmount, remainingAmount),
    ownerBreakdown: createOwnerBreakdown(activeItems, totalAmount, paidAmount)
  };
}

/** Ends the bill and its customer session in the same update. */
export function closeOrder(order) {
  order.set({ orderStatus: 'closed', closedAt: new Date(), sessionTokenHashes: [] });
}
