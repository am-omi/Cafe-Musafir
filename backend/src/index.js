import 'dotenv/config';
import http from 'node:http';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import QRCode from 'qrcode';
import sharp from 'sharp';
import { Server } from 'socket.io';
import {
  Admin, OwnerAccount, Owner, Table, Product, Order, Payment, Notification,
  ReviewSettings, CustomerReview, Counter
} from './models.js';
import { parseReviewInput } from './reviewInput.js';
import { projectOwnerOrder } from './ownerDashboard.js';

const app = express();
app.set('trust proxy', 1);
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: process.env.CLIENT_URL || 'http://localhost:5173', credentials: true }
});

app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173', credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use('/api', rateLimit({ windowMs: 60_000, limit: 150, standardHeaders: 'draft-8', legacyHeaders: false }));
const reviewSubmissionLimit = rateLimit({
  windowMs: 60 * 60_000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many reviews submitted. Please try again later.' }
});

const JWT_SECRET = process.env.JWT_SECRET || 'development-only-secret-change-me';
const isProduction = process.env.NODE_ENV === 'production';

const auth = (req, res, next) => {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ error: 'Authentication required' });
  try {
    req.admin = jwt.verify(token, JWT_SECRET);
    if (req.admin.role !== 'super_admin') return res.status(403).json({ error: 'Administrator access required' });
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired session' });
  }
};

const ownerAuth = (req, res, next) => {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ error: 'Authentication required' });
  try {
    const identity = jwt.verify(token, JWT_SECRET);
    if (identity.role !== 'owner' || !identity.ownerId) {
      return res.status(403).json({ error: 'Owner access required' });
    }
    req.ownerId = identity.ownerId;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired session' });
  }
};

io.use((socket, next) => {
  const token = socket.handshake.auth?.token;
  if (!token) return next();
  try {
    socket.data.identity = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    next(new Error('Invalid or expired session'));
  }
});

const publicUrl = (path) => {
  const base = process.env.PUBLIC_CLIENT_URL || process.env.CLIENT_URL || 'http://localhost:5173';
  return `${base.replace(/\/$/, '')}${path}`;
};

const nextTokenNumber = async () => {
  const counter = await Counter.findOneAndUpdate(
    { name: 'order-token' },
    { $inc: { sequence: 1 } },
    { upsert: true, new: true }
  );
  return `CM-${String(counter.sequence).padStart(5, '0')}`;
};

const escapeXml = (value) => String(value)
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;');

const qrPng = async (text) => {
  const svg = await QRCode.toString(text, { type: 'svg', width: 600, margin: 2, errorCorrectionLevel: 'M' });
  return sharp(Buffer.from(svg)).png().toBuffer();
};

app.get('/api/health', (_req, res) => res.json({ ok: true, service: 'Cafe Musafir API' }));

app.post('/api/auth/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const admin = await Admin.findOne({ email: normalizedEmail });
    if (admin && await bcrypt.compare(password, admin.passwordHash)) {
      const token = jwt.sign({ sub: admin._id, role: 'super_admin' }, JWT_SECRET, { expiresIn: '12h' });
      return res.json({
        token,
        admin: { id: admin._id, name: admin.name, email: admin.email, role: 'super_admin' }
      });
    }

    const ownerAccount = await OwnerAccount.findOne({ email: normalizedEmail });
    if (!ownerAccount || !(await bcrypt.compare(password, ownerAccount.passwordHash))) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    const owner = await Owner.findById(ownerAccount.owner).select('name code active');
    if (!ownerAccount.active || !owner?.active) return res.status(401).json({ error: 'Invalid email or password' });

    const identity = { sub: ownerAccount._id, role: 'owner', ownerId: owner._id };
    const token = jwt.sign(identity, JWT_SECRET, { expiresIn: '12h' });
    res.json({
      token,
      admin: {
        id: ownerAccount._id,
        name: owner.name,
        email: ownerAccount.email,
        role: 'owner',
        ownerId: owner._id,
        ownerCode: owner.code
      }
    });
  } catch (error) { next(error); }
});

