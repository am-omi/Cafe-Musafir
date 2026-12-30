import bcrypt from 'bcryptjs';
import { ROLES } from '../constants/roles.js';
import { Admin, Owner, OwnerAccount } from '../models/index.js';
import { HttpError } from '../utils/HttpError.js';
import { signToken } from './tokenService.js';

// The same message is used for every failure so accounts cannot be discovered.
const invalidCredentials = () => new HttpError(401, 'Invalid email or password');

const createAdminSession = (admin) => ({
  token: signToken({ sub: admin._id, role: ROLES.SUPER_ADMIN }),
  admin: { id: admin._id, name: admin.name, email: admin.email, role: ROLES.SUPER_ADMIN }
});

const createOwnerSession = (account, owner) => ({
  token: signToken({ sub: account._id, role: ROLES.OWNER, ownerId: owner._id }),
  admin: {
    id: account._id,
    name: owner.name,
    email: account.email,
    role: ROLES.OWNER,
    ownerId: owner._id,
    ownerCode: owner.code
  }
});

export async function login({ email, password }) {
  if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
    throw new HttpError(400, 'Email and password are required');
  }
  const normalizedEmail = email.toLowerCase().trim();

  const admin = await Admin.findOne({ email: normalizedEmail });
  if (admin && await bcrypt.compare(password, admin.passwordHash)) return createAdminSession(admin);

  const account = await OwnerAccount.findOne({ email: normalizedEmail });
  if (!account || !(await bcrypt.compare(password, account.passwordHash))) throw invalidCredentials();

  const owner = await Owner.findById(account.owner).select('name code active');
  if (!account.active || !owner?.active) throw invalidCredentials();
  return createOwnerSession(account, owner);
}
