import assert from 'node:assert/strict';
import test from 'node:test';
import mongoose from 'mongoose';
import { CustomerReview, OwnerAccount } from '../src/models/index.js';
import { calculateBill } from '../src/services/orderBilling.js';
import { projectOwnerOrder } from '../src/services/ownerReportService.js';
import { nextDateKey } from '../src/utils/dates.js';
import { parseReviewInput } from '../src/validators/reviewValidator.js';

test('business dates advance across month and leap-day boundaries', () => {
  assert.equal(nextDateKey('2027-01-31'), '2027-02-01');
  assert.equal(nextDateKey('2028-02-28'), '2028-02-29');
  assert.equal(nextDateKey('2028-02-29'), '2028-03-01');
  assert.throws(() => nextDateKey('2027-02-29'), { status: 400 });
});

test('accepts and trims optional review text', () => {
  assert.deepEqual(parseReviewInput({
    rating: '5',
    displayName: '  Sam  ',
    comment: '  Great tea.  '
  }), {
    displayName: 'Sam',
    rating: 5,
    comment: 'Great tea.'
  });
});

test('allows a star-only anonymous review', () => {
  assert.deepEqual(parseReviewInput({ rating: 3 }), {
    displayName: '',
    rating: 3,
    comment: ''
  });
});

test('rejects invalid ratings and oversized text', () => {
  for (const rating of [0, 6, 2.5, true, '']) {
    assert.throws(() => parseReviewInput({ rating }), { status: 400 });
  }
  assert.throws(() => parseReviewInput({ rating: 4, comment: 'x'.repeat(1001) }), { status: 400 });
});

test('new reviews remain pending until valid moderation', async () => {
  const review = new CustomerReview({ rating: 5 });
  assert.equal(review.status, 'pending');
  await review.validate();

  const invalid = new CustomerReview({ rating: 6, status: 'published' });
  await assert.rejects(invalid.validate());
});

test('owner accounts require an owner association', async () => {
  const account = new OwnerAccount({
    name: 'Owner',
    email: 'owner@example.test',
    passwordHash: 'hash',
    owner: new mongoose.Types.ObjectId()
  });
  await account.validate();

  const unlinked = new OwnerAccount({
    name: 'Owner',
    email: 'unlinked@example.test',
    passwordHash: 'hash'
  });
  await assert.rejects(unlinked.validate());
});

test("owner order projection exposes only that owner's item and revenue fields", () => {
  const projected = projectOwnerOrder({
    _id: 'order-1',
    tokenNumber: 'CM-00001',
    tableName: 'Standing counter',
    tableNumber: '02',
    status: 'preparing',
    paymentStatus: 'partially_paid',
    createdAt: new Date('2026-01-01T12:00:00Z'),
    customerReference: 'private-reference',
    totalAmount: 100,
    paidAmount: 50,
    items: [
      { product: 'product-a', owner: 'owner-a', name: 'Milk Tea', quantity: 2, subtotal: 40, status: 'ready', batchId: 'batch-a', addedAt: new Date('2026-01-01T12:00:00Z') },
      { product: 'product-b', owner: 'owner-b', name: 'Fuska', quantity: 1, subtotal: 60, status: 'pending' }
    ],
    ownerBreakdown: [{ owner: 'owner-a', sales: 40, paidAmount: 20, unpaidAmount: 20 }]
  }, 'owner-a');

  assert.deepEqual(projected.items, [{
    product: 'product-a',
    name: 'Milk Tea',
    quantity: 2,
    subtotal: 40,
    status: 'ready',
    batchId: 'batch-a',
    addedAt: new Date('2026-01-01T12:00:00Z')
  }]);
  assert.equal(projected.sales, 40);
  assert.equal(projected.tableName, 'Standing counter');
  assert.equal(projected.paid, 20);
  assert.equal(projected.unpaid, 20);
  assert.equal('customerReference' in projected, false);
  assert.equal('totalAmount' in projected, false);
});

test('cancelled food is excluded from the bill and owner sales', () => {
  const bill = calculateBill([
    { owner: 'owner-a', ownerName: 'Owner A', subtotal: 40, status: 'cancelled' },
    { owner: 'owner-b', ownerName: 'Owner B', subtotal: 50, status: 'pending' }
  ]);
  assert.equal(bill.totalAmount, 50);
  assert.deepEqual(bill.ownerBreakdown.map(({ ownerName, sales }) => [ownerName, sales]), [['Owner B', 50]]);

  const emptyBill = calculateBill([{ owner: 'owner-a', ownerName: 'Owner A', subtotal: 40, status: 'cancelled' }]);
  assert.equal(emptyBill.totalAmount, 0);
  assert.equal(emptyBill.paymentStatus, 'unpaid');
  assert.deepEqual(emptyBill.ownerBreakdown, []);
});