app.get('/api/owners', auth, async (_req, res, next) => {
  try { res.json(await Owner.find().sort({ code: 1 })); } catch (error) { next(error); }
});

app.get('/api/tables', auth, async (_req, res, next) => {
  try { res.json(await Table.find().sort({ number: 1 })); } catch (error) { next(error); }
});

app.post('/api/tables', auth, async (req, res, next) => {
  try {
    const { name, number } = req.body;
    if (!name?.trim() || !number?.trim()) return res.status(400).json({ error: 'Name and table number are required' });
    const cleanNumber = String(number).trim();
    const table = await Table.create({
      name: name.trim(),
      number: cleanNumber,
      qrIdentifier: `table-${crypto.randomBytes(12).toString('hex')}`
    });
    res.status(201).json(table);
  } catch (error) { next(error); }
});

app.patch('/api/tables/:id', auth, async (req, res, next) => {
  try {
    const table = await Table.findByIdAndUpdate(
      req.params.id,
      { $set: { name: req.body.name, number: req.body.number, active: req.body.active } },
      { new: true, runValidators: true }
    );
    if (!table) return res.status(404).json({ error: 'Table not found' });
    res.json(table);
  } catch (error) { next(error); }
});

app.delete('/api/tables/:id', auth, async (req, res, next) => {
  try {
    const used = await Order.exists({ table: req.params.id });
    if (used) return res.status(409).json({ error: 'Table has order history and cannot be deleted. Deactivate it instead.' });
    const table = await Table.findByIdAndDelete(req.params.id);
    if (!table) return res.status(404).json({ error: 'Table not found' });
    res.status(204).end();
  } catch (error) { next(error); }
});

app.post('/api/tables/:id/regenerate', auth, async (req, res, next) => {
  try {
    const table = await Table.findById(req.params.id);
    if (!table) return res.status(404).json({ error: 'Table not found' });
    table.qrIdentifier = `table-${crypto.randomBytes(12).toString('hex')}`;
    await table.save();
    res.json(table);
  } catch (error) { next(error); }
});

app.get('/api/tables/:id/qr', auth, async (req, res, next) => {
  try {
    const table = await Table.findById(req.params.id);
    if (!table) return res.status(404).json({ error: 'Table not found' });
    const png = await qrPng(publicUrl(`/order/${encodeURIComponent(table.qrIdentifier)}`));
    res.set('Content-Type', 'image/png');
    res.set('Content-Disposition', `attachment; filename="table-${table.number}-qr.png"`);
    res.send(png);
  } catch (error) { next(error); }
});

app.get('/api/review', auth, async (_req, res, next) => {
  try { res.json(await ReviewSettings.findOne() || { url: '' }); } catch (error) { next(error); }
});

