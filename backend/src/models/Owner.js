import mongoose from 'mongoose';

const ownerSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  code: { type: Number, required: true, min: 1, max: 3, unique: true },
  active: { type: Boolean, default: true }
}, { timestamps: true });

export const Owner = mongoose.model('Owner', ownerSchema);
