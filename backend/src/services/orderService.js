import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { MAX_ITEM_QUANTITY, NOTIFICATION_TYPES, ORDER_ITEM_STATUSES } from '../constants/orders.js';
import { Admin, Counter, Notification, Order, Owner, Product, Table } from '../models/index.js';
import { emitToAdmins, emitToCustomer, emitToOwner } from '../sockets/index.js';
import { getActiveBusinessDate, getActiveBusinessDay } from './businessDayService.js';
import { escapeRegex } from '../utils/escapeRegex.js';
import { HttpError } from '../utils/HttpError.js';
import { businessDateFilter } from '../utils/dates.js';
import { calculateBill, closeOrder, mergeItems } from './orderBilling.js';
import { createSessionToken, findOpenOrderByToken, hashSessionToken } from './orderSessionService.js';

const DUPLICATE_KEY_CODE = 11000;
const MAX_TOKEN_ATTEMPTS = 5;
const MAX_UPDATE_ATTEMPTS = 10;
const MAX_SESSION_TOKENS = 5;
const ORDER_LIST_LIMIT = 500;
const REQUEST_KEY_PATTERN = /^[a-zA-Z0-9_-]{16,64}$/;
const MAX_NOTE_LENGTH = 500;

// Written to also cover orders saved before bills could be closed.
const VIEW_FILTERS = {
  active: { orderStatus: { $ne: 'closed' }, paymentStatus: { $ne: 'paid' }, status: { $ne: 'cancelled' } },
  completed: { $or: [{ orderStatus: 'closed' }, { paymentStatus: 'paid' }, { status: 'cancelled' }] }
};

async function nextTokenNumber() {
  const counter = await Counter.findOneAndUpdate(
    { name: 'order-token' },
    { $inc: { sequence: 1 } },
    { upsert: true, new: true }
  );
  return String(counter.sequence);
}

async function loadCartProducts(items) {
  const productIds = [...new Set(items.map((item) => String(item.product)))];
  const products = await Product.find({ _id: { $in: productIds }, active: true }).populate('owner', 'name code');
  if (products.length !== productIds.length) throw new HttpError(400, 'One or more products are unavailable');
  return new Map(products.map((product) => [String(product._id), product]));
}

function createItemSnapshot(cartItem, productsById, batchId, addedAt) {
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
    batchId,
    addedAt,
    subtotal: product.price * quantity
  };
}

function createItemBatch(cartItems, productsById, batchId) {
  const timestamp = new Date();
  const id = batchId || crypto.randomBytes(12).toString('hex');
  return mergeItems(cartItems.map((cartItem) =>
    createItemSnapshot(cartItem, productsById, id, timestamp)));
}

function emitOwnerNewItems(order, addedItems, isAddition) {
  const itemsByOwner = new Map();
  for (const item of addedItems) {
    const ownerId = String(item.owner);
    if (!itemsByOwner.has(ownerId)) itemsByOwner.set(ownerId, []);
    itemsByOwner.get(ownerId).push({ name: item.name, quantity: item.quantity });
  }
  for (const [ownerId, items] of itemsByOwner) {
    emitToOwner(ownerId, 'owner:orders:new', {
      tokenNumber: order.tokenNumber,
      isAddition,
      addedAt: addedItems[0]?.addedAt || order.lastItemAddedAt || order.createdAt,
      items
    });
  }
}

/** Removes details that customers do not need to see. */
export function toCustomerOrder(order) {
  const { paymentConfirmedBy, ...customerOrder } = order.toJSON();
  return customerOrder;
}

export const emitOrderToCustomer = (order) =>
  emitToCustomer(order.customerReference, 'order:update', toCustomerOrder(order));

export function emitOrderChanges(order) {
  emitToAdmins('orders:update', order);
  emitOrderToCustomer(order);
  for (const ownerId of new Set(order.items.map((item) => String(item.owner)))) {
    emitToOwner(ownerId, 'owner:orders:update');
  }
}

function emitOrderNote(order, note) {
  if (!note) return;
  const notification = {
    orderId: String(order._id),
    tokenNumber: order.tokenNumber,
    tableName: order.tableName,
    note: {
      role: note.role,
      authorName: note.authorName,
      message: note.message
    }
  };
  emitToAdmins('orders:note', notification);
  for (const ownerId of new Set(order.items.map((item) => String(item.owner)))) {
    emitToOwner(ownerId, 'owner:orders:note', notification);
  }
}

function getAggregateOrderStatus(items) {
  const activeItems = items.filter((item) => item.status !== 'cancelled');
  if (!activeItems.length) return 'cancelled';
  if (activeItems.every((item) => item.status === 'delivered')) return 'delivered';
  return 'pending';
}

