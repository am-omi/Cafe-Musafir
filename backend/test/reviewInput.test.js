import assert from 'node:assert/strict';
import test from 'node:test';
import { CustomerReview } from '../src/models.js';
import { parseReviewInput } from '../src/reviewInput.js';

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
