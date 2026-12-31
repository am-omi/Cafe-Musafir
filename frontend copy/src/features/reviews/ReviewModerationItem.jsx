import { Check, X } from 'lucide-react';
import ReviewStars from '../../components/ReviewStars';
import StatusBadge from '../../components/StatusBadge';
import { formatDate } from '../../utils/format';

export default function ReviewModerationItem({ review, busy, onModerate }) {
  return (
    <article className="review-admin-item">
      <div className="review-admin-item-head">
        <div><strong>{review.displayName || 'Anonymous'}</strong><time>{formatDate(review.createdAt)}</time></div>
        <div className="review-admin-rating"><ReviewStars rating={review.rating} /><StatusBadge status={review.status} /></div>
      </div>
      <p>{review.comment || 'Rating only'}</p>
      <div className="review-admin-actions">
        {review.status !== 'approved' && (
          <button className="review-approve" disabled={busy} onClick={() => onModerate('approved')}><Check size={16} /> Approve</button>
        )}
        {review.status !== 'rejected' && (
          <button className="review-reject" disabled={busy} onClick={() => onModerate('rejected')}><X size={16} /> Reject</button>
        )}
      </div>
    </article>
  );
}
