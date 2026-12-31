import { useEffect, useState } from 'react';
import { Bell, CheckCircle2, Loader2, WalletCards, X, XCircle } from 'lucide-react';
import { formatMoney } from '../../utils/format';

const QUICK_MESSAGES = [
  'Your order is ready for pickup!',
  'Your order is being prepared now.',
  'Please visit the counter to pay.',
];

export default function OrderActionModal({ modal, onClose, onConfirm }) {
  const { type, order, nextStatus } = modal;
  const [amount, setAmount] = useState(String(order.remainingAmount ?? order.totalAmount ?? ''));
  const [method, setMethod] = useState('cash');
  const [message, setMessage] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape' && !submitting) onClose();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose, submitting]);

  const submit = async (event) => {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      const ok = await onConfirm({
        amount: Number(amount),
        method,
        message: message.trim(),
        reason: reason.trim(),
        nextStatus,
      });
      if (ok) onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const config = {
    markPaid: {
      eyebrow: 'Confirm cash payment',
      title: `Mark ${order.tokenNumber} as paid`,
      Icon: CheckCircle2,
      iconBg: 'bg-[#ddf2e5] text-[#186237]',
      cta: `Confirm ${formatMoney(order.remainingAmount)}`,
      ctaClass: 'from-cm-forest to-cm-green text-[#fffdf8]',
      disabled: false,
    },
    payment: {
      eyebrow: 'Record payment',
      title: `Payment for ${order.tokenNumber}`,
      Icon: WalletCards,
      iconBg: 'bg-cm-green-soft text-cm-forest',
      cta: 'Save payment',
      ctaClass: 'from-cm-forest to-cm-green text-[#fffdf8]',
      disabled: !amount || Number(amount) <= 0,
    },
    notify: {
      eyebrow: 'Customer alert',
      title: `Notify ${order.tokenNumber}`,
      Icon: Bell,
      iconBg: 'bg-[#fef3d4] text-[#825c0f]',
      cta: 'Send notification',
      ctaClass: 'from-cm-forest to-cm-green text-[#fffdf8]',
      disabled: !message.trim(),
    },
    cancel: {
      eyebrow: 'Cancel order',
      title: `Cancel ${order.tokenNumber}`,
      Icon: XCircle,
      iconBg: 'bg-[#fde9e6] text-[#9b2e26]',
      cta: 'Cancel order',
      ctaClass: 'from-[#a93830] to-[#b5473e] text-white',
      disabled: !reason.trim(),
    },
  }[type];

  const { Icon } = config;
  const inputClass =
    'min-h-10 w-full rounded-xl border border-cm-line bg-cm-canvas/45 px-3 py-2 text-[14px] font-medium text-cm-ink outline-none transition placeholder:font-normal placeholder:text-[#9c968a] focus:border-cm-green focus:bg-white focus:shadow-[0_0_0_3px_rgba(35,99,71,0.11)]';

  return (
    <div
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !submitting) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-action-title"
      className="fixed inset-0 z-[100] grid animate-cm-fade-in place-items-center bg-[#0f1a14]/50 p-4 font-sans backdrop-blur-[4px]"
    >
      <form
        onSubmit={submit}
        className="w-full max-w-[440px] animate-cm-pop overflow-hidden rounded-2xl border border-cm-line bg-white shadow-[0_24px_70px_rgba(15,30,21,0.28)]"
      >
        <div className="flex items-start justify-between gap-3 border-b border-cm-line bg-cm-canvas/55 px-5 py-4">
          <div className="flex items-center gap-3">
            <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${config.iconBg}`}>
              <Icon size={20} />
            </span>
            <div>
              <p className="m-0 text-[10.5px] font-extrabold uppercase tracking-[0.09em] text-cm-muted">
                {config.eyebrow}
              </p>
              <h2
                id="order-action-title"
                className="m-0 mt-0.5 font-display text-[19px] font-bold leading-tight text-cm-ink"
              >
                {config.title}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close dialog"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-cm-line bg-white text-cm-muted transition hover:bg-cm-surface-warm hover:text-cm-ink"
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex flex-col gap-3.5 px-5 py-5">
          {type === 'markPaid' && (
            <div className="rounded-xl border border-cm-line bg-cm-canvas/60 px-4 py-3.5">
              <p className="m-0 text-[13px] text-cm-ink-soft">
                This will confirm full cash payment and close the customer’s active session.
              </p>
              <div className="mt-3 flex items-baseline justify-between border-t border-dashed border-cm-line-strong pt-2.5">
                <span className="text-[12.5px] font-semibold text-cm-muted">Amount due</span>
                <strong className="text-[22px] font-extrabold tabular-nums text-cm-forest">
                  {formatMoney(order.remainingAmount)}
                </strong>
              </div>
            </div>
          )}

          {type === 'payment' && (
            <>
              <label className="grid gap-1.5 text-[12px] font-bold text-cm-ink-soft">
                <span className="flex items-center justify-between">
                  <span>Payment amount</span>
                  <button
                    type="button"
                    onClick={() => setAmount(String(order.remainingAmount))}
                    className="border-0 bg-transparent p-0 text-[11.5px] font-bold text-cm-green hover:underline"
                  >
                    Full due ({formatMoney(order.remainingAmount)})
                  </button>
                </span>
                <div className="relative flex items-center">
                  <span className="pointer-events-none absolute left-3 text-sm font-bold text-cm-muted">
                    ৳
                  </span>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    value={amount}
                    onChange={(event) => setAmount(event.target.value)}
                    className={`${inputClass} pl-7 tabular-nums`}
                    autoFocus
                    required
                  />
                </div>
              </label>

              <label className="grid gap-1.5 text-[12px] font-bold text-cm-ink-soft">
                <span>Payment method</span>
                <select
                  value={method}
                  onChange={(event) => setMethod(event.target.value)}
                  className={inputClass}
                >
                  <option value="cash">Cash</option>
                  <option value="bkash">bKash</option>
                  <option value="nagad">Nagad</option>
                  <option value="card">Card</option>
                </select>
              </label>
            </>
          )}

          {type === 'notify' && (
            <>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_MESSAGES.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setMessage(preset)}
                    className="rounded-full border border-cm-line bg-cm-canvas px-2.5 py-1 text-[11.5px] font-semibold text-cm-ink-soft transition hover:border-cm-green hover:bg-cm-green-soft hover:text-cm-forest"
                  >
                    {preset}
                  </button>
                ))}
              </div>
              <label className="grid gap-1.5 text-[12px] font-bold text-cm-ink-soft">
                <span>Message to customer</span>
                <textarea
                  rows={3}
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  placeholder="Write a short live update…"
                  className={`${inputClass} resize-y leading-snug`}
                  autoFocus
                  required
                />
              </label>
            </>
          )}

          {type === 'cancel' && (
            <label className="grid gap-1.5 text-[12px] font-bold text-cm-ink-soft">
              <span>Cancellation reason <span className="text-[#b5473e]">*</span></span>
              <textarea
                rows={3}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder="e.g. Customer changed mind, item out of stock…"
                className={`${inputClass} resize-y leading-snug`}
                autoFocus
                required
              />
            </label>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-cm-line bg-cm-canvas/45 px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="inline-flex min-h-10 items-center justify-center rounded-xl border border-cm-line-strong bg-white px-4 text-[13px] font-bold text-cm-ink transition hover:bg-cm-surface-warm"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting || config.disabled}
            className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border-0 bg-gradient-to-br px-4 text-[13px] font-bold shadow-[0_4px_12px_rgba(21,62,45,0.18)] transition enabled:hover:brightness-105 ${config.ctaClass}`}
          >
            {submitting && <Loader2 size={15} className="animate-spin" />}
            {config.cta}
          </button>
        </div>
      </form>
    </div>
  );
}