/** Returns the order a request key already produced, so a retry changes nothing. */
async function findRepeatedRequest(idempotencyKey, sessionToken) {
  const order = await Order.findOne({ requestKeys: idempotencyKey });
  if (!order || order.orderStatus === 'closed') return order && { order, created: false };

  const current = await findOpenOrderByToken(sessionToken);
  if (current?.id === order.id) return { order, created: false };

  // The first response was lost, so this customer never received a token.
  const newToken = createSessionToken();
  await Order.updateOne(
    { _id: order._id, orderStatus: 'open' },
    { $push: { sessionTokenHashes: { $each: [hashSessionToken(newToken)], $slice: -MAX_SESSION_TOKENS } } }
  );
  return { order, created: false, sessionToken: newToken };
}

/** Adds items to the customer's open order. Returns null if it closed in the meantime. */
function normalizeNote(note) {
  if (note === undefined || note === null || note === '') return '';
  if (typeof note !== 'string' || note.trim().length > MAX_NOTE_LENGTH) {
    throw new HttpError(400, `Order notes must be ${MAX_NOTE_LENGTH} characters or fewer.`);
  }
  return note.trim();
}

async function addToRunningOrder(sessionToken, { table, items, idempotencyKey, note }) {
  const running = await findOpenOrderByToken(sessionToken);
  if (!running) return null;

  let closed = false;
  let applied = false;
  const order = await updateOrder(running._id, (current) => {
    closed = current.orderStatus !== 'open';
    if (closed || (idempotencyKey && current.requestKeys.includes(idempotencyKey))) return;

    const mergedItems = mergeItems([...current.items.map((item) => item.toObject()), ...items]);
    const addedProductIds = new Set(items.map((item) => String(item.product)));
    for (const item of mergedItems) {
      if (addedProductIds.has(String(item.product)) && !['delivered', 'cancelled'].includes(item.status)) {
        item.status = 'pending';
      }
    }
    current.set({
      items: mergedItems,
      lastItemAddedAt: items[0]?.addedAt || new Date(),
      ...calculateBill(mergedItems, current.paidAmount)
    });
    if (note) current.notes.push({ role: 'customer', authorName: 'Customer', message: note });
    // Update table if provided (for table-based ordering)
    if (table) {
      current.table = table._id;
      current.tableName = table.name;
      current.tableNumber = table.number;
    }
    current.status = getAggregateOrderStatus(mergedItems);
    if (idempotencyKey) current.requestKeys.push(idempotencyKey);
    applied = true;
  }, '+requestKeys');
  if (closed) return null;

  if (applied) {
    emitOrderChanges(order);
    emitOwnerNewItems(order, items, true);
    if (note) emitOrderNote(order, order.notes[order.notes.length - 1]);
  }
  return order;
}

async function createOrder({ table, items, idempotencyKey, orderType = 'customer', note = '' }) {
  const sessionToken = orderType === 'customer' ? createSessionToken() : null;
  for (let attempt = 0; attempt < MAX_TOKEN_ATTEMPTS; attempt += 1) {
    try {
      const order = await Order.create({
        tokenNumber: await nextTokenNumber(),
        orderType,
        businessDate: await getActiveBusinessDate(),
        ...(table && { table: table._id, tableName: table.name, tableNumber: table.number }),
        lastItemAddedAt: items[0]?.addedAt || new Date(),
        items,
        ...(note && { notes: [{ role: 'customer', authorName: 'Customer', message: note }] }),
        ...calculateBill(items),
        customerReference: crypto.randomBytes(24).toString('hex'),
        ...(sessionToken && { sessionTokenHashes: [hashSessionToken(sessionToken)] }),
        ...(orderType === 'proxy' && { submittedBy: 'admin' }),
        requestKeys: idempotencyKey ? [idempotencyKey] : []
      });
      emitToAdmins('orders:new', order);
      emitOwnerNewItems(order, order.items, false);
      for (const ownerId of new Set(order.items.map((item) => String(item.owner)))) {
        emitToOwner(ownerId, 'owner:orders:update');
      }
      if (note) emitOrderNote(order, order.notes[order.notes.length - 1]);
      return { order, created: true, ...(sessionToken && { sessionToken }) };
    } catch (error) {
      if (error?.code !== DUPLICATE_KEY_CODE) throw error;
      // The same request arrived twice at once and the other one was saved first.
      if (error.keyPattern?.requestKeys) return findRepeatedRequest(idempotencyKey);
    }
  }
  throw new HttpError(503, 'Could not allocate a unique token. Please try again.');
}

