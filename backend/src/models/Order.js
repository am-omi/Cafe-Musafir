import mongoose from 'mongoose';
import { BILL_STATUSES, ORDER_ITEM_STATUSES, ORDER_STATUSES, PAYMENT_METHODS, PAYMENT_STATUSES } from '../constants/orders.js';

const { Schema } = mongoose;

const orderNoteSchema = new Schema({
  role: { type: String, enum: ['customer', 'admin', 'owner'], required: true },
  authorName: { type: String, required: true },
  message: { type: String, required: true, maxlength: 500 },
  createdAt: { type: Date, default: Date.now }
}, { _id: false });

// Names and prices are copied so later menu changes never alter past orders.
const orderItemSchema = new Schema({
  product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
  name: { type: String, required: true },
  price: { type: Number, required: true, min: 0 },
  quantity: { type: Number, required: true, min: 1 },
  owner: { type: Schema.Types.ObjectId, ref: 'Owner', required: true },
  ownerName: { type: String, required: true },
  batchId: { type: String },
  addedAt: { type: Date },
  status: { type: String, enum: ORDER_ITEM_STATUSES, default: 'pending' },
  subtotal: { type: Number, required: true, min: 0 }
}, { _id: false });

const ownerBreakdownSchema = new Schema({
  owner: { type: Schema.Types.ObjectId, ref: 'Owner', required: true },
  ownerName: { type: String, required: true },
  sales: { type: Number, required: true, min: 0 },
  paidAmount: { type: Number, default: 0, min: 0 },
  unpaidAmount: { type: Number, default: 0, min: 0 }
}, { _id: false });

// These grant access to a customer's bill, so they must never leave the server.
function hidePrivateFields(_doc, json) {
  delete json.sessionTokenHashes;
  delete json.requestKeys;
  return json;
}

const orderSchema = new Schema({
  tokenNumber: { type: String, required: true, unique: true, index: true },
  orderType: { type: String, enum: ['customer', 'proxy'], default: 'customer', index: true },
  businessDate: { type: String, index: true },
  table: { type: Schema.Types.ObjectId, ref: 'Table', index: true },
  tableName: { type: String },
  tableNumber: { type: String },
  lastItemAddedAt: Date,
  items: { type: [orderItemSchema], required: true, validate: (items) => items.length > 0 },
  notes: { type: [orderNoteSchema], default: [] },
  ownerBreakdown: { type: [ownerBreakdownSchema], default: [] },
  totalAmount: { type: Number, required: true, min: 0 },
  paidAmount: { type: Number, default: 0, min: 0 },
  remainingAmount: { type: Number, required: true, min: 0 },
  paymentStatus: { type: String, enum: PAYMENT_STATUSES, default: 'unpaid' },
  paymentMethod: { type: String, enum: PAYMENT_METHODS, default: 'cash' },
  paymentTimestamp: Date,
  paymentConfirmedBy: { type: Schema.Types.ObjectId, ref: 'Admin' },
  orderStatus: { type: String, enum: BILL_STATUSES, default: 'open' },
  closedAt: Date,
  status: { type: String, enum: ORDER_STATUSES, default: 'pending', index: true },
  cancellationReason: { type: String, default: '' },
  customerReference: { type: String, required: true, unique: true, index: true },
  sessionTokenHashes: { type: [String], default: [], select: false, index: true },
  requestKeys: { type: [String], default: [], select: false },
  submittedBy: { type: String, default: 'customer' }
}, { timestamps: true, optimisticConcurrency: true, toJSON: { transform: hidePrivateFields } });

// Stops a repeated request from creating a second order, even at the same moment.
orderSchema.index({ requestKeys: 1 }, { unique: true, partialFilterExpression: { requestKeys: { $type: 'string' } } });

export const Order = mongoose.model('Order', orderSchema);
