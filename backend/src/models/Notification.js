import mongoose from 'mongoose';
import { NOTIFICATION_TYPES } from '../constants/orders.js';

const { Schema } = mongoose;

const notificationSchema = new Schema({
  order: { type: Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
  type: { type: String, enum: NOTIFICATION_TYPES, required: true },
  message: { type: String, required: true },
  read: { type: Boolean, default: false }
}, { timestamps: true });

export const Notification = mongoose.model('Notification', notificationSchema);
