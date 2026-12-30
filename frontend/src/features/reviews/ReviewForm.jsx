import { useState } from 'react';
import { submitReview } from '../../api/reviews';
import ErrorMessage from '../../components/ErrorMessage';
import { useAction } from '../../hooks/useAction';
import RatingPicker from './RatingPicker';

export default function ReviewForm({ onSubmitted }) {
  const [rating, setRating] = useState(0);
  const [displayName, setDisplayName] = useState('');
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { error, run } = useAction();

  const submit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    const succeeded = await run(
      () => submitReview({ rating, displayName, comment }),
      'Your review could not be submitted. Please try again.'
    );
    setSubmitting(false);
    if (succeeded) onSubmitted();
  };

  return (
    <form onSubmit={submit}>
      <RatingPicker rating={rating} onChange={setRating} />
      <label>
        Your name (optional)
        <input value={displayName} maxLength={80} onChange={(event) => setDisplayName(event.target.value)} placeholder="Anonymous" />
      </label>
      <label>
        Comment (optional)
        <textarea value={comment} maxLength={1000} rows={4} onChange={(event) => setComment(event.target.value)} placeholder="Tell us about your experience..." />
      </label>
      <ErrorMessage>{error}</ErrorMessage>
      <button className="primary-button" type="submit" disabled={submitting || !rating}>
        {submitting ? 'Submitting…' : 'Submit review'}
      </button>
    </form>
  );
}
