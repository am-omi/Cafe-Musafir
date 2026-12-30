import mongoose from 'mongoose';
import { REVIEW_SETTINGS_KEY } from '../constants/reviews.js';

const reviewSettingsSchema = new mongoose.Schema({
  url: { type: String, required: true },
  qrIdentifier: { type: String, required: true, unique: true, default: REVIEW_SETTINGS_KEY }
}, { timestamps: true });

export const ReviewSettings = mongoose.model('ReviewSettings', reviewSettingsSchema);
