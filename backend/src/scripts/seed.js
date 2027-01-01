import bcrypt from 'bcryptjs';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { REVIEW_SETTINGS_KEY } from '../constants/reviews.js';
import { Admin, Owner, Table, Product, ReviewSettings } from '../models/index.js';

await connectDatabase();

const owners = [
  { code: 1, name: 'Mehadi' },
  { code: 2, name: 'Shuvo' },
  { code: 3, name: 'Shakil' }
];

for (const owner of owners) await Owner.findOneAndUpdate({ code: owner.code }, owner, { upsert: true, new: true });
const ownerDocs = await Owner.find().sort({ code: 1 }).lean();
const ownerByCode = new Map(ownerDocs.map(owner => [owner.code, owner]));

if (await Admin.countDocuments() === 0) {
  await Admin.create({
    name: 'Cafe Musafir Owner',
    email: process.env.ADMIN_EMAIL || 'admin@cafemusafir.com',
    passwordHash: await bcrypt.hash(process.env.ADMIN_PASSWORD || 'ChangeMe123!', 12)
  });
  console.log(`Seeded admin: ${process.env.ADMIN_EMAIL || 'admin@cafemusafir.com'}`);
}

if (await Table.countDocuments() === 0) {
  await Table.insertMany([
    { name: 'Table 01', number: '01', qrIdentifier: 'table-cm-01' },
    { name: 'Table 02', number: '02', qrIdentifier: 'table-cm-02' },
    { name: 'Table 03', number: '03', qrIdentifier: 'table-cm-03' }
  ]);
}

const sampleProductNames = ['Milk Tea', 'Paratha', 'Fuchka', 'Doi', 'Halim', 'Jhalmuri'];
await Product.updateMany({ name: { $in: sampleProductNames } }, { $set: { active: false } });

const products = [
  { name: 'Red Tea', price: 10, category: 'Tea', ownerCode: 1 },
  { name: 'Milk Tea', price: 20, category: 'Tea', ownerCode: 1 },
  { name: 'Malai Tea', price: 30, category: 'Tea', ownerCode: 1 },
  { name: 'Burned Bread', price: 15, category: 'Bread', ownerCode: 1 },
  { name: 'Malai Bread', price: 50, category: 'Bread', ownerCode: 1 },
  { name: 'Fuska', price: 50, category: 'Fuska & Chotpoti', ownerCode: 2 },
  { name: 'Chotpoti', price: 50, category: 'Fuska & Chotpoti', ownerCode: 2 },
  { name: 'Jhal Muri Regular', price: 20, category: 'Jhal Muri', ownerCode: 3 },
  { name: 'Jhal Muri Special', price: 30, category: 'Jhal Muri', ownerCode: 3 },
  { name: 'Halim', price: 50, category: 'Main', ownerCode: 3 }
];

for (const { ownerCode, ...product } of products) {
  await Product.findOneAndUpdate(
    { name: product.name },
    { $set: { ...product, owner: ownerByCode.get(ownerCode)._id, active: true } },
    { upsert: true, new: true, runValidators: true }
  );
}

await ReviewSettings.findOneAndUpdate(
  { qrIdentifier: REVIEW_SETTINGS_KEY },
  { url: process.env.REVIEW_URL || 'https://www.google.com/maps' },
  { upsert: true }
);

console.log('Cafe Musafir seed completed.');
await disconnectDatabase();
