import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { Admin, Owner, Table, Product, ReviewSettings } from './models.js';

await mongoose.connect(process.env.MONGODB_URI);

const owners = [
  { code: 1, name: 'Owner 01 - Tea & Snacks' },
  { code: 2, name: 'Owner 02 - Fuchka & Doi' },
  { code: 3, name: 'Owner 03 - Halim & Muri' }
];

for (const owner of owners) await Owner.findOneAndUpdate({ code: owner.code }, owner, { upsert: true, new: true });
const ownerDocs = await Owner.find().sort({ code: 1 });

if (await Admin.countDocuments() === 0) {
  await Admin.create({
    name: 'Café Musafir Owner',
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

if (await Product.countDocuments() === 0) {
  await Product.insertMany([
    { name: 'Milk Tea', description: 'Fresh and comforting', price: 40, category: 'Tea', owner: ownerDocs[0]._id },
    { name: 'Paratha', description: 'Warm traditional paratha', price: 30, category: 'Snacks', owner: ownerDocs[0]._id },
    { name: 'Fuchka', description: 'Crispy 6-piece serving', price: 60, category: 'Fuchka', owner: ownerDocs[1]._id },
    { name: 'Doi', description: 'Sweet traditional yogurt', price: 50, category: 'Sweets', owner: ownerDocs[1]._id },
    { name: 'Halim', description: 'Slow-cooked beef halim', price: 100, category: 'Main', owner: ownerDocs[2]._id },
    { name: 'Jhalmuri', description: 'Spicy puffed rice', price: 50, category: 'Snacks', owner: ownerDocs[2]._id }
  ]);
}

await ReviewSettings.findOneAndUpdate(
  { qrIdentifier: 'cafe-musafir-review' },
  { url: process.env.REVIEW_URL || 'https://www.google.com/maps' },
  { upsert: true }
);

console.log('Café Musafir seed completed.');
await mongoose.disconnect();
