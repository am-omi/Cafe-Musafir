import mongoose from 'mongoose';

const tableSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  number: { type: String, required: true, trim: true, unique: true },
  active: { type: Boolean, default: true },
  qrIdentifier: { type: String, required: true, unique: true, index: true }
}, { timestamps: true });

export const Table = mongoose.model('Table', tableSchema);
