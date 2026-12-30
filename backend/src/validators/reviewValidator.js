import { MAX_REVIEW_COMMENT_LENGTH, MAX_REVIEW_NAME_LENGTH } from '../constants/reviews.js';
import { HttpError } from '../utils/HttpError.js';

export function parseReviewInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'Review details are required.');
  }

  const rawRating = body.rating;
  if (
    (typeof rawRating !== 'number' && typeof rawRating !== 'string') ||
    rawRating === '' ||
    !Number.isInteger(Number(rawRating)) ||
    Number(rawRating) < 1 ||
    Number(rawRating) > 5
  ) {
    throw new HttpError(400, 'Choose a rating from 1 to 5 stars.');
  }

  const rawName = body.displayName ?? '';
  const rawComment = body.comment ?? '';
  if (typeof rawName !== 'string' || typeof rawComment !== 'string') {
    throw new HttpError(400, 'Name and comment must be text.');
  }

  const displayName = rawName.trim();
  const comment = rawComment.trim();
  if (displayName.length > MAX_REVIEW_NAME_LENGTH) {
    throw new HttpError(400, `Name must be ${MAX_REVIEW_NAME_LENGTH} characters or fewer.`);
  }
  if (comment.length > MAX_REVIEW_COMMENT_LENGTH) {
    throw new HttpError(400, `Comment must be ${MAX_REVIEW_COMMENT_LENGTH} characters or fewer.`);
  }

  return { displayName, rating: Number(rawRating), comment };
}
