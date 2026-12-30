import { useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { getPublicReviews } from '../../api/reviews';
import Brand from '../../components/Brand';
import ErrorMessage from '../../components/ErrorMessage';
import ReviewStars from '../../components/ReviewStars';
import { useFetch } from '../../hooks/useFetch';
import { formatDate } from '../../utils/format';
import ReviewForm from './ReviewForm';

export default function PublicReviewPage() {
  const { data, error } = useFetch(getPublicReviews, 'Could not load reviews.');
  const [submitted, setSubmitted] = useState(false);
  const reviews = data?.reviews || [];
  const externalUrl = data?.externalUrl;

  return (
    <main className="public-review-shell">
      <header className="public-review-header"><Brand /></header>
      <div className="public-review-content">
        <section className="public-review-intro">
          <p className="eyebrow">Customer feedback</p>
          <h1>How was your visit?</h1>
          <p>Your feedback helps Café Musafir serve you better.</p>
        </section>
        <section className="panel public-review-form-panel">
          {submitted ? (
            <div className="review-thanks" role="status">
              <div className="success-mark">✓</div>
              <h2>Thank you for your feedback!</h2>
              <p>Your review has been received and will appear here after approval.</p>
              {externalUrl && (
                <a className="secondary-button" href={externalUrl} target="_blank" rel="noreferrer">
                  <ExternalLink size={17} /> Also review us externally
                </a>
              )}
            </div>
          ) : <ReviewForm onSubmitted={() => setSubmitted(true)} />}
        </section>
        {externalUrl && !submitted && (
          <a className="public-external-review" href={externalUrl} target="_blank" rel="noreferrer">
            <ExternalLink size={16} /> Leave an external review instead
          </a>
        )}
        <section className="public-approved-reviews">
          <h2>Guest reviews</h2>
          <ErrorMessage>{error}</ErrorMessage>
          {reviews.length ? reviews.map((review) => (
            <article className="public-review-item" key={review._id}>
              <div className="public-review-item-head">
                <strong>{review.displayName || 'Anonymous'}</strong>
                <ReviewStars rating={review.rating} />
              </div>
              <p>{review.comment || 'Shared a rating'}</p>
              <time>{formatDate(review.createdAt)}</time>
            </article>
          )) : <p className="empty-state">No published reviews yet. You can be the first to share feedback.</p>}
        </section>
      </div>
    </main>
  );
}
