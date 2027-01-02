import { useState } from 'react';
import { Loader2, Send } from 'lucide-react';
import { submitReview } from '../../api/reviews';
import ErrorMessage from '../../components/ErrorMessage';
import { useAction } from '../../hooks/useAction';
import RatingPicker from './RatingPicker';

const MAX_COMMENT_LENGTH = 1000;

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
    <form onSubmit={submit} className="flex flex-col">
      <RatingPicker rating={rating} onChange={setRating} />

      <label className="mb-4 grid gap-1.5 text-[13px] font-bold text-cm-ink-soft">
        <span>Your name <span className="font-medium text-cm-muted">(optional)</span></span>
        <input
          value={displayName}
          maxLength={80}
          onChange={(event) => setDisplayName(event.target.value)}
          placeholder="Anonymous"
          className="min-h-11 w-full rounded-xl border border-cm-line bg-cm-canvas/50 px-3.5 py-2.5 text-[14.5px] font-medium text-cm-ink outline-none transition placeholder:font-normal placeholder:text-[#be6869] focus:border-cm-green focus:bg-white focus:shadow-[0_0_0_3px_rgba(99,35,36,0.12)]"
        />
      </label>

      <label className="mb-4 grid gap-1.5 text-[13px] font-bold text-cm-ink-soft">
        <span className="flex items-center justify-between gap-2">
          <span>Comment <span className="font-medium text-cm-muted">(optional)</span></span>
          <span className="text-[11px] font-medium tabular-nums text-cm-muted">
            {comment.length}/{MAX_COMMENT_LENGTH}
          </span>
        </span>
        <textarea
          value={comment}
          maxLength={MAX_COMMENT_LENGTH}
          rows={4}
          onChange={(event) => setComment(event.target.value)}
          placeholder="How were the tea, snacks, and service today?"
          className="w-full resize-y rounded-xl border border-cm-line bg-cm-canvas/50 px-3.5 py-2.5 text-[14.5px] font-medium leading-relaxed text-cm-ink outline-none transition placeholder:font-normal placeholder:text-[#be6869] focus:border-cm-green focus:bg-white focus:shadow-[0_0_0_3px_rgba(99,35,36,0.12)]"
        />
      </label>

      <ErrorMessage>{error}</ErrorMessage>

      <button
        type="submit"
        disabled={submitting || !rating}
        className="mt-1 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-[13px] border-0 bg-gradient-to-br from-cm-forest to-cm-green px-5 text-[15px] font-bold text-[#fffdf8] shadow-[0_6px_18px_rgba(62,21,22,0.22)] transition enabled:hover:brightness-105"
      >
        {submitting ? (
          <>
            <Loader2 size={17} className="animate-spin" />
            Submitting…
          </>
        ) : (
          <>
            <Send size={16} />
            Submit review
          </>
        )}
      </button>
    </form>
  );
}
