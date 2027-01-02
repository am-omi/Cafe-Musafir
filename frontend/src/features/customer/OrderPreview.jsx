import { useEffect, useState } from 'react';
import { Loader2, Minus, Plus, Receipt, X } from 'lucide-react';
import { formatMoney } from '../../utils/format';
import { getCategoryMeta } from './categoryMeta';

export default function OrderPreview({
  items,
  table,
  isAddition,
  onChangeQuantity,
  onConfirm,
  onCancel,
  submitting,
  contextLabel,
}) {
  const total = items.reduce((sum, { product, quantity }) => sum + product.price * quantity, 0);
  const totalCount = items.reduce((sum, { quantity }) => sum + quantity, 0);
  const [note, setNote] = useState('');

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !submitting) onCancel();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onCancel, submitting]);

  const handleOverlayClick = (event) => {
    if (event.target === event.currentTarget && !submitting) onCancel();
  };

  return (
    <div
      onClick={handleOverlayClick}
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-preview-title"
      className="fixed inset-0 z-[100] flex animate-cm-fade-in items-end justify-center bg-[#0f1a14]/50 font-sans text-cm-ink backdrop-blur-[5px] sm:items-center sm:p-6"
    >
      <div className="flex max-h-[88dvh] w-full max-w-[480px] animate-cm-sheet-up flex-col overflow-hidden rounded-t-3xl bg-white shadow-[0_-10px_48px_rgba(15,26,20,0.28)] sm:max-h-[84dvh] sm:animate-cm-pop sm:rounded-[22px] sm:shadow-[0_28px_72px_rgba(15,26,20,0.3)]">
        <div
          className="mx-auto mb-0.5 mt-2.5 h-1 w-10 shrink-0 rounded-full bg-[#d8d1c4] sm:hidden"
          aria-hidden="true"
        />
        <header className="flex shrink-0 items-center justify-between border-b border-cm-line px-5 pb-3.5 pt-3 sm:pt-5">
          <div>
            <h2
              id="order-preview-title"
              className="m-0 font-display text-[22px] font-bold tracking-[-0.02em] text-cm-ink"
            >
              {isAddition ? 'Add to Your Order' : 'Review Your Order'}
            </h2>
            <p className="m-0 mt-0.5 text-[12.5px] text-cm-muted">
              {table ? `Table ${table.number} · ` : contextLabel ? 'Walk-in · ' : ''}
              {totalCount} {totalCount === 1 ? 'item' : 'items'}
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            aria-label="Close order review"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-cm-line bg-cm-canvas text-cm-ink-soft transition hover:bg-cm-surface-warm hover:text-cm-ink"
          >
            <X size={20} />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-2">
          {items.map(({ product, quantity }) => {
            const { Icon, toneClass } = getCategoryMeta(product.category);
            return (
              <div
                key={product._id}
                className="grid grid-cols-[44px_1fr_auto] items-center gap-3 border-b border-[#f0ebe2] py-3 last:border-b-0"
              >
                <div
                  className={`grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-[11px] ${toneClass}`}
                  aria-hidden="true"
                >
                  {product.imageUrl ? (
                    <img src={product.imageUrl} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <Icon size={19} strokeWidth={1.8} />
                  )}
                </div>

                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-[14.5px] font-bold leading-[1.25] text-cm-ink">
                    {product.name}
                  </span>
                  <span className="text-xs tabular-nums text-cm-muted">
                    {formatMoney(product.price)} each
                  </span>
                </div>

                <div className="flex flex-col items-end gap-1.5">
                  <div className="text-sm font-extrabold tabular-nums text-cm-forest">
                    {formatMoney(product.price * quantity)}
                  </div>
                  {onChangeQuantity ? (
                    <div className="inline-flex items-center gap-0.5 rounded-[9px] border border-cm-line bg-cm-canvas p-0.5">
                      <button
                        type="button"
                        onClick={() => onChangeQuantity(product._id, -1)}
                        disabled={submitting}
                        aria-label={`Decrease ${product.name}`}
                        className="grid h-[26px] w-[26px] place-items-center rounded-md border-0 bg-white text-cm-forest shadow-[0_1px_2px_rgba(0,0,0,0.06)] transition hover:bg-cm-green-soft"
                      >
                        <Minus size={13} strokeWidth={2.5} />
                      </button>
                      <span className="min-w-[22px] text-center text-[12.5px] font-extrabold tabular-nums text-cm-ink">
                        {quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => onChangeQuantity(product._id, 1)}
                        disabled={submitting}
                        aria-label={`Increase ${product.name}`}
                        className="grid h-[26px] w-[26px] place-items-center rounded-md border-0 bg-white text-cm-forest shadow-[0_1px_2px_rgba(0,0,0,0.06)] transition hover:bg-cm-green-soft"
                      >
                        <Plus size={13} strokeWidth={2.5} />
                      </button>
                    </div>
                  ) : (
                    <span className="text-xs tabular-nums text-cm-muted">× {quantity}</span>
                  )}
                </div>
              </div>
            );
          })}
          <label className="mt-3 grid gap-1.5 text-[12px] font-bold text-cm-ink-soft">
            Note for the cafe <span className="font-medium text-cm-muted">(optional, shared with staff)</span>
            <textarea
              value={note}
              onChange={(event) => setNote(event.target.value)}
              maxLength={500}
              rows={3}
              placeholder="Special requests or a message for the team…"
              className="w-full resize-y rounded-xl border border-cm-line bg-cm-canvas/45 px-3 py-2 text-[13px] font-medium text-cm-ink outline-none focus:border-cm-green focus:bg-white"
            />
          </label>
        </div>

        <footer className="shrink-0 border-t border-cm-line bg-[#fbf9f5] px-5 pb-[calc(16px+env(safe-area-inset-bottom))] pt-3.5 sm:pb-5">
          <div className="mb-1.5 flex items-baseline justify-between">
            <span className="text-[14.5px] font-semibold text-cm-ink-soft">Total amount</span>
            <strong className="text-2xl font-extrabold tabular-nums tracking-[-0.025em] text-cm-forest">
              {formatMoney(total)}
            </strong>
          </div>
          <p className="m-0 mb-3.5 flex items-center gap-1.5 text-xs text-cm-muted">
            <Receipt size={14} className="shrink-0" />
            {contextLabel || 'Pay at the counter or share your order ID with staff.'}
          </p>

          <div className="grid grid-cols-[auto_1fr] gap-2.5">
            <button
              type="button"
              onClick={onCancel}
              disabled={submitting}
              className="inline-flex min-h-12 items-center justify-center rounded-[13px] border border-cm-line-strong bg-white px-[18px] font-bold text-cm-ink transition hover:bg-cm-surface-warm"
            >
              Back
            </button>
            <button
              type="button"
              onClick={() => onConfirm(note)}
              disabled={submitting || items.length === 0}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-[13px] border-0 bg-gradient-to-br from-cm-forest to-cm-green px-5 font-bold text-[#fffdf8] shadow-[0_6px_18px_rgba(21,62,45,0.24)] transition enabled:hover:brightness-105"
            >
              {submitting ? (
                <>
                  <Loader2 size={17} className="animate-spin" />
                  Placing order…
                </>
              ) : (
                isAddition ? 'Confirm Addition' : 'Confirm Order'
              )}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
