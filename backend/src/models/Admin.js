import mongoose from 'mongoose';
import { ROLES } from '../constants/roles.js';

const adminSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, lowercase: true, trim: true, unique: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: [ROLES.SUPER_ADMIN], default: ROLES.SUPER_ADMIN }
}, { timestamps: true });

export const Admin = mongoose.model('Admin', adminSchema);
