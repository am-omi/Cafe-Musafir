import mongoose from 'mongoose';

const menuSettingsSchema = new mongoose.Schema({
  key: { type: String, default: 'menu', unique: true },
  categoryOrder: { type: [String], default: [] }
}, { timestamps: true });

export const MenuSettings = mongoose.model('MenuSettings', menuSettingsSchema);
