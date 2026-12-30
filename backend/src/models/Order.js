import mongoose from 'mongoose';
import { ORDER_STATUSES, PAYMENT_METHODS, PAYMENT_STATUSES } from '../constants/orders.js';

const { Schema } = mongoose;

// Names and prices are copied so later menu changes never alter past orders.
const orderItemSchema = new Schema({
  product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
  name: { type: String, required: true },
  price: { type: Number, required: true, min: 0 },
  quantity: { type: Number, required: true, min: 1 },
  owner: { type: Schema.Types.ObjectId, ref: 'Owner', required: true },
  ownerName: { type: String, required: true },
  subtotal: { type: Number, required: true, min: 0 }
}, { _id: false });

const ownerBreakdownSchema = new Schema({
  owner: { type: Schema.Types.ObjectId, ref: 'Owner', required: true },
  ownerName: { type: String, required: true },
  sales: { type: Number, required: true, min: 0 },
  paidAmount: { type: Number, default: 0, min: 0 },
  unpaidAmount: { type: Number, default: 0, min: 0 }
}, { _id: false });

const orderSchema = new Schema({
  tokenNumber: { type: String, required: true, unique: true, index: true },
  table: { type: Schema.Types.ObjectId, ref: 'Table', required: true, index: true },
  tableNumber: { type: String, required: true },
  items: { type: [orderItemSchema], required: true, validate: (items) => items.length > 0 },
  ownerBreakdown: { type: [ownerBreakdownSchema], default: [] },
  totalAmount: { type: Number, required: true, min: 0 },
  paidAmount: { type: Number, default: 0, min: 0 },
  remainingAmount: { type: Number, required: true, min: 0 },
  paymentStatus: { type: String, enum: PAYMENT_STATUSES, default: 'unpaid' },
  paymentMethod: { type: String, enum: PAYMENT_METHODS, default: 'cash' },
  paymentTimestamp: Date,
  status: { type: String, enum: ORDER_STATUSES, default: 'pending', index: true },
  cancellationReason: { type: String, default: '' },
  customerReference: { type: String, required: true, unique: true, index: true },
  submittedBy: { type: String, default: 'customer' }
}, { timestamps: true, optimisticConcurrency: true });

export const Order = mongoose.model('Order', orderSchema);
