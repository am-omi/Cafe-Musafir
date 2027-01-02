import { Order, Owner } from '../models/index.js';
import { businessDateFilter, toDateKey } from '../utils/dates.js';
import { HttpError } from '../utils/HttpError.js';
import { roundMoney } from '../utils/money.js';
import { escapeRegex } from '../utils/escapeRegex.js';
import { getActiveBusinessDay } from './businessDayService.js';

const RECENT_ORDER_LIMIT = 100;
const REPORT_PERIOD_MS = 30 * 24 * 60 * 60 * 1000;

/** Reduces an order to one owner's items and earnings, hiding everything else. */
export function projectOwnerOrder(order, ownerId) {
  const ownerKey = String(ownerId);
  const items = order.items
    .filter((item) => String(item.owner) === ownerKey)
    .map((item) => ({
      product: String(item.product),
      name: item.name,
      quantity: item.quantity,
      subtotal: item.subtotal,
      status: item.status || 'pending',
      batchId: item.batchId,
      addedAt: item.addedAt || order.createdAt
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

export async function getOwnerDashboard(ownerId, { period = 'today', search = '' } = {}) {
  if (!['today', 'lifetime'].includes(period)) throw new HttpError(400, 'Invalid dashboard period.');
  const owner = await findActiveOwner(ownerId);
  const businessDay = await getActiveBusinessDay();
  const dateFilter = period === 'today' ? businessDateFilter(businessDay.activeDate) : {};
  const orderFilter = { 'items.owner': owner._id };
  const normalizedSearch = String(search || '').trim();
  if (normalizedSearch) {
    orderFilter.tokenNumber = { $regex: escapeRegex(normalizedSearch.replace(/^#/, '')), $options: 'i' };
  }
  const [earningsRows, statusRows, recentOrders] = await Promise.all([
    Order.aggregate([
      { $match: { status: { $ne: 'cancelled' }, ...dateFilter } },
      { $unwind: '$ownerBreakdown' },
      { $match: { 'ownerBreakdown.owner': owner._id } },
      { $group: {
        _id: null,
        sales: { $sum: '$ownerBreakdown.sales' },
        paid: { $sum: '$ownerBreakdown.paidAmount' },
        unpaid: { $sum: '$ownerBreakdown.unpaidAmount' }
      } }
    ]),
    Order.aggregate([
      { $match: dateFilter },
      { $unwind: '$items' },
      { $match: { 'items.owner': owner._id } },
      { $group: { _id: { $ifNull: ['$items.status', 'pending'] }, count: { $sum: 1 } } }
    ]),
    Order.aggregate([
      { $match: orderFilter },
      { $addFields: {
        _ownerUnservedItems: {
          $filter: {
            input: '$items',
            as: 'item',
            cond: {
              $and: [
                { $eq: ['$$item.owner', owner._id] },
                {
                  $not: [{
                    $in: [
                      { $ifNull: ['$$item.status', 'pending'] },
                      ['delivered', 'cancelled']
                    ]
                  }]
                }
              ]
            }
          }
        }
      } },
      { $addFields: {
        _ownerHasUnserved: { $cond: [{ $gt: [{ $size: '$_ownerUnservedItems' }, 0] }, 1, 0] },
        _ownerOldestUnservedAt: {
          $min: {
            $map: {
              input: '$_ownerUnservedItems',
              as: 'item',
              in: { $ifNull: ['$$item.addedAt', '$createdAt'] }
            }
          }
        }
      } },
      { $sort: {
        _ownerHasUnserved: -1,
        _ownerOldestUnservedAt: 1,
        lastItemAddedAt: -1,
        createdAt: -1
      } },
      { $limit: RECENT_ORDER_LIMIT },
      { $project: { _ownerUnservedItems: 0, _ownerHasUnserved: 0, _ownerOldestUnservedAt: 0 } }
    ])
  ]);

  return {
    owner: { name: owner.name, code: owner.code },
    period,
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
