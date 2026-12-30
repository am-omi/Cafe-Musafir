import assert from 'node:assert/strict';
import test from 'node:test';
import mongoose from 'mongoose';
import { CustomerReview, OwnerAccount } from '../src/models/index.js';
import { projectOwnerOrder } from '../src/services/ownerReportService.js';
import { parseReviewInput } from '../src/validators/reviewValidator.js';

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
    tableNumber: '02',
    status: 'preparing',
    paymentStatus: 'partially_paid',
    createdAt: new Date('2026-01-01T12:00:00Z'),
    customerReference: 'private-reference',
    totalAmount: 100,
    paidAmount: 50,
    items: [
      { owner: 'owner-a', name: 'Milk Tea', quantity: 2, subtotal: 40 },
      { owner: 'owner-b', name: 'Fuska', quantity: 1, subtotal: 60 }
    ],
    ownerBreakdown: [{ owner: 'owner-a', sales: 40, paidAmount: 20, unpaidAmount: 20 }]
  }, 'owner-a');

  assert.deepEqual(projected.items, [{ name: 'Milk Tea', quantity: 2, subtotal: 40 }]);
  assert.equal(projected.sales, 40);
  assert.equal(projected.paid, 20);
  assert.equal(projected.unpaid, 20);
  assert.equal('customerReference' in projected, false);
  assert.equal('totalAmount' in projected, false);
});
