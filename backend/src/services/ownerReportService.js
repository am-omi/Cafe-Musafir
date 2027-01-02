import { Order, Owner } from '../models/index.js';
import { toDateKey } from '../utils/dates.js';
import { HttpError } from '../utils/HttpError.js';
import { roundMoney } from '../utils/money.js';
import { escapeRegex } from '../utils/escapeRegex.js';

const RECENT_ORDER_LIMIT = 100;
const REPORT_PERIOD_MS = 30 * 24 * 60 * 60 * 1000;

/** Reduces an order to one owner's items and earnings, hiding everything else. */
export function projectOwnerOrder(order, ownerId) {
  const ownerKey = String(ownerId);
  const items = order.items
    .filter((item) => String(item.owner) === ownerKey)
    .map(({ product, name, quantity, subtotal, status }) => ({
      product: String(product),
      name,
      quantity,
      subtotal,
      status: status || 'pending'
    }));
  const breakdown = order.ownerBreakdown?.find((item) => String(item.owner) === ownerKey);
  const sales = breakdown?.sales ?? items
    .filter((item) => item.status !== 'cancelled')
    .reduce((sum, item) => sum + item.subtotal, 0);
  const paid = breakdown?.paidAmount
    ?? (order.totalAmount ? roundMoney(sales * (order.paidAmount / order.totalAmount)) : 0);

  return {
    id: String(order._id),
    tokenNumber: order.tokenNumber,
    tableName: order.tableName || order.table?.name || '',
    tableNumber: order.tableNumber,
    status: order.status,
    orderStatus: order.orderStatus,
    paymentStatus: order.paymentStatus,
    createdAt: order.createdAt,
    businessDate: order.businessDate,
    notes: order.notes || [],
    items,
    sales,
    paid,
    unpaid: breakdown?.unpaidAmount ?? Math.max(0, sales - paid)
  };
}

async function findActiveOwner(ownerId) {
  const owner = await Owner.findById(ownerId).select('name code active').lean();
  if (!owner?.active) throw new HttpError(404, 'Owner account is not active.');
  return owner;
}

const createTotals = () => ({ orders: 0, sales: 0, paid: 0, unpaid: 0 });

function addToTotals(totals, order) {
  totals.orders += 1;
  totals.sales += order.sales;
  totals.paid += order.paid;
  totals.unpaid += order.unpaid;
}

function summarizeOrders(orders) {
  const summary = createTotals();
  const days = new Map();
  for (const order of orders) {
    const date = order.businessDate || toDateKey(order.createdAt);
    if (!days.has(date)) days.set(date, { date, ...createTotals() });
    addToTotals(days.get(date), order);
    addToTotals(summary, order);
  }
  return { summary, daily: [...days.values()].sort((a, b) => a.date.localeCompare(b.date)) };
}

export async function getOwnerDashboard(ownerId, search = '') {
  const owner = await findActiveOwner(ownerId);
  const orderFilter = { 'items.owner': owner._id };
  const normalizedSearch = String(search || '').trim();
  if (normalizedSearch) {
    orderFilter.tokenNumber = { $regex: escapeRegex(normalizedSearch.replace(/^#/, '')), $options: 'i' };
  }
  const [earningsRows, statusRows, recentOrders] = await Promise.all([
    Order.aggregate([
      { $unwind: '$ownerBreakdown' },
      { $match: { status: { $ne: 'cancelled' }, 'ownerBreakdown.owner': owner._id } },
      { $group: {
        _id: null,
        sales: { $sum: '$ownerBreakdown.sales' },
        paid: { $sum: '$ownerBreakdown.paidAmount' },
        unpaid: { $sum: '$ownerBreakdown.unpaidAmount' }
      } }
    ]),
    Order.aggregate([
      { $unwind: '$items' },
      { $match: { 'items.owner': owner._id } },
      { $group: { _id: { $ifNull: ['$items.status', 'pending'] }, count: { $sum: 1 } } }
    ]),
    Order.find(orderFilter).sort({ createdAt: -1 }).limit(RECENT_ORDER_LIMIT).lean()
  ]);

  return {
    owner: { name: owner.name, code: owner.code },
    earnings: earningsRows[0] || { sales: 0, paid: 0, unpaid: 0 },
    orderCounts: Object.fromEntries(statusRows.map(({ _id, count }) => [_id, count])),
    orders: recentOrders.map((order) => projectOwnerOrder(order, owner._id))
  };
}

export async function getOwnerReport(ownerId) {
  const owner = await findActiveOwner(ownerId);
  const to = new Date();
  const from = new Date(to.getTime() - REPORT_PERIOD_MS);
  const sourceOrders = await Order.find({
    status: { $ne: 'cancelled' },
    'items.owner': owner._id,
    createdAt: { $gte: from, $lte: to }
  }).sort({ createdAt: -1 }).lean();
  const orders = sourceOrders.map((order) => projectOwnerOrder(order, owner._id));

  return {
    owner: { name: owner.name, code: owner.code },
    from: from.toISOString(),
    to: to.toISOString(),
    ...summarizeOrders(orders),
    orders
  };
}
