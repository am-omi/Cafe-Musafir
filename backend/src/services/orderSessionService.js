import crypto from 'node:crypto';
import { Order } from '../models/index.js';

const TOKEN_PATTERN = /^[a-f\d]{64}$/;

export const createSessionToken = () => crypto.randomBytes(32).toString('hex');

/** Only this hash is stored, so a database leak does not expose usable tokens. */
export const hashSessionToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

/** Finds the open order a token belongs to. Closed orders never match. */
export function findOpenOrderByToken(token) {
  if (typeof token !== 'string' || !TOKEN_PATTERN.test(token)) return null;
  return Order.findOne({ sessionTokenHashes: hashSessionToken(token), orderStatus: 'open' });
}
