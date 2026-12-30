import { Star } from 'lucide-react';

const RATINGS = [1, 2, 3, 4, 5];

export default function RatingPicker({ rating, onChange }) {
  return (
    <fieldset className="review-rating-field">
      <legend>Your rating <span aria-hidden="true">*</span></legend>
      <div className="review-rating-picker" aria-label="Choose a rating">
        {RATINGS.map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={rating === value}
            aria-label={`${value} star${value === 1 ? '' : 's'}`}
            onClick={() => onChange(value)}
          >
            <Star size={30} fill={value <= rating ? 'currentColor' : 'none'} />
          </button>
        ))}
      </div>
    </fieldset>
  );
}
