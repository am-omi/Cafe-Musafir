import mongoose from 'mongoose';

const { Schema } = mongoose;

const closedDaySchema = new Schema({
  date: { type: String, required: true },
  closedAt: { type: Date, required: true },
  closedBy: { type: Schema.Types.ObjectId, ref: 'Admin', required: true }
}, { _id: false });

const businessDaySchema = new Schema({
  _id: { type: String, required: true },
  activeDate: { type: String, required: true },
  closedDays: { type: [closedDaySchema], default: [] }
}, { timestamps: true });

export const BusinessDay = mongoose.model('BusinessDay', businessDaySchema);
