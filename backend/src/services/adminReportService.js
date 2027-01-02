import mongoose from 'mongoose';
import { ORDER_STATUSES } from '../constants/orders.js';
import { Order } from '../models/index.js';
import { businessDateFilter, endOfDay, startOfDay, toDateKey } from '../utils/dates.js';
import { HttpError } from '../utils/HttpError.js';
import { getActiveBusinessDay } from './businessDayService.js';
import { projectOwnerOrder } from './ownerReportService.js';

const RECENT_ORDER_LIMIT = 8;
const NOT_CANCELLED = { status: { $ne: 'cancelled' } };

const sumBy = (rows, field) => rows.reduce((sum, row) => sum + row[field], 0);

const getSalesByOwner = (filter) => Order.aggregate([
  { $unwind: '$ownerBreakdown' },
  { $match: { ...NOT_CANCELLED, ...filter } },
  { $group: {
    _id: '$ownerBreakdown.owner',
    name: { $first: '$ownerBreakdown.ownerName' },
    sales: { $sum: '$ownerBreakdown.sales' },
    paid: { $sum: '$ownerBreakdown.paidAmount' },
    unpaid: { $sum: '$ownerBreakdown.unpaidAmount' }
  } },
  { $sort: { name: 1 } }
]);

const getStatusTotals = (filter) => Order.aggregate([
  { $match: filter },
  { $group: {
    _id: '$status',
    orders: { $sum: 1 },
    sales: { $sum: '$totalAmount' },
    paid: { $sum: '$paidAmount' },
    unpaid: { $sum: '$remainingAmount' }
  } }
]);

export async function getAdminDashboard({ period = 'today' } = {}) {
  if (!['today', 'lifetime'].includes(period)) throw new HttpError(400, 'Invalid dashboard period.');
  const businessDay = await getActiveBusinessDay();
  const filter = period === 'today' ? businessDateFilter(businessDay.activeDate) : {};
  const [recentOrders, ownerSales, statusTotals] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1 }).limit(RECENT_ORDER_LIMIT),
    getSalesByOwner(filter),
    getStatusTotals(filter)
  ]);
  const activeTotals = statusTotals.filter(({ _id }) => _id !== 'cancelled');
  const statusCounts = Object.fromEntries(ORDER_STATUSES.map((status) => [
    status,
    statusTotals.find(({ _id }) => _id === status)?.orders ?? 0
  ]));

  return {
    stats: {
      totalOrders: sumBy(activeTotals, 'orders'),
      ...statusCounts,
      totalSales: sumBy(activeTotals, 'sales'),
      paidAmount: sumBy(activeTotals, 'paid'),
      unpaidAmount: sumBy(activeTotals, 'unpaid')
    },
    ownerSales,
    recentOrders,
    businessDay
  };
}

function summarizeProducts(orders) {
  const products = new Map();
  for (const item of orders.flatMap((order) => order.items).filter((item) => item.status !== 'cancelled')) {
    const key = String(item.product);
    const row = products.get(key) || { name: item.name, quantity: 0, sales: 0 };
    row.quantity += item.quantity;
    row.sales += item.subtotal;
    products.set(key, row);
  }
  return [...products.values()].sort((a, b) => b.sales - a.sales);
}

function summarizeDays(orders) {
  const days = new Map();
  for (const order of orders) {
    const date = order.businessDate || toDateKey(order.createdAt);
    const row = days.get(date) || { date, orders: 0, sales: 0 };
    row.orders += 1;
    row.sales += order.sales;
    days.set(date, row);
  }
  return [...days.values()].sort((a, b) => a.date.localeCompare(b.date));
}

const projectWholeOrder = (order) => ({
  createdAt: order.createdAt,
  businessDate: order.businessDate,
  items: order.items,
  sales: order.totalAmount,
  paid: order.paidAmount,
  unpaid: order.remainingAmount
});

// Product IDs are kept because two products may share a name.
const projectOwnerShare = (order, owner) => ({
  ...projectOwnerOrder(order, owner),
  items: order.items.filter((item) => String(item.owner) === String(owner))
});

export async function getAdminReport({ owner, from, to }) {
  if (owner && !mongoose.isValidObjectId(owner)) throw new HttpError(400, 'Invalid owner filter.');

  const filter = { ...NOT_CANCELLED };
  if (owner) filter['ownerBreakdown.owner'] = owner;
  if (from || to) {
    const createdAt = {
      ...(from && { $gte: startOfDay(from) }),
      ...(to && { $lte: endOfDay(to) })
    };
    filter.$or = [
      { businessDate: { ...(from && { $gte: from }), ...(to && { $lte: to }) } },
      { businessDate: { $exists: false }, createdAt }
    ];
  }
  const sourceOrders = await Order.find(filter).sort({ createdAt: -1 }).lean();
  // One order can contain several owners' items, so count only the selected owner's share.
  const orders = sourceOrders.map((order) => (owner ? projectOwnerShare(order, owner) : projectWholeOrder(order)));

  return {
    orders: orders.length,
    sales: sumBy(orders, 'sales'),
    paid: sumBy(orders, 'paid'),
    unpaid: sumBy(orders, 'unpaid'),
    products: summarizeProducts(orders),
    daily: summarizeDays(orders)
  };
}
