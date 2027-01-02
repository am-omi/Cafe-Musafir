import { Owner, Product } from '../models/index.js';
import mongoose from 'mongoose';
import { HttpError } from '../utils/HttpError.js';

export const listOwners = () => Owner.find().sort({ code: 1 });

export async function listOwnerProducts(ownerId) {
  const owner = await Owner.findById(ownerId).select('active').lean();
  if (!owner?.active) throw new HttpError(404, 'Owner account is not active.');
  return Product.find({ owner: ownerId }).sort({ menuOrder: 1, name: 1 }).lean();
}

export async function setProductActive(productId, ownerId, active) {
  if (!mongoose.isValidObjectId(productId)) throw new HttpError(400, 'Invalid product id.');
  if (typeof active !== 'boolean') throw new HttpError(400, 'Active must be a boolean.');
  if (!(await Owner.exists({ _id: ownerId, active: true }))) {
    throw new HttpError(404, 'Owner account is not active.');
  }
  const product = await Product.findOneAndUpdate(
    { _id: productId, owner: ownerId },
    { active },
    { new: true, runValidators: true }
  );
  if (!product) throw new HttpError(404, 'Product not found.');
  return product;
}
