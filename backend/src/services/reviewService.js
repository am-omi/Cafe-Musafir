import mongoose from 'mongoose';
import { REVIEW_SETTINGS_KEY, REVIEW_STATUSES } from '../constants/reviews.js';
import { CustomerReview, ReviewSettings } from '../models/index.js';
import { HttpError } from '../utils/HttpError.js';
import { publicUrl } from '../utils/publicUrl.js';
import { parseReviewInput } from '../validators/reviewValidator.js';
import { createQrPng } from './imageService.js';

const PUBLIC_REVIEW_LIMIT = 100;
const ADMIN_REVIEW_LIMIT = 200;

export async function getReviewSettings() {
  return await ReviewSettings.findOne() || { url: '' };
}

export function updateReviewSettings(input) {
  const url = String(input.url || '').trim();
  if (!/^https?:\/\//i.test(url)) throw new HttpError(400, 'Enter a valid http or https URL');
  return ReviewSettings.findOneAndUpdate({ qrIdentifier: REVIEW_SETTINGS_KEY }, { url }, { upsert: true, new: true });
}

export async function getExternalReviewQr() {
  const { url } = await getReviewSettings();
  if (!url) throw new HttpError(404, 'Review URL has not been configured');
  return createQrPng(url);
}

export const getFeedbackQr = () => createQrPng(publicUrl('/review'));

export async function getPublicReviews() {
  const [reviews, settings] = await Promise.all([
    CustomerReview.find({ status: 'approved' })
      .select('displayName rating comment createdAt')
      .sort({ createdAt: -1 })
      .limit(PUBLIC_REVIEW_LIMIT)
      .lean(),
    ReviewSettings.findOne().select('url').lean()
  ]);
  return { reviews, externalUrl: settings?.url || '' };
}

export const submitReview = (input) => CustomerReview.create({ ...parseReviewInput(input), status: 'pending' });

export function listReviews(status = 'pending') {
  if (status !== 'all' && !REVIEW_STATUSES.includes(status)) throw new HttpError(400, 'Invalid review status filter.');
  const filter = status === 'all' ? {} : { status };
  return CustomerReview.find(filter).sort({ createdAt: -1 }).limit(ADMIN_REVIEW_LIMIT).lean();
}

export async function moderateReview(id, status) {
  if (!mongoose.isValidObjectId(id)) throw new HttpError(400, 'Invalid review ID.');
  if (!REVIEW_STATUSES.includes(status)) {
    throw new HttpError(400, 'Review status must be pending, approved, or rejected.');
  }
  const review = await CustomerReview.findByIdAndUpdate(id, { status }, { new: true, runValidators: true });
  if (!review) throw new HttpError(404, 'Review not found.');
  return review;
}
