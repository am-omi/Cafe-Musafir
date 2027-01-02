import { Star } from 'lucide-react';

const RATINGS = [1, 2, 3, 4, 5];
const LABELS = {
  1: 'Needs work',
  2: 'Fair',
  3: 'Good',
  4: 'Great',
  5: 'Loved it!',
};

export default function RatingPicker({ rating, onChange }) {
  return (
    <fieldset className="m-0 mb-5 border-0 p-0">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <legend className="text-[13.5px] font-bold text-cm-ink">
          Your rating <span className="text-[#b53e40]" aria-hidden="true">*</span>
        </legend>
        {rating > 0 && (
          <span className="rounded-full bg-[#ede5e5] px-2.5 py-0.5 text-xs font-bold text-[#7e1315]">
            {LABELS[rating]}
          </span>
        )}
      </div>

      <div className="flex items-center justify-between gap-1.5 rounded-2xl border border-cm-line bg-cm-canvas/70 px-3 py-2.5 sm:justify-start sm:gap-2.5 sm:px-4" aria-label="Choose a rating">
        {RATINGS.map((value) => {
          const active = value <= rating;
          return (
            <button
              key={value}
              type="button"
              aria-pressed={rating === value}
              aria-label={`${value} star${value === 1 ? '' : 's'}`}
              onClick={() => onChange(value)}
              className={`grid h-12 w-12 place-items-center rounded-xl border-0 transition duration-150 active:scale-90 sm:h-11 sm:w-11 ${
                active
                  ? 'bg-[#eee7e7] text-[#c72427] shadow-[0_2px_8px_rgba(199,36,39,0.2)]'
                  : 'bg-transparent text-[#cdacad] hover:bg-white hover:text-[#d44648]'
              }`}
            >
              <Star
                size={28}
                strokeWidth={1.8}
                fill={active ? 'currentColor' : 'none'}
                className={rating === value ? 'scale-110 transition-transform' : 'transition-transform'}
              />
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
