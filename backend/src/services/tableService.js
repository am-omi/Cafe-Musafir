import crypto from 'node:crypto';
import { Order, Table } from '../models/index.js';
import { HttpError } from '../utils/HttpError.js';
import { publicUrl } from '../utils/publicUrl.js';
import { createQrPng } from './imageService.js';

const createQrIdentifier = () => `table-${crypto.randomBytes(12).toString('hex')}`;

async function findTable(id) {
  const table = await Table.findById(id);
  if (!table) throw new HttpError(404, 'Table not found');
  return table;
}

export const listTables = () => Table.find().sort({ number: 1 });

export function createTable({ name, number }) {
  if (!name?.trim() || !number?.trim()) throw new HttpError(400, 'Name and table number are required');
  return Table.create({ name: name.trim(), number: number.trim(), qrIdentifier: createQrIdentifier() });
}

export async function updateTable(id, { name, number, active }) {
  const table = await Table.findByIdAndUpdate(
    id,
    { $set: { name, number, active } },
    { new: true, runValidators: true }
  );
  if (!table) throw new HttpError(404, 'Table not found');
  return table;
}

export async function deleteTable(id) {
  if (await Order.exists({ table: id })) {
    throw new HttpError(409, 'Table has order history and cannot be deleted. Deactivate it instead.');
  }
  const table = await Table.findByIdAndDelete(id);
  if (!table) throw new HttpError(404, 'Table not found');
}

/** Replaces the QR identifier, which invalidates any printed code. */
export async function regenerateTableQr(id) {
  const table = await findTable(id);
  table.qrIdentifier = createQrIdentifier();
  return table.save();
}

export async function getTableQr(id) {
  const table = await findTable(id);
  const png = await createQrPng(publicUrl(`/order/${encodeURIComponent(table.qrIdentifier)}`));
  return { png, filename: `table-${table.number}-qr.png` };
}
