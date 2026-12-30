import mongoose from 'mongoose';
import { Order } from '../models/index.js';
import { toDateKey } from '../utils/dates.js';

const RECENT_ORDER_LIMIT = 8;
const NOT_CANCELLED = { status: { $ne: 'cancelled' } };

const sumBy = (rows, field) => rows.reduce((sum, row) => sum + row[field], 0);

const getSalesByOwner = () => Order.aggregate([
  { $unwind: '$ownerBreakdown' },
  { $match: NOT_CANCELLED },
  { $group: {
    _id: '$ownerBreakdown.owner',
    name: { $first: '$ownerBreakdown.ownerName' },
    sales: { $sum: '$ownerBreakdown.sales' },
    paid: { $sum: '$ownerBreakdown.paidAmount' },
    unpaid: { $sum: '$ownerBreakdown.unpaidAmount' }
  } },
  { $sort: { name: 1 } }
]);

export async function getAdminDashboard() {
  const [recentOrders, ownerSales, activeOrders, cancelled] = await Promise.all([
    Order.find().sort({ createdAt: -1 }).limit(RECENT_ORDER_LIMIT),
    getSalesByOwner(),
    Order.find(NOT_CANCELLED),
    Order.countDocuments({ status: 'cancelled' })
  ]);
  const countStatus = (status) => activeOrders.filter((order) => order.status === status).length;

  return {
    stats: {
      totalOrders: activeOrders.length,
      pending: countStatus('pending'),
      preparing: countStatus('preparing'),
      ready: countStatus('ready'),
      delivered: countStatus('delivered'),
      cancelled,
      totalSales: sumBy(activeOrders, 'totalAmount'),
      paidAmount: sumBy(activeOrders, 'paidAmount'),
      unpaidAmount: sumBy(activeOrders, 'remainingAmount')
    },
    ownerSales,
    recentOrders
  };
}

function summarizeProducts(orders) {
  const products = new Map();
  for (const item of orders.flatMap((order) => order.items)) {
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
    const date = toDateKey(order.createdAt);
    const row = days.get(date) || { date, orders: 0, sales: 0 };
    row.orders += 1;
    row.sales += order.totalAmount;
    days.set(date, row);
  }
  return [...days.values()].sort((a, b) => a.date.localeCompare(b.date));
}

export async function getAdminReport({ owner, from, to }) {
  const filter = { ...NOT_CANCELLED };
  if (owner) filter['ownerBreakdown.owner'] = new mongoose.Types.ObjectId(owner);
  if (from || to) {
    filter.createdAt = {
      ...(from && { $gte: new Date(from) }),
      ...(to && { $lte: new Date(`${to}T23:59:59.999Z`) })
    };
  }
  const orders = await Order.find(filter).sort({ createdAt: -1 });

  return {
    orders: orders.length,
    sales: sumBy(orders, 'totalAmount'),
    paid: sumBy(orders, 'paidAmount'),
    unpaid: sumBy(orders, 'remainingAmount'),
    products: summarizeProducts(orders),
    daily: summarizeDays(orders)
  };
}