/** Adds to the customer's open order, or starts a new order and session. */
export async function placeOrder({ qrIdentifier, items: cartItems, idempotencyKey, note: rawNote }, sessionToken) {
  if (!Array.isArray(cartItems) || cartItems.length === 0) throw new HttpError(400, 'Cart is empty');
  const note = normalizeNote(rawNote);
  if (idempotencyKey) {
    if (typeof idempotencyKey !== 'string' || !REQUEST_KEY_PATTERN.test(idempotencyKey)) {
      throw new HttpError(400, 'Invalid request key');
    }
    const repeated = await findRepeatedRequest(idempotencyKey, sessionToken);
    if (repeated) return repeated;
  }

  // Table is optional - if provided, validate it
  let table = null;
  if (qrIdentifier) {
    table = await Table.findOne({ qrIdentifier: String(qrIdentifier), active: true });
    if (!table) throw new HttpError(404, 'Invalid or inactive table QR');
  }

  const productsById = await loadCartProducts(cartItems);
  const items = createItemBatch(cartItems, productsById, idempotencyKey);

  const runningOrder = await addToRunningOrder(sessionToken, { table, items, idempotencyKey, note });
  if (runningOrder) return { order: runningOrder, created: false };
  return createOrder({ table, items, idempotencyKey, note });
}

export async function addItemsToOrder(orderId, cartItems) {
  if (!Array.isArray(cartItems) || cartItems.length === 0) throw new HttpError(400, 'Cart is empty');
  const productsById = await loadCartProducts(cartItems);
  const items = createItemBatch(cartItems, productsById);
  const order = await updateOrder(orderId, (current) => {
    if (current.orderStatus !== 'open' || current.status === 'cancelled') {
      throw new HttpError(409, 'Items can only be added to an open order.');
    }
    const mergedItems = mergeItems([...current.items.map((item) => item.toObject()), ...items]);
    current.set({
      items: mergedItems,
      lastItemAddedAt: items[0]?.addedAt || new Date(),
      ...calculateBill(mergedItems, current.paidAmount),
      status: getAggregateOrderStatus(mergedItems)
    });
  });
  emitOrderChanges(order);
  emitOwnerNewItems(order, items, true);
  return order;
}

export async function appendOrderNote(orderId, message, author) {
  const note = normalizeNote(message);
  if (!note) throw new HttpError(400, 'A note is required.');
  const order = await updateOrder(orderId, async (current) => {
    if (current.orderStatus !== 'open' || current.status === 'cancelled') {
      throw new HttpError(409, 'Notes can only be added to an open order.');
    }
    if (author.role === 'owner'
      && !current.items.some((item) => String(item.owner) === String(author.id))) {
      throw new HttpError(404, 'Order not found.');
    }
    const authorRecord = author.role === 'admin'
      ? await Admin.findById(author.id).select('name')
      : author.role === 'owner'
        ? await Owner.findById(author.id).select('name')
        : null;
    if (author.role !== 'customer' && !authorRecord) throw new HttpError(404, 'User not found.');
    current.notes.push({
      role: author.role,
      authorName: authorRecord?.name || 'Customer',
      message: note
    });
  });
  emitOrderChanges(order);
  emitOrderNote(order, order.notes[order.notes.length - 1]);
  return order;
}

export async function createProxyOrder({ items: cartItems, tableId } = {}) {
  if (!Array.isArray(cartItems) || cartItems.length === 0) throw new HttpError(400, 'Cart is empty');

  let table = null;
  if (tableId) {
    if (!mongoose.isValidObjectId(tableId)) throw new HttpError(400, 'Invalid table');
    table = await Table.findOne({ _id: tableId, active: true });
    if (!table) throw new HttpError(404, 'Invalid or inactive table');
  }

  const productsById = await loadCartProducts(cartItems);
  const items = createItemBatch(cartItems, productsById);
  const { order } = await createOrder({ table, items, orderType: 'proxy' });
  return order;
}

export async function getCurrentOrder(sessionToken) {
  const order = await findOpenOrderByToken(sessionToken);
  if (!order) throw new HttpError(401, 'This order session has ended.');
  return order;
}

export async function getOrderByReference(customerReference) {
  const order = await Order.findOne({ customerReference });
  if (!order) throw new HttpError(404, 'Order not found');
  return order;
}

export async function getOrderById(id, fields = '') {
  const order = await Order.findById(id).select(fields);
  if (!order) throw new HttpError(404, 'Order not found');
  return order;
}

/** Applies a change to the latest order, retrying if someone else saved it first. */
export async function updateOrder(id, applyChange, fields) {
  for (let attempt = 0; attempt < MAX_UPDATE_ATTEMPTS; attempt += 1) {
    const order = await getOrderById(id, fields);
    await applyChange(order);
    try {
      return await order.save();
    } catch (error) {
      if (!(error instanceof mongoose.Error.VersionError)) throw error;
    }
  }
  throw new HttpError(409, 'This order is being updated by someone else. Please try again.');
}

