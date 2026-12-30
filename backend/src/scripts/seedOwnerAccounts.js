import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { Admin, OwnerAccount, Owner } from '../models/index.js';

const accounts = [
  { code: 1, name: 'Mehadi', email: 'mehadi@cafemusafir.com', passwordKey: 'OWNER_MEHADI_PASSWORD' },
  { code: 2, name: 'Shuvo', email: 'shuvo@cafemusafir.com', passwordKey: 'OWNER_SHUVO_PASSWORD' },
  { code: 3, name: 'Shakil', email: 'shakil@cafemusafir.com', passwordKey: 'OWNER_SHAKIL_PASSWORD' }
];

const missing = accounts.filter(({ passwordKey }) => !process.env[passwordKey]);
if (missing.length) {
  throw new Error(`Missing required environment values: ${missing.map(({ passwordKey }) => passwordKey).join(', ')}`);
}
const invalidPasswords = accounts.filter(({ passwordKey }) => (
  process.env[passwordKey].length < 8 || process.env[passwordKey].startsWith('replace-with-')
));
if (invalidPasswords.length) {
  throw new Error('Owner passwords must be at least 8 characters and cannot use the example placeholders.');
}

try {
  await connectDatabase();
  for (const account of accounts) {
    const owner = await Owner.findOne({ code: account.code });
    if (!owner) throw new Error(`Owner record with code ${account.code} is missing; run the main seed first.`);

    if (await Admin.exists({ email: account.email })) {
      throw new Error(`Refusing to create an owner account that conflicts with an administrator: ${account.email}.`);
    }
    const existing = await OwnerAccount.findOne({ email: account.email });
    if (existing && String(existing.owner) !== String(owner._id)) {
      throw new Error(`Owner account email is already linked to a different owner: ${account.email}.`);
    }

    const passwordHash = await bcrypt.hash(process.env[account.passwordKey], 12);
    await OwnerAccount.findOneAndUpdate(
      { email: account.email },
      {
        name: account.name,
        email: account.email,
        passwordHash,
        owner: owner._id,
        active: true
      },
      { upsert: true, new: true, runValidators: true }
    );
  }
  console.log('Owner login accounts are ready.');
} catch (error) {
  console.error(`Owner account setup failed: ${error.message}`);
  process.exitCode = 1;
} finally {
  if (mongoose.connection.readyState) await disconnectDatabase();
}
