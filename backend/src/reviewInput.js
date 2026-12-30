function invalidReview(message) {
  const error = new Error(message);
  error.status = 400;
  return error;
}

export function parseReviewInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw invalidReview('Review details are required.');
  }

  const rawRating = body.rating;
  if (
    (typeof rawRating !== 'number' && typeof rawRating !== 'string') ||
    rawRating === '' ||
    !Number.isInteger(Number(rawRating)) ||
    Number(rawRating) < 1 ||
    Number(rawRating) > 5
  ) {
    throw invalidReview('Choose a rating from 1 to 5 stars.');
  }

  const rawName = body.displayName ?? '';
  const rawComment = body.comment ?? '';
  if (typeof rawName !== 'string' || typeof rawComment !== 'string') {
    throw invalidReview('Name and comment must be text.');
  }

  const displayName = rawName.trim();
  const comment = rawComment.trim();
  if (displayName.length > 80) {
    throw invalidReview('Name must be 80 characters or fewer.');
  }
  if (comment.length > 1000) {
    throw invalidReview('Comment must be 1000 characters or fewer.');
  }

  return { displayName, rating: Number(rawRating), comment };
}