export async function listOrders({ status, table, search, owner, view, orderType, paymentStatus, period }) {
  const filter = {};
  if (orderType) {
    if (!['customer', 'proxy'].includes(orderType)) throw new HttpError(400, 'Invalid order type.');
    filter.orderType = orderType;
  }
  if (view) {
    if (!Object.hasOwn(VIEW_FILTERS, view)) throw new HttpError(400, 'Invalid order view.');
    filter.$and = [VIEW_FILTERS[view]];
  }
  if (period) {
    if (!['today', 'lifetime'].includes(period)) throw new HttpError(400, 'Invalid order period.');
    if (period === 'today') {
      const { activeDate } = await getActiveBusinessDay();
      filter.$and ||= [];
      filter.$and.push(businessDateFilter(activeDate));
    }
  }
  if (status) filter.status = status;
  if (paymentStatus) {
    if (paymentStatus === 'due') filter.paymentStatus = { $in: ['unpaid', 'partially_paid'] };
    else if (['unpaid', 'partially_paid', 'paid'].includes(paymentStatus)) filter.paymentStatus = paymentStatus;
    else throw new HttpError(400, 'Invalid payment status filter.');
  }
  if (table) filter.tableNumber = table;
  if (search) filter.tokenNumber = { $regex: escapeRegex(String(search).trim().replace(/^#/, '')), $options: 'i' };
  if (owner) {
    if (!mongoose.isValidObjectId(owner)) throw new HttpError(400, 'Invalid owner filter.');
    filter.$or = [{ 'items.owner': owner }, { 'ownerBreakdown.owner': owner }];
    if (!status) filter.status = { $ne: 'cancelled' };
  }
  return Order.find(filter)
    .sort({ createdAt: -1 })
    .limit(ORDER_LIST_LIMIT)
    .populate('paymentConfirmedBy', 'name');
}

export function listProxyOrders(query) {
  return listOrders({ ...query, orderType: 'proxy' });
}

export async function updateOwnerItemStatus(orderId, productId, ownerId, status) {
  if (!mongoose.isValidObjectId(orderId) || !mongoose.isValidObjectId(productId)) {
    throw new HttpError(400, 'Invalid order or product id');
  }
  const ownerStatuses = ['delivered'];
  if (!ownerStatuses.includes(status) || !ORDER_ITEM_STATUSES.includes(status)) {
    throw new HttpError(400, 'Invalid item status');
  }
  const order = await updateOrder(orderId, (current) => {
    if (current.status === 'cancelled') throw new HttpError(409, 'Cancelled orders cannot be updated.');
    const items = current.items.filter((entry) => String(entry.product) === String(productId)
      && String(entry.owner) === String(ownerId));
    if (!items.length) throw new HttpError(404, 'Order item not found.');
    const pendingItems = items.filter((item) => item.status !== 'delivered' && item.status !== 'cancelled');
    if (!pendingItems.length) {
      throw new HttpError(409, 'This food item is already served or cancelled.');
    }
    for (const item of pendingItems) item.status = status;
    current.status = getAggregateOrderStatus(current.items);
  });
  emitOrderChanges(order);
  return order;
}

export async function cancelOrderItem(orderId, productId, ownerId) {
  if (!mongoose.isValidObjectId(orderId) || !mongoose.isValidObjectId(productId)) {
    throw new HttpError(400, 'Invalid order or product id');
  }
  const order = await updateOrder(orderId, (current) => {
    if (current.status === 'cancelled' || current.orderStatus === 'closed') {
      throw new HttpError(409, 'This order is closed and cannot be changed.');
    }
    if (current.paidAmount > 0 || current.paymentStatus !== 'unpaid') {
      throw new HttpError(409, 'A food item cannot be cancelled after payment has started.');
    }
    const items = current.items.filter((item) => String(item.product) === String(productId)
      && (!ownerId || String(item.owner) === String(ownerId)));
    if (!items.length) throw new HttpError(404, 'Order item not found.');
    const cancellableItems = items.filter((item) => !['delivered', 'cancelled'].includes(item.status));
    if (!cancellableItems.length) throw new HttpError(409, 'This food item is already served or cancelled.');

    for (const item of cancellableItems) item.status = 'cancelled';
    current.set(calculateBill(current.items, current.paidAmount));
    current.status = getAggregateOrderStatus(current.items);
    if (current.status === 'cancelled') {
      current.cancellationReason = 'All order items cancelled';
      closeOrder(current);
    }
  });
  emitOrderChanges(order);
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