app.put('/api/review', auth, async (req, res, next) => {
  try {
    const url = String(req.body.url || '').trim();
    if (!/^https?:\/\//i.test(url)) return res.status(400).json({ error: 'Enter a valid http or https URL' });
    const review = await ReviewSettings.findOneAndUpdate(
      { qrIdentifier: 'cafe-musafir-review' },
      { url },
      { upsert: true, new: true }
    );
    res.json(review);
  } catch (error) { next(error); }
});

app.get('/api/review/qr', auth, async (_req, res, next) => {
  try {
    const review = await ReviewSettings.findOne();
    if (!review?.url) return res.status(404).json({ error: 'Review URL has not been configured' });
    const png = await qrPng(review.url);
    res.set('Content-Type', 'image/png');
    res.set('Content-Disposition', 'attachment; filename="cafe-musafir-review-qr.png"');
    res.send(png);
  } catch (error) { next(error); }
});

app.get('/api/review/feedback-qr', auth, async (_req, res, next) => {
  try {
    const png = await qrPng(publicUrl('/review'));
    res.set('Content-Type', 'image/png');
    res.set('Content-Disposition', 'attachment; filename="cafe-musafir-feedback-qr.png"');
    res.send(png);
  } catch (error) { next(error); }
});

app.get('/api/reviews', async (_req, res, next) => {
  try {
    const [reviews, settings] = await Promise.all([
      CustomerReview.find({ status: 'approved' })
        .select('displayName rating comment createdAt')
        .sort({ createdAt: -1 })
        .limit(100)
        .lean(),
      ReviewSettings.findOne().select('url').lean()
    ]);
    res.json({ reviews, externalUrl: settings?.url || '' });
  } catch (error) { next(error); }
});

app.post('/api/reviews', reviewSubmissionLimit, async (req, res, next) => {
  try {
    await CustomerReview.create({
      ...parseReviewInput(req.body),
      status: 'pending'
    });
    res.status(201).json({ message: 'Thank you. Your review will appear after approval.' });
  } catch (error) { next(error); }
});

app.get('/api/admin/reviews', auth, async (req, res, next) => {
  try {
    const status = req.query.status || 'pending';
    if (!['pending', 'approved', 'rejected', 'all'].includes(status)) {
      return res.status(400).json({ error: 'Invalid review status filter.' });
    }
    const filter = status === 'all' ? {} : { status };
    const reviews = await CustomerReview.find(filter).sort({ createdAt: -1 }).limit(200).lean();
    res.json(reviews);
  } catch (error) { next(error); }
});

app.patch('/api/admin/reviews/:id/status', auth, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid review ID.' });
    const status = req.body?.status;
    if (!['pending', 'approved', 'rejected'].includes(status)) {
      return res.status(400).json({ error: 'Review status must be pending, approved, or rejected.' });
    }
    const review = await CustomerReview.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true, runValidators: true }
    );
    if (!review) return res.status(404).json({ error: 'Review not found.' });
    res.json(review);
  } catch (error) { next(error); }
});

app.get('/api/products', async (req, res, next) => {
  try {
    const filter = req.user ? {} : { active: true };
    res.json(await Product.find(filter).populate('owner', 'name code').sort({ category: 1, name: 1 }));
  } catch (error) { next(error); }
});

app.get('/api/admin/products', auth, async (_req, res, next) => {
  try { res.json(await Product.find().populate('owner', 'name code').sort({ category: 1, name: 1 })); } catch (error) { next(error); }
});

app.post('/api/products', auth, async (req, res, next) => {
  try {
    const owner = await Owner.findById(req.body.owner);
    if (!owner) return res.status(400).json({ error: 'A valid owner is required' });
    if (!req.body.name?.trim() || !req.body.category?.trim() || Number(req.body.price) < 0) {
      return res.status(400).json({ error: 'Name, category and valid price are required' });
    }
    res.status(201).json(await Product.create({
      name: req.body.name.trim(),
      description: req.body.description || '',
      price: Number(req.body.price),
      category: req.body.category.trim(),
      owner: owner._id,
      imageUrl: req.body.imageUrl || '',
      active: req.body.active !== false
    }));
  } catch (error) { next(error); }
});

app.patch('/api/products/:id', auth, async (req, res, next) => {
  try {
    const updates = {};
    for (const key of ['name', 'description', 'price', 'category', 'owner', 'imageUrl', 'active']) {
      if (req.body[key] !== undefined) updates[key] = req.body[key];
    }
    if (updates.owner) {
      if (!(await Owner.exists({ _id: updates.owner }))) return res.status(400).json({ error: 'Invalid owner' });
    }
    const product = await Product.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true }).populate('owner', 'name code');
    if (!product) return res.status(404).json({ error: 'Product not found' });
    res.json(product);
  } catch (error) { next(error); }
});

app.delete('/api/products/:id', auth, async (req, res, next) => {
  try {
    const used = await Order.exists({ 'items.product': req.params.id });
    if (used) {
      await Product.findByIdAndUpdate(req.params.id, { active: false });
      return res.json({ deactivated: true });
    }
    await Product.findByIdAndDelete(req.params.id);
    res.status(204).end();
  } catch (error) { next(error); }
});

app.get('/api/menu/:qrIdentifier', async (req, res, next) => {
  try {
    const table = await Table.findOne({ qrIdentifier: req.params.qrIdentifier, active: true });
    if (!table) return res.status(404).json({ error: 'This table QR is inactive or invalid' });
    const products = await Product.find({ active: true }).populate('owner', 'name code').sort({ category: 1, name: 1 });
    res.json({ table: { id: table._id, name: table.name, number: table.number }, products });
  } catch (error) { next(error); }
});

