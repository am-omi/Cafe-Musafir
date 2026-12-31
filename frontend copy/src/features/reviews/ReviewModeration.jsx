import { useCallback, useState } from 'react';
import { getReviews, updateReviewStatus } from '../../api/reviews';
import ErrorMessage from '../../components/ErrorMessage';
import { useAction } from '../../hooks/useAction';
import { useFetch } from '../../hooks/useFetch';
import { capitalize } from '../../utils/format';
import ReviewModerationItem from './ReviewModerationItem';

const FILTERS = ['pending', 'approved', 'rejected', 'all'];
const NOTICES = { approved: 'Review approved.', rejected: 'Review hidden.' };

export default function ReviewModeration() {
  const [filter, setFilter] = useState('pending');
  const [busyReviewId, setBusyReviewId] = useState('');
  const [notice, setNotice] = useState('');
  const fetchReviews = useCallback(() => getReviews(filter), [filter]);
  const { data: reviews, error, reload } = useFetch(fetchReviews, 'Could not load customer reviews.');
  const action = useAction();

  const moderate = async (review, status) => {
    setNotice('');
    setBusyReviewId(review._id);
    if (await action.run(() => updateReviewStatus(review._id, status), 'Could not update the review.')) {
      setNotice(NOTICES[status]);
      reload();
    }
    setBusyReviewId('');
  };

  return (
    <section className="panel review-moderation">
      <div className="review-moderation-heading">
        <div><h2>Customer reviews</h2><p>Only approved reviews appear on the public feedback page.</p></div>
        <div className="review-filter" aria-label="Filter customer reviews">
          {FILTERS.map((option) => (
            <button
              key={option}
              className={filter === option ? 'review-filter-active' : ''}
              onClick={() => setFilter(option)}
              type="button"
            >
              {capitalize(option)}
            </button>
          ))}
        </div>
      </div>
      <ErrorMessage>{action.error || error}</ErrorMessage>
      {notice && <p className="success-notice" role="status">{notice}</p>}
      {reviews?.length ? (
        <div className="review-admin-list">
          {reviews.map((review) => (
            <ReviewModerationItem
              key={review._id}
              review={review}
              busy={busyReviewId === review._id}
              onModerate={(status) => moderate(review, status)}
            />
          ))}
        </div>
      ) : <p className="empty-state">No {filter === 'all' ? '' : `${filter} `}reviews yet.</p>}
    </section>
  );
}
