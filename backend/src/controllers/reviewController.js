import * as reviewService from '../services/reviewService.js';
import { sendPng } from '../utils/sendPng.js';

export async function getSettings(_req, res) {
  res.json(await reviewService.getReviewSettings());
}

export async function updateSettings(req, res) {
  res.json(await reviewService.updateReviewSettings(req.body));
}

export async function downloadExternalReviewQr(_req, res) {
  sendPng(res, await reviewService.getExternalReviewQr(), 'cafe-musafir-review-qr.png');
}

export async function downloadFeedbackQr(_req, res) {
  sendPng(res, await reviewService.getFeedbackQr(), 'cafe-musafir-feedback-qr.png');
}

export async function listPublicReviews(_req, res) {
  res.json(await reviewService.getPublicReviews());
}

export async function submitReview(req, res) {
  await reviewService.submitReview(req.body);
  res.status(201).json({ message: 'Thank you. Your review will appear after approval.' });
}

export async function listReviews(req, res) {
  res.json(await reviewService.listReviews(req.query.status || undefined));
}

export async function moderateReview(req, res) {
  res.json(await reviewService.moderateReview(req.params.id, req.body?.status));
}