app.post('/api/orders', async (req, res, next) => {
  try {
    const { qrIdentifier, items, idempotencyKey } = req.body;
    if (!Array.isArray(items) || items.length === 0) return res.status(400).json({ error: 'Cart is empty' });
    if (idempotencyKey) {
      const existing = await Order.findOne({ customerReference: idempotencyKey });
      if (existing) return res.json(existing);
    }

    const table = await Table.findOne({ qrIdentifier, active: true });
    if (!table) return res.status(404).json({ error: 'Invalid or inactive table QR' });

    const productIds = [...new Set(items.map(item => String(item.product)))];
    const products = await Product.find({ _id: { $in: productIds }, active: true }).populate('owner', 'name code');
    if (products.length !== productIds.length) return res.status(400).json({ error: 'One or more products are unavailable' });

    const productMap = new Map(products.map(product => [String(product._id), product]));
    const snapshots = [];
    const breakdownMap = new Map();
    let totalAmount = 0;

    for (const requestItem of items) {
      const quantity = Number(requestItem.quantity);
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
        return res.status(400).json({ error: 'Invalid quantity' });
      }
      const product = productMap.get(String(requestItem.product));
      if (!product) return res.status(400).json({ error: 'Invalid product in cart' });
      const subtotal = product.price * quantity;
      totalAmount += subtotal;
      snapshots.push({
        product: product._id,
        name: product.name,
        price: product.price,
        quantity,
        owner: product.owner._id,
        ownerName: product.owner.name,
        subtotal
      });
      const key = String(product.owner._id);
      const existing = breakdownMap.get(key);
      breakdownMap.set(key, {
        owner: product.owner._id,
        ownerName: product.owner.name,
        sales: (existing?.sales || 0) + subtotal,
        paidAmount: 0,
        unpaidAmount: (existing?.unpaidAmount || 0) + subtotal
      });
    }

    const customerReference = idempotencyKey || crypto.randomBytes(24).toString('hex');
    let order;
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        order = await Order.create({
          tokenNumber: await nextTokenNumber(),
          table: table._id,
          tableNumber: table.number,
          items: snapshots,
          ownerBreakdown: [...breakdownMap.values()],
          totalAmount,
          remainingAmount: totalAmount,
          paymentStatus: 'unpaid',
          customerReference
        });
        break;
      } catch (error) {
        if (error?.code !== 11000) throw error;
      }
    }
    if (!order) return res.status(503).json({ error: 'Could not allocate a unique token. Please try again.' });

    io.to('admins').emit('orders:new', order);
    res.status(201).json(order);
  } catch (error) { next(error); }
});

app.get('/api/orders/:customerReference', async (req, res, next) => {
  try {
    const order = await Order.findOne({ customerReference: req.params.customerReference });
    if (!order) return res.status(404).json({ error: 'Order not found' });
    res.json(order);
  } catch (error) { next(error); }
});

