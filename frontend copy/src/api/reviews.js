import client, { getData } from './client';

export const getPublicReviews = () => getData('/reviews');

export const submitReview = (review) => client.post('/reviews', review);

export const getReviewSettings = () => getData('/review');

export const updateReviewSettings = (settings) => client.put('/review', settings);

export const getReviews = (status) => getData('/admin/reviews', { status });

export const updateReviewStatus = (id, status) =>
  client.patch(`/admin/reviews/${id}/status`, { status }).then(({ data }) => data);
