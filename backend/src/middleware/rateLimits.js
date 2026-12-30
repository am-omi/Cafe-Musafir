import rateLimit from 'express-rate-limit';

const MINUTE = 60_000;
const sharedOptions = { standardHeaders: 'draft-8', legacyHeaders: false };

export const apiLimiter = rateLimit({ ...sharedOptions, windowMs: MINUTE, limit: 150 });

export const reviewSubmissionLimiter = rateLimit({
  ...sharedOptions,
  windowMs: 60 * MINUTE,
  limit: 10,
  message: { error: 'Too many reviews submitted. Please try again later.' }
});
