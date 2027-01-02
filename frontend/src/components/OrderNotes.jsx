import { useEffect, useState } from 'react';
import { MessageSquare, Send, X } from 'lucide-react';
import { getErrorMessage } from '../api/client';
import { formatTime } from '../utils/format';

const ROLE_LABELS = {
  customer: 'Customer',
  admin: 'Admin',
  owner: 'Owner'
};

export default function OrderNotes({ notes = [], onSubmit, disabled = false, presentation = 'inline' }) {
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open || presentation !== 'popup') return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, presentation]);

  const submit = async (event) => {
    event.preventDefault();
    const text = message.trim();
    if (!text || submitting || disabled) return;
    setSubmitting(true);
    setError('');
    try {
      const succeeded = await onSubmit(text);
      if (succeeded !== false) setMessage('');
      else setError('Could not send this note.');
    } catch (failure) {
      setError(getErrorMessage(failure, 'Could not send this note.'));
    } finally {
      setSubmitting(false);
    }
  };

  const noteList = notes.length ? (
    <div className="grid gap-2">
      {notes.map((note, index) => (
        <div key={`${note.createdAt}-${index}`} className="rounded-lg border border-cm-line/70 bg-white px-3 py-2.5">
          <div className="flex items-center justify-between gap-2 text-[10.5px] font-bold text-cm-muted">
            <span>{note.authorName || ROLE_LABELS[note.role] || 'Staff'} · {ROLE_LABELS[note.role] || note.role}</span>
            <time>{formatTime(note.createdAt)}</time>
          </div>
          <p className="m-0 mt-1 whitespace-pre-wrap break-words text-[12.5px] leading-snug text-cm-ink">
            {note.message}
          </p>
        </div>
      ))}
    </div>
  ) : <p className="m-0 text-xs text-cm-muted">No notes yet.</p>;

  const composer = onSubmit && (
    <form onSubmit={submit} className="mt-3 flex gap-2">
      {presentation === 'popup' ? (
        <textarea
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          maxLength={500}
          rows={2}
          aria-label="Write an order note"
          placeholder="Write a note…"
          disabled={disabled || submitting}
          className="min-h-12 min-w-0 flex-1 resize-y rounded-xl border border-cm-line bg-white px-3 py-2 text-[13px] text-cm-ink outline-none focus:border-cm-green"
        />
      ) : (
        <input
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          maxLength={500}
          aria-label="Write an order note"
          placeholder="Write a note…"
          disabled={disabled || submitting}
          className="min-w-0 flex-1 rounded-lg border border-cm-line bg-white px-2.5 py-2 text-xs text-cm-ink outline-none focus:border-cm-green"
        />
      )}
      <button
        type="submit"
        disabled={disabled || submitting || !message.trim()}
        aria-label="Send order note"
        className="grid h-10 w-10 shrink-0 place-items-center self-end rounded-xl border-0 bg-cm-forest text-white transition hover:bg-cm-forest-mid disabled:opacity-50"
      >
        <Send size={14} />
      </button>
    </form>
  );
  const errorMessage = error && (
    <p className="m-0 mt-1.5 text-[11px] font-semibold text-[#9b2628]" role="alert">{error}</p>
  );

  if (presentation === 'popup') {
    return (
      <>
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={`Open order notes${notes.length ? `, ${notes.length} messages` : ''}`}
          aria-haspopup="dialog"
          aria-expanded={open}
          title="Order notes"
          className="relative inline-grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-cm-line bg-white text-cm-forest transition hover:border-cm-green hover:bg-cm-green-soft"
        >
          <MessageSquare size={16} />
          {notes.length > 0 && (
            <span className="absolute -right-1.5 -top-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-cm-forest px-1 text-[9px] font-extrabold leading-none text-white">
              {notes.length}
            </span>
          )}
        </button>
        {open && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="order-notes-title"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setOpen(false);
            }}
            className="fixed inset-0 z-[110] grid animate-cm-fade-in place-items-center bg-[#1d0c0c]/50 p-4 font-sans backdrop-blur-[4px]"
          >
            <section className="flex max-h-[85vh] w-full max-w-[500px] flex-col overflow-hidden rounded-2xl border border-cm-line bg-white shadow-[0_24px_70px_rgba(31,14,14,0.28)]">
              <header className="flex items-center justify-between gap-3 border-b border-cm-line bg-cm-canvas/55 px-5 py-4">
                <div>
                  <h2 id="order-notes-title" className="m-0 font-display text-lg font-bold text-cm-ink">Order notes</h2>
                  <p className="m-0 mt-0.5 text-xs text-cm-muted">{notes.length} {notes.length === 1 ? 'message' : 'messages'}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close order notes"
                  className="grid h-9 w-9 place-items-center rounded-full border border-cm-line bg-white text-cm-muted hover:bg-cm-surface-warm"
                >
                  <X size={17} />
                </button>
              </header>
              <div className="flex-1 overflow-y-auto p-4">{noteList}</div>
              {composer && <div className="border-t border-cm-line bg-cm-canvas/45 p-4">{composer}{errorMessage}</div>}
            </section>
          </div>
        )}
      </>
    );
  }

  return (
    <section className="rounded-xl border border-cm-line bg-cm-canvas/60 p-3" aria-label="Order notes">
      <h3 className="m-0 flex items-center gap-1.5 text-[12.5px] font-extrabold text-cm-forest">
        <MessageSquare size={14} /> Order notes
      </h3>
      <div className="mt-2">{noteList}</div>
      {composer}
      {errorMessage}
    </section>
  );
}
