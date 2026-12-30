import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { MAX_ITEM_QUANTITY, NOTIFICATION_TYPES, ORDER_STATUSES } from '../constants/orders.js';
import { Counter, Notification, Order, Product, Table } from '../models/index.js';
import { emitToAdmins, emitToCustomer } from '../sockets/index.js';
import { escapeRegex } from '../utils/escapeRegex.js';
import { HttpError } from '../utils/HttpError.js';

const DUPLICATE_KEY_CODE = 11000;
const MAX_TOKEN_ATTEMPTS = 5;
const MAX_UPDATE_ATTEMPTS = 10;
const ORDER_LIST_LIMIT = 500;

async function nextTokenNumber() {
  const counter = await Counter.findOneAndUpdate(
    { name: 'order-token' },
    { $inc: { sequence: 1 } },
    { upsert: true, new: true }
  );
  return `CM-${String(counter.sequence).padStart(5, '0')}`;
}

async function loadCartProducts(items) {
  const productIds = [...new Set(items.map((item) => String(item.product)))];
  const products = await Product.find({ _id: { $in: productIds }, active: true }).populate('owner', 'name code');
  if (products.length !== productIds.length) throw new HttpError(400, 'One or more products are unavailable');
  return new Map(products.map((product) => [String(product._id), product]));
}

function createItemSnapshot(cartItem, productsById) {
  const quantity = Number(cartItem.quantity);
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_ITEM_QUANTITY) {
    throw new HttpError(400, 'Invalid quantity');
  }
  const product = productsById.get(String(cartItem.product));
  return {
    product: product._id,
    name: product.name,
    price: product.price,
    quantity,
    owner: product.owner._id,
    ownerName: product.owner.name,
    subtotal: product.price * quantity
  };
}

function createOwnerBreakdown(items) {
  const breakdown = new Map();
  for (const { owner, ownerName, subtotal } of items) {
    const key = String(owner);
    const sales = (breakdown.get(key)?.sales || 0) + subtotal;
    breakdown.set(key, { owner, ownerName, sales, paidAmount: 0, unpaidAmount: sales });
  }
  return [...breakdown.values()];
}

async function saveWithUniqueToken(details) {
  for (let attempt = 0; attempt < MAX_TOKEN_ATTEMPTS; attempt += 1) {
    try {
      return await Order.create({ ...details, tokenNumber: await nextTokenNumber() });
    } catch (error) {
      if (error?.code !== DUPLICATE_KEY_CODE) throw error;
    }
  }
  throw new HttpError(503, 'Could not allocate a unique token. Please try again.');
}

export async function placeOrder({ qrIdentifier, items: cartItems, idempotencyKey }) {
  if (!Array.isArray(cartItems) || cartItems.length === 0) throw new HttpError(400, 'Cart is empty');
  if (idempotencyKey) {
    const existing = await Order.findOne({ customerReference: idempotencyKey });
    if (existing) return { order: existing, created: false };
  }

  const table = await Table.findOne({ qrIdentifier, active: true });
  if (!table) throw new HttpError(404, 'Invalid or inactive table QR');

  const productsById = await loadCartProducts(cartItems);
  const items = cartItems.map((cartItem) => createItemSnapshot(cartItem, productsById));
  const totalAmount = items.reduce((sum, item) => sum + item.subtotal, 0);

  const order = await saveWithUniqueToken({
    table: table._id,
    tableNumber: table.number,
    items,
    ownerBreakdown: createOwnerBreakdown(items),
    totalAmount,
    remainingAmount: totalAmount,
    paymentStatus: 'unpaid',
    customerReference: idempotencyKey || crypto.randomBytes(24).toString('hex')
  });
  emitToAdmins('orders:new', order);
  return { order, created: true };
}

export async function getOrderByReference(customerReference) {
  const order = await Order.findOne({ customerReference });
  if (!order) throw new HttpError(404, 'Order not found');
  return order;
}

export async function getOrderById(id) {
  const order = await Order.findById(id);
  if (!order) throw new HttpError(404, 'Order not found');
  return order;
}

/** Applies a change to the latest order, retrying if someone else saved it first. */
export async function updateOrder(id, applyChange) {
  for (let attempt = 0; attempt < MAX_UPDATE_ATTEMPTS; attempt += 1) {
    const order = await getOrderById(id);
    applyChange(order);
    try {
      return await order.save();
    } catch (error) {
      if (!(error instanceof mongoose.Error.VersionError)) throw error;
    }
  }
  throw new HttpError(409, 'This order is being updated by someone else. Please try again.');
}

export function listOrders({ status, table, search, owner }) {
  const filter = {};
  if (status) filter.status = status;
  if (table) filter.tableNumber = table;
  if (search) filter.tokenNumber = { $regex: escapeRegex(String(search)), $options: 'i' };
  if (owner) {
    if (!mongoose.isValidObjectId(owner)) throw new HttpError(400, 'Invalid owner filter.');
    filter.$or = [{ 'items.owner': owner }, { 'ownerBreakdown.owner': owner }];
    if (!status) filter.status = { $ne: 'cancelled' };
  }
  return Order.find(filter).sort({ createdAt: -1 }).limit(ORDER_LIST_LIMIT);
}

export async function updateOrderStatus(id, { status, reason }) {
  if (!ORDER_STATUSES.includes(status)) throw new HttpError(400, 'Invalid order status');
  const order = await updateOrder(id, (current) => {
    current.status = status;
    if (status === 'cancelled') current.cancellationReason = reason || 'Cancelled by admin';
  });
  emitToAdmins('orders:update', order);
  emitToCustomer(order.customerReference, 'order:update', order);
  return order;
}

export async function notifyCustomer(id, input) {
  const order = await getOrderById(id);
  const type = NOTIFICATION_TYPES.includes(input.type) ? input.type : 'custom';
  const message = String(input.message || '').trim();
  if (!message) throw new HttpError(400, 'Notification message is required');
  const notification = await Notification.create({ order: order._id, type, message });
  emitToCustomer(order.customerReference, 'customer:notification', notification);
  return notification;
}
