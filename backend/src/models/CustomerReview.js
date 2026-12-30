import mongoose from 'mongoose';
import { MAX_REVIEW_COMMENT_LENGTH, MAX_REVIEW_NAME_LENGTH, REVIEW_STATUSES } from '../constants/reviews.js';

const customerReviewSchema = new mongoose.Schema({
  displayName: { type: String, trim: true, default: '', maxlength: MAX_REVIEW_NAME_LENGTH },
  rating: { type: Number, required: true, min: 1, max: 5, validate: Number.isInteger },
  comment: { type: String, trim: true, default: '', maxlength: MAX_REVIEW_COMMENT_LENGTH },
  status: { type: String, enum: REVIEW_STATUSES, default: 'pending' }
}, { timestamps: true });

customerReviewSchema.index({ status: 1, createdAt: -1 });

export const CustomerReview = mongoose.model('CustomerReview', customerReviewSchema);
