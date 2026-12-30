import env from '../config/env.js';
import { HttpError } from '../utils/HttpError.js';

const DUPLICATE_KEY_CODE = 11000;

// Express recognises error handlers by their four parameters.
export function errorHandler(error, _req, res, _next) {
  if (error instanceof HttpError) return res.status(error.status).json({ error: error.message });

  console.error(error);
  if (error?.code === DUPLICATE_KEY_CODE) {
    return res.status(409).json({ error: 'Duplicate value. The record already exists.' });
  }
  res.status(error.status || 500).json({
    error: env.isProduction ? 'An unexpected error occurred' : error.message
  });
}
