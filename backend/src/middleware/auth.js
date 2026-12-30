import { ROLES } from '../constants/roles.js';
import { verifyToken } from '../services/tokenService.js';
import { HttpError } from '../utils/HttpError.js';

function readIdentity(req) {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, '');
  if (!token) throw new HttpError(401, 'Authentication required');
  try {
    return verifyToken(token);
  } catch {
    throw new HttpError(401, 'Invalid or expired session');
  }
}

export function requireAdmin(req, _res, next) {
  const identity = readIdentity(req);
  if (identity.role !== ROLES.SUPER_ADMIN) throw new HttpError(403, 'Administrator access required');
  req.adminId = identity.sub;
  next();
}

export function requireOwner(req, _res, next) {
  const identity = readIdentity(req);
  if (identity.role !== ROLES.OWNER || !identity.ownerId) throw new HttpError(403, 'Owner access required');
  req.ownerId = identity.ownerId;
  next();
}
