import mongoose from 'mongoose';
import { PAYMENT_METHODS } from '../constants/orders.js';

const { Schema } = mongoose;

const paymentSchema = new Schema({
  order: { type: Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
  amount: { type: Number, required: true, min: 0 },
  method: { type: String, enum: PAYMENT_METHODS, default: 'cash' },
  recordedBy: { type: String, default: 'admin' },
  note: { type: String, default: '' }
}, { timestamps: true });

export const Payment = mongoose.model('Payment', paymentSchema);
