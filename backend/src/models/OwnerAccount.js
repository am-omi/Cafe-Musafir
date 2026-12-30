import mongoose from 'mongoose';

const { Schema } = mongoose;

const ownerAccountSchema = new Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, lowercase: true, trim: true, unique: true },
  passwordHash: { type: String, required: true },
  owner: { type: Schema.Types.ObjectId, ref: 'Owner', required: true, unique: true },
  active: { type: Boolean, default: true }
}, { timestamps: true });

export const OwnerAccount = mongoose.model('OwnerAccount', ownerAccountSchema);
