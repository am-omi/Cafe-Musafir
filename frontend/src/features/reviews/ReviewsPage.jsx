import PageHeading from '../../components/PageHeading';
import ReviewModeration from './ReviewModeration';
import ReviewSettings from './ReviewSettings';

export default function ReviewsPage() {
  return (
    <div className="page">
      <PageHeading eyebrow="Customer feedback" title="Reviews & QR" />
      <ReviewSettings />
      <ReviewModeration />
    </div>
  );
}
