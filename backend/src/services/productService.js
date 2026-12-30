import { Order, Owner, Product, Table } from '../models/index.js';
import { HttpError } from '../utils/HttpError.js';

const EDITABLE_FIELDS = ['name', 'description', 'price', 'category', 'owner', 'imageUrl', 'active'];

const findProducts = (filter) => Product.find(filter)
  .populate('owner', 'name code')
  .sort({ category: 1, name: 1 });

export const listActiveProducts = () => findProducts({ active: true });

export const listAllProducts = () => findProducts({});

export async function getTableMenu(qrIdentifier) {
  const table = await Table.findOne({ qrIdentifier, active: true });
  if (!table) throw new HttpError(404, 'This table QR is inactive or invalid');
  return {
    table: { id: table._id, name: table.name, number: table.number },
    products: await listActiveProducts()
  };
}

export async function createProduct({ name, description, price, category, owner: ownerId, imageUrl, active }) {
  const owner = await Owner.findById(ownerId);
  if (!owner) throw new HttpError(400, 'A valid owner is required');
  if (!name?.trim() || !category?.trim() || Number(price) < 0) {
    throw new HttpError(400, 'Name, category and valid price are required');
  }
  return Product.create({
    name: name.trim(),
    description: description || '',
    price: Number(price),
    category: category.trim(),
    owner: owner._id,
    imageUrl: imageUrl || '',
    active: active !== false
  });
}

export async function updateProduct(id, input) {
  const updates = Object.fromEntries(
    EDITABLE_FIELDS.filter((field) => input[field] !== undefined).map((field) => [field, input[field]])
  );
  if (updates.owner && !(await Owner.exists({ _id: updates.owner }))) throw new HttpError(400, 'Invalid owner');

  const product = await Product
    .findByIdAndUpdate(id, updates, { new: true, runValidators: true })
    .populate('owner', 'name code');
  if (!product) throw new HttpError(404, 'Product not found');
  return product;
}

/** Products with order history are deactivated instead of deleted. */
export async function deleteProduct(id) {
  if (await Order.exists({ 'items.product': id })) {
    await Product.findByIdAndUpdate(id, { active: false });
    return { deactivated: true };
  }
  await Product.findByIdAndDelete(id);
  return { deactivated: false };
}
