import { rateLimit } from 'express-rate-limit';

const MINUTE = 60_000;
const sharedOptions = { standardHeaders: 'draft-8', legacyHeaders: false };

export const apiLimiter = rateLimit({ ...sharedOptions, windowMs: MINUTE, limit: 150 });

// Only failed attempts count, so staff sharing one connection can still sign in.
export const loginLimiter = rateLimit({
  ...sharedOptions,
  windowMs: 15 * MINUTE,
  limit: 10,
  skipSuccessfulRequests: true,
  message: { error: 'Too many failed sign-in attempts. Please try again in 15 minutes.' }
});

export const reviewSubmissionLimiter = rateLimit({
  ...sharedOptions,
  windowMs: 60 * MINUTE,
  limit: 10,
  message: { error: 'Too many reviews submitted. Please try again later.' }
});