app.get('/api/orders/:customerReference/token.png', async (req, res, next) => {
  try {
    const order = await Order.findOne({ customerReference: req.params.customerReference });
    if (!order) return res.status(404).json({ error: 'Order not found' });
    const width = 720, height = 940;
    const rows = order.items.map((item, index) =>
      `<text x="70" y="${390 + index * 48}" fill="#3b2a20" font-size="24" font-family="Arial">${escapeXml(item.name)} — Qty ${item.quantity} — ৳${item.subtotal}</text>`
    ).join('');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
      <rect width="100%" height="100%" rx="28" fill="#fffaf3"/>
      <rect x="30" y="30" width="660" height="880" rx="20" fill="#fff" stroke="#d8b98b" stroke-width="3"/>
      <text x="360" y="105" text-anchor="middle" fill="#173f35" font-size="42" font-weight="700" font-family="Georgia">CAFÉ MUSAFIR</text>
      <text x="360" y="155" text-anchor="middle" fill="#9a7042" font-size="24" font-family="Arial">ORDER TOKEN</text>
      <line x1="70" y1="190" x2="650" y2="190" stroke="#e6d5bc" stroke-width="2"/>
      <text x="70" y="238" fill="#3b2a20" font-size="26" font-weight="700" font-family="Arial">TOKEN NO: ${escapeXml(order.tokenNumber)}</text>
      <text x="70" y="286" fill="#3b2a20" font-size="26" font-family="Arial">TABLE NO: ${escapeXml(order.tableNumber)}</text>
      <text x="70" y="350" fill="#173f35" font-size="24" font-weight="700" font-family="Arial">PRODUCTS:</text>
      ${rows}
      <line x1="70" y1="790" x2="650" y2="790" stroke="#e6d5bc" stroke-width="2"/>
      <text x="70" y="842" fill="#173f35" font-size="30" font-weight="700" font-family="Arial">TOTAL: ৳${order.totalAmount}</text>
      <text x="650" y="842" text-anchor="end" fill="#7a4d24" font-size="22" font-family="Arial">PAYMENT: ${order.paymentStatus.replace('_', ' ').toUpperCase()}</text>
      <text x="360" y="890" text-anchor="middle" fill="#9a7042" font-size="20" font-family="Arial">Thank You for Visiting Café Musafir.</text>
    </svg>`;
    const png = await sharp(Buffer.from(svg)).png().toBuffer();
    res.set('Content-Type', 'image/png');
    res.set('Content-Disposition', `attachment; filename="${order.tokenNumber}.png"`);
    res.send(png);
  } catch (error) { next(error); }
});

app.get('/api/admin/orders', auth, async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    if (req.query.table) filter.tableNumber = req.query.table;
    if (req.query.search) filter.tokenNumber = { $regex: req.query.search, $options: 'i' };
    if (req.query.owner && !mongoose.isValidObjectId(req.query.owner)) {
      return res.status(400).json({ error: 'Invalid owner filter.' });
    }
    if (req.query.owner) {
      filter.$or = [
        { 'items.owner': req.query.owner },
        { 'ownerBreakdown.owner': req.query.owner }
      ];
      if (!req.query.status) filter.status = { $ne: 'cancelled' };
    }
    res.json(await Order.find(filter).sort({ createdAt: -1 }).limit(500));
  } catch (error) { next(error); }
});

app.patch('/api/admin/orders/:id/status', auth, async (req, res, next) => {
  try {
    const allowed = ['pending', 'preparing', 'ready', 'delivered', 'cancelled'];
    if (!allowed.includes(req.body.status)) return res.status(400).json({ error: 'Invalid order status' });
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ error: 'Order not found' });
    order.status = req.body.status;
    if (req.body.status === 'cancelled') order.cancellationReason = req.body.reason || 'Cancelled by admin';
    await order.save();
    io.to('admins').emit('orders:update', order);
    io.to(order.customerReference).emit('order:update', order);
    res.json(order);
  } catch (error) { next(error); }
});

app.post('/api/admin/orders/:id/payment', auth, async (req, res, next) => {
  try {
    const amount = Number(req.body.amount);
    if (!Number.isFinite(amount) || amount <= 0) return res.status(400).json({ error: 'Valid payment amount is required' });
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ error: 'Order not found' });
    const recordedAmount = Math.min(amount, Math.max(0, order.totalAmount - order.paidAmount));
    const newPaid = order.paidAmount + recordedAmount;
    const remaining = Math.max(0, order.totalAmount - newPaid);
    const paymentStatus = remaining === 0 ? 'paid' : newPaid > 0 ? 'partially_paid' : 'unpaid';
    order.paidAmount = newPaid;
    order.remainingAmount = remaining;
    order.paymentStatus = paymentStatus;
    order.paymentMethod = req.body.method || 'cash';
    order.paymentTimestamp = new Date();
    const paidByOwner = new Map(order.ownerBreakdown.map(item => [String(item.owner), 0]));
    for (const item of order.ownerBreakdown) {
      if (newPaid === order.totalAmount) paidByOwner.set(String(item.owner), item.sales);
      else paidByOwner.set(String(item.owner), Math.round(item.sales * (newPaid / order.totalAmount) * 100) / 100);
    }
    order.ownerBreakdown = order.ownerBreakdown.map(item => ({
      ...item.toObject(),
      paidAmount: paidByOwner.get(String(item.owner)),
      unpaidAmount: Math.max(0, item.sales - paidByOwner.get(String(item.owner)))
    }));
    await order.save();
    await Payment.create({ order: order._id, amount: recordedAmount, method: order.paymentMethod });
    io.to('admins').emit('orders:update', order);
    res.json(order);
  } catch (error) { next(error); }
});

app.post('/api/admin/orders/:id/notify', auth, async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ error: 'Order not found' });
    const allowed = ['preparing', 'ready', 'delivered', 'issue', 'custom', 'call_request'];
    const type = allowed.includes(req.body.type) ? req.body.type : 'custom';
    const message = String(req.body.message || '').trim();
    if (!message) return res.status(400).json({ error: 'Notification message is required' });
    const notification = await Notification.create({ order: order._id, type, message });
    io.to(order.customerReference).emit('customer:notification', notification);
    res.status(201).json(notification);
  } catch (error) { next(error); }
});

app.get('/api/admin/dashboard', auth, async (_req, res, next) => {
  try {
    const [orders, ownerSales] = await Promise.all([
      Order.find().sort({ createdAt: -1 }).limit(8),
      Order.aggregate([
        { $unwind: '$ownerBreakdown' },
        { $match: { status: { $ne: 'cancelled' } } },
        { $group: {
          _id: '$ownerBreakdown.owner',
          name: { $first: '$ownerBreakdown.ownerName' },
          sales: { $sum: '$ownerBreakdown.sales' },
          paid: { $sum: '$ownerBreakdown.paidAmount' },
          unpaid: { $sum: '$ownerBreakdown.unpaidAmount' }
        } },
        { $sort: { name: 1 } }
      ])
    ]);
    const active = await Order.find({ status: { $ne: 'cancelled' } });
    const stats = {
      totalOrders: active.length,
      pending: active.filter(o => o.status === 'pending').length,
      preparing: active.filter(o => o.status === 'preparing').length,
      ready: active.filter(o => o.status === 'ready').length,
      delivered: active.filter(o => o.status === 'delivered').length,
      cancelled: await Order.countDocuments({ status: 'cancelled' }),
      totalSales: active.reduce((sum, o) => sum + o.totalAmount, 0),
      paidAmount: active.reduce((sum, o) => sum + o.paidAmount, 0),
      unpaidAmount: active.reduce((sum, o) => sum + o.remainingAmount, 0)
    };
    res.json({ stats, ownerSales, recentOrders: orders });
  } catch (error) { next(error); }
});

app.get('/api/owner/dashboard', ownerAuth, async (req, res, next) => {
  try {
    const owner = await Owner.findById(req.ownerId).select('name code active').lean();
    if (!owner || !owner.active) return res.status(404).json({ error: 'Owner account is not active.' });

    const [salesRows, statusRows, recentOrders] = await Promise.all([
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
        { $match: { 'items.owner': owner._id } },
        { $group: { _id: '$status', count: { $sum: 1 } } }
      ]),
      Order.find({ 'items.owner': owner._id }).sort({ createdAt: -1 }).limit(100).lean()
    ]);

    const orderCounts = Object.fromEntries(statusRows.map(({ _id, count }) => [_id, count]));
    const orders = recentOrders.map((order) => projectOwnerOrder(order, owner._id));

    res.json({
      owner: { name: owner.name, code: owner.code },
      earnings: salesRows[0] || { sales: 0, paid: 0, unpaid: 0 },
      orderCounts,
      orders
    });
  } catch (error) { next(error); }
});

app.get('/api/owner/reports', ownerAuth, async (req, res, next) => {
  try {
    const owner = await Owner.findById(req.ownerId).select('name code active').lean();
    if (!owner || !owner.active) return res.status(404).json({ error: 'Owner account is not active.' });

    const to = new Date();
    const from = new Date(to.getTime() - 30 * 24 * 60 * 60 * 1000);
    const sourceOrders = await Order.find({
      status: { $ne: 'cancelled' },
      'items.owner': owner._id,
      createdAt: { $gte: from, $lte: to }
    }).sort({ createdAt: -1 }).lean();
    const orders = sourceOrders.map((order) => projectOwnerOrder(order, owner._id));
    const dailyMap = new Map();
    for (const order of orders) {
      const date = new Date(order.createdAt).toISOString().slice(0, 10);
      const row = dailyMap.get(date) || { date, orders: 0, sales: 0, paid: 0, unpaid: 0 };
      row.orders += 1;
      row.sales += order.sales;
      row.paid += order.paid;
      row.unpaid += order.unpaid;
      dailyMap.set(date, row);
    }
    res.json({
      owner: { name: owner.name, code: owner.code },
      from: from.toISOString(),
      to: to.toISOString(),
      summary: orders.reduce((totals, order) => ({
        orders: totals.orders + 1,
        sales: totals.sales + order.sales,
        paid: totals.paid + order.paid,
        unpaid: totals.unpaid + order.unpaid
      }), { orders: 0, sales: 0, paid: 0, unpaid: 0 }),
      daily: [...dailyMap.values()].sort((a, b) => a.date.localeCompare(b.date)),
      orders
    });
  } catch (error) { next(error); }
});

app.get('/api/admin/reports', auth, async (req, res, next) => {
  try {
    const filter = { status: { $ne: 'cancelled' } };
    if (req.query.owner) filter['ownerBreakdown.owner'] = new mongoose.Types.ObjectId(req.query.owner);
    if (req.query.from || req.query.to) {
      filter.createdAt = {};
      if (req.query.from) filter.createdAt.$gte = new Date(req.query.from);
      if (req.query.to) filter.createdAt.$lte = new Date(`${req.query.to}T23:59:59.999Z`);
    }
    const orders = await Order.find(filter).sort({ createdAt: -1 });
    const productMap = new Map();
    for (const order of orders) {
      for (const item of order.items) {
        const key = String(item.product);
        const existing = productMap.get(key) || { name: item.name, quantity: 0, sales: 0 };
        existing.quantity += item.quantity;
        existing.sales += item.subtotal;
        productMap.set(key, existing);
      }
    }
    res.json({
      orders: orders.length,
      sales: orders.reduce((sum, o) => sum + o.totalAmount, 0),
      paid: orders.reduce((sum, o) => sum + o.paidAmount, 0),
      unpaid: orders.reduce((sum, o) => sum + o.remainingAmount, 0),
      products: [...productMap.values()].sort((a, b) => b.sales - a.sales),
      daily: Object.values(orders.reduce((map, order) => {
        const day = order.createdAt.toISOString().slice(0, 10);
        map[day] ||= { date: day, orders: 0, sales: 0 };
        map[day].orders++;
        map[day].sales += order.totalAmount;
        return map;
      }, {})).sort((a, b) => a.date.localeCompare(b.date))
    });
  } catch (error) { next(error); }
});

if (isProduction) {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const clientDist = path.resolve(__dirname, '../../frontend/dist');
  app.use(express.static(clientDist));
  app.get(/^(?!\/api).*/, (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
}

io.on('connection', socket => {
  if (socket.data.identity?.role === 'super_admin') socket.join('admins');
  socket.on('customer:join', reference => {
    if (typeof reference === 'string' && /^[a-zA-Z0-9_-]{16,64}$/.test(reference)) {
      socket.join(reference);
    }
  });
});

app.use((error, _req, res, _next) => {
  console.error(error);
  if (error?.code === 11000) return res.status(409).json({ error: 'Duplicate value. The record already exists.' });
  res.status(error.status || 500).json({ error: isProduction ? 'An unexpected error occurred' : error.message });
});

const port = process.env.PORT || 5000;
mongoose.connect(process.env.MONGODB_URI).then(() => {
  server.listen(port, () => console.log(`Cafe Musafir API listening on port ${port}`));
}).catch(error => {
  console.error('MongoDB connection failed:', error.message);
  process.exit(1);
});
