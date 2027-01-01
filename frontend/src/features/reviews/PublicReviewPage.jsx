import { useMemo, useState } from 'react';
import { ArrowLeft, CheckCircle2, ExternalLink, MessageSquareHeart, Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getPublicReviews } from '../../api/reviews';
import Brand from '../../components/Brand';
import ErrorMessage from '../../components/ErrorMessage';
import ReviewStars from '../../components/ReviewStars';
import { useFetch } from '../../hooks/useFetch';
import { formatDate } from '../../utils/format';
import ReviewForm from './ReviewForm';

function getInitial(name) {
  const cleaned = (name || '').trim();
  return cleaned ? cleaned[0].toUpperCase() : 'G';
}

export default function PublicReviewPage() {
  const { data, error } = useFetch(getPublicReviews, 'Could not load reviews.');
  const [submitted, setSubmitted] = useState(false);
  const reviews = useMemo(() => data?.reviews || [], [data?.reviews]);
  const externalUrl = data?.externalUrl;

  const averageRating = useMemo(() => {
    if (reviews.length === 0) return null;
    const sum = reviews.reduce((acc, item) => acc + (Number(item.rating) || 0), 0);
    return (sum / reviews.length).toFixed(1);
  }, [reviews]);

  return (
    <main className="min-h-dvh bg-[radial-gradient(circle_at_12%_0%,rgba(230,184,104,0.09),transparent_36%),var(--color-cm-canvas)] pb-[calc(52px+env(safe-area-inset-bottom))] font-sans text-cm-ink">
      <header className="border-b border-cm-line bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[820px] items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Brand variant="customer" subtitle="Guest feedback" />
          <Link
            to="/"
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-cm-line bg-white px-3 py-1.5 text-[12.5px] font-bold text-cm-ink-soft no-underline transition hover:border-cm-line-strong hover:bg-cm-surface-warm hover:text-cm-forest"
          >
            <ArrowLeft size={14} />
            <span>Menu</span>
          </Link>
        </div>
      </header>

      <section className="relative overflow-hidden bg-[radial-gradient(circle_at_88%_18%,rgba(230,184,104,0.22),transparent_40%),linear-gradient(135deg,#123626_0%,#1d513a_58%,#153e2d_100%)] text-cm-canvas">
        <div className="cm-hero-dots pointer-events-none absolute inset-0 opacity-50" aria-hidden="true" />
        <div className="relative z-10 mx-auto flex max-w-[820px] flex-col items-center gap-2 px-4 pb-8 pt-6 text-center sm:px-6 sm:pb-9 sm:pt-8">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-cm-gold-bright/30 bg-white/10 px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.1em] text-cm-gold-bright">
            <MessageSquareHeart size={12} />
            Customer feedback
          </span>
          <h1 className="m-0 font-display text-[clamp(26px,5vw,38px)] font-bold leading-[1.12] tracking-[-0.025em] text-[#fffdf8]">
            How was your visit?
          </h1>
          <p className="m-0 max-w-[440px] text-[13.5px] leading-normal text-cm-canvas/80">
            Your thoughts help Cafe Musafir keep every cup and plate worth coming back for.
          </p>

          {averageRating && (
            <div className="mt-1.5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs font-bold text-[#fffdf8]">
              <Star size={14} className="text-cm-gold-bright" fill="currentColor" />
              <span className="tabular-nums">{averageRating} / 5</span>
              <span className="text-white/50">·</span>
              <span className="font-semibold text-white/85">
                {reviews.length} {reviews.length === 1 ? 'review' : 'reviews'}
              </span>
            </div>
          )}
        </div>
      </section>

      <div className="mx-auto -mt-4 max-w-[820px] px-4 sm:px-6">
        <section className="relative z-10 rounded-[22px] border border-cm-line bg-white p-5 shadow-cm-card sm:p-7">
          {submitted ? (
            <div className="flex flex-col items-center py-4 text-center" role="status">
              <div className="mb-3 grid h-16 w-16 place-items-center rounded-full bg-[#ddf2e5] text-[#186237]">
                <CheckCircle2 size={32} />
              </div>
              <h2 className="m-0 font-display text-2xl font-bold text-cm-forest">
                Thank you for sharing!
              </h2>
              <p className="m-0 mt-2 max-w-[360px] text-sm text-cm-muted">
                Your feedback has been received and will appear below once approved by our team.
              </p>

              <div className="mt-6 flex w-full max-w-[340px] flex-col gap-2.5">
                <Link
                  to="/"
                  className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-gradient-to-br from-cm-forest to-cm-green px-4 font-bold text-[#fffdf8] no-underline shadow-[0_4px_14px_rgba(21,62,45,0.2)] transition hover:brightness-105"
                >
                  Back to menu
                </Link>
                {externalUrl && (
                  <a
                    href={externalUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-cm-line-strong bg-cm-canvas px-4 text-sm font-bold text-cm-ink no-underline transition hover:bg-cm-surface-warm"
                  >
                    <ExternalLink size={16} /> Also review us externally
                  </a>
                )}
              </div>
            </div>
          ) : (
            <ReviewForm onSubmitted={() => setSubmitted(true)} />
          )}
        </section>

        {externalUrl && !submitted && (
          <a
            href={externalUrl}
            target="_blank"
            rel="noreferrer"
            className="mx-auto mt-4 flex w-fit items-center gap-1.5 rounded-full border border-cm-line bg-white px-4 py-2 text-[13px] font-bold text-cm-forest no-underline shadow-sm transition hover:border-cm-line-strong hover:bg-cm-green-soft"
          >
            <ExternalLink size={15} />
            Leave an external review instead
          </a>
        )}

        <section className="mt-9">
          <div className="mb-4 flex items-end justify-between gap-2 border-b border-cm-line pb-2">
            <h2 className="m-0 font-display text-[22px] font-bold tracking-[-0.02em] text-cm-ink">
              Guest reviews
            </h2>
            {reviews.length > 0 && (
              <span className="text-xs font-semibold tabular-nums text-cm-muted">
                {reviews.length} published
              </span>
            )}
          </div>

          <ErrorMessage>{error}</ErrorMessage>

          {reviews.length ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
              {reviews.map((review) => (
                <article
                  key={review._id}
                  className="flex flex-col rounded-2xl border border-cm-line bg-white p-4 shadow-cm-card"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-cm-green-soft text-sm font-extrabold text-cm-forest"
                        aria-hidden="true"
                      >
                        {getInitial(review.displayName)}
                      </span>
                      <div className="min-w-0">
                        <strong className="block truncate text-sm font-bold text-cm-ink">
                          {review.displayName || 'Anonymous'}
                        </strong>
                        <time className="block text-[11.5px] font-medium text-cm-muted">
                          {formatDate(review.createdAt)}
                        </time>
                      </div>
                    </div>
                    <div className="shrink-0">
                      <ReviewStars rating={review.rating} />
                    </div>
                  </div>
                  <p className="m-0 mt-3 whitespace-pre-wrap break-words text-[13.5px] leading-relaxed text-cm-ink-soft">
                    {review.comment || 'Shared a rating'}
                  </p>
                </article>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-cm-line-strong bg-white px-6 py-8 text-center">
              <p className="m-0 text-sm text-cm-muted">
                No published reviews yet. Be the first to share your experience!
              </p>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
