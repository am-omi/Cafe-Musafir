import { useState } from 'react';
import {
  ArrowRight,
  Bell,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Flame,
  Sparkles,
  Table2,
  WalletCards,
} from 'lucide-react';
import { ORDER_STATUSES } from '../../constants/orders';
import { capitalize, formatMoney, formatTime } from '../../utils/format';

const STATUS_STYLE = {
  pending: {
    stripe: 'bg-[#d4971c]',
    border: 'border-[#ebdcb7]',
    badge: 'bg-[#fef3d4] text-[#825c0f] border-[#ecd7a4]',
  },
  preparing: {
    stripe: 'bg-[#e07a1a]',
    border: 'border-[#f3d1ad]',
    badge: 'bg-[#ffedd5] text-[#9a3412] border-[#fed7aa]',
  },
  ready: {
    stripe: 'bg-[#1f8a4c]',
    border: 'border-[#b4dfc4] ring-1 ring-[#1f8a4c]/15',
    badge: 'bg-[#ddf2e5] text-[#186237] border-[#bfe3cb]',
  },
  delivered: {
    stripe: 'bg-cm-forest',
    border: 'border-cm-line',
    badge: 'bg-cm-green-soft text-cm-forest border-[#b7d7c3]',
  },
  cancelled: {
    stripe: 'bg-[#b5473e]',
    border: 'border-cm-line',
    badge: 'bg-[#fde9e6] text-[#9b2e26] border-[#f2c4be]',
  },
};

const NEXT_STEP = {
  pending: {
    status: 'preparing',
    label: 'Start preparing',
    Icon: Flame,
    className:
      'border-[#fed7aa] bg-[#fff4e5] text-[#9a3412] hover:border-[#f59e0b] hover:bg-[#ffedd5]',
  },
  preparing: {
    status: 'ready',
    label: 'Mark ready',
    Icon: Sparkles,
    className:
      'border-[#bfe3cb] bg-[#e9f7ee] text-[#186237] hover:border-[#22a05a] hover:bg-[#ddf2e5]',
  },
  ready: {
    status: 'delivered',
    label: 'Mark served',
    Icon: Check,
    className:
      'border-[#b7d7c3] bg-cm-green-soft text-cm-forest hover:border-cm-green hover:bg-[#d7ebde]',
  },
};

function getOrderAge(createdAt, now) {
  if (!createdAt) return { label: '', tone: 'normal' };
  const diffMin = Math.max(0, Math.floor((now - new Date(createdAt).getTime()) / 60000));
  if (diffMin < 1) return { label: 'Just now', tone: 'fresh' };
  if (diffMin < 10) return { label: `${diffMin}m ago`, tone: 'normal' };
  if (diffMin < 20) return { label: `${diffMin}m ago`, tone: 'warm' };
  if (diffMin < 60) return { label: `${diffMin}m ago`, tone: 'urgent' };
  const hours = Math.floor(diffMin / 60);
  return { label: `${hours}h ${diffMin % 60}m`, tone: 'urgent' };
}

const AGE_BADGE = {
  fresh: 'bg-[#e9f7ee] text-[#186237]',
  normal: 'bg-cm-canvas text-cm-muted',
  warm: 'bg-[#fef3d4] text-[#825c0f]',
  urgent: 'bg-[#fde9e6] text-[#9b2e26] font-bold',
};

function PaymentBadge({ order }) {
  if (order.paymentStatus === 'paid') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-[#bfe3cb] bg-[#ddf2e5] px-2 py-0.5 text-[11px] font-bold text-[#186237]">
        Paid
      </span>
    );
  }
  if (order.paymentStatus === 'partially_paid') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-[#ecd7a4] bg-[#fef3d4] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[#825c0f]">
        {formatMoney(order.paidAmount)} paid
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-[#f2c4be] bg-[#fff1ee] px-2 py-0.5 text-[11px] font-bold text-[#9b2e26]">
      Unpaid
    </span>
  );
}

export default function OrderCard({
  order,
  now,
  onPayment,
  onMarkPaid,
  onNotify,
  onStatusChange,
}) {
  const [copied, setCopied] = useState(false);

  const canMarkPaid = order.paymentStatus !== 'paid' && order.status !== 'cancelled';
  const style = STATUS_STYLE[order.status] || STATUS_STYLE.pending;
  const itemCount = order.items.reduce((sum, item) => sum + (item.quantity || 0), 0);
  const nextStep = NEXT_STEP[order.status];
  const isOpen = order.status !== 'delivered' && order.status !== 'cancelled';
  const age = isOpen ? getOrderAge(order.createdAt, now) : null;

  const copyToken = async () => {
    try {
      await navigator.clipboard.writeText(order.tokenNumber);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <article
      className={`group flex flex-col overflow-hidden rounded-2xl border bg-white font-sans shadow-cm-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-cm-hover ${
        style.border
      } ${order.status === 'cancelled' ? 'opacity-70' : ''}`}
    >
      {/* Status accent top bar */}
      <div className={`h-1.5 w-full ${style.stripe}`} aria-hidden="true" />

      {/* Header */}
      <header className="flex flex-wrap items-start justify-between gap-2 px-4 pb-2.5 pt-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={copyToken}
              title="Click to copy order ID"
              className="inline-flex items-center gap-1.5 border-0 bg-transparent p-0 font-display text-[20px] font-bold leading-none tracking-[-0.02em] text-cm-forest transition hover:text-cm-green"
            >
              <span>{order.tokenNumber}</span>
              {copied ? (
                <Check size={13} className="text-[#1f8a4c]" />
              ) : (
                <Copy size={12} className="opacity-0 transition group-hover:opacity-60" />
              )}
            </button>
            <span className="inline-flex items-center gap-1 rounded-full border border-cm-line bg-cm-canvas px-2 py-0.5 text-[11px] font-semibold text-cm-ink-soft">
              <Table2 size={11} />
              {order.tableNumber ? `Table ${order.tableNumber}` : 'Walk-in'}
            </span>
          </div>

          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11.5px] font-medium text-cm-muted">
            <span className="inline-flex items-center gap-1">
              <Clock size={11.5} />
              {formatTime(order.createdAt)}
            </span>
            <span>·</span>
            <span>{itemCount} {itemCount === 1 ? 'item' : 'items'}</span>
            {age && (
              <span className={`rounded-full px-1.5 py-px text-[10.5px] font-semibold tabular-nums ${AGE_BADGE[age.tone]}`}>
                {age.label}
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <PaymentBadge order={order} />
          <span
            className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-bold capitalize ${style.badge}`}
          >
            {order.status}
          </span>
        </div>
      </header>

      {/* Receipt Items */}
      <div className="mx-4 flex-1 border-y border-dashed border-cm-line-strong py-2.5">
        <div className="flex flex-col gap-1.5">
          {order.items.map((item, index) => (
            <div
              key={`${item.name}-${index}`}
              className="flex items-center justify-between gap-2.5 text-[13px]"
            >
              <span className="flex min-w-0 items-center gap-2 text-cm-ink">
                <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-md bg-cm-canvas px-1 text-[11px] font-extrabold tabular-nums text-cm-forest">
                  {item.quantity}×
                </span>
                <span className="truncate font-semibold">{item.name}</span>
              </span>
              <strong className="shrink-0 font-bold tabular-nums text-cm-ink-soft">
                {formatMoney(item.subtotal)}
              </strong>
            </div>
          ))}
        </div>
      </div>

      {/* Quick one-tap progression strip */}
      {nextStep && (
        <div className="px-4 pt-2.5">
          <button
            type="button"
            onClick={() => onStatusChange(order, nextStep.status)}
            className={`flex min-h-8 w-full items-center justify-between rounded-xl border px-3 text-[12px] font-bold transition active:scale-[0.98] ${nextStep.className}`}
          >
            <span className="inline-flex items-center gap-1.5">
              <nextStep.Icon size={13} />
              {nextStep.label}
            </span>
            <ArrowRight size={13} />
          </button>
        </div>
      )}

      {/* Footer Totals & Actions */}
      <footer className="flex flex-col gap-2.5 px-4 pb-3.5 pt-2.5">
        <div className="flex items-baseline justify-between gap-2">
          <div className="flex items-baseline gap-2">
            <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-cm-muted">
              Total
            </span>
            <strong className="text-[19px] font-extrabold tabular-nums tracking-[-0.02em] text-cm-forest">
              {formatMoney(order.totalAmount)}
            </strong>
          </div>
          {order.remainingAmount > 0 && order.status !== 'cancelled' && (
            <span className="rounded-full bg-[#fff1ee] px-2.5 py-0.5 text-[11.5px] font-bold tabular-nums text-[#9b2e26]">
              Due {formatMoney(order.remainingAmount)}
            </span>
          )}
        </div>

        <div className="flex flex-col gap-2">
          {canMarkPaid ? (
            <>
              <div className="grid grid-cols-[1fr_auto] gap-2">
                <button
                  type="button"
                  onClick={() => onMarkPaid(order)}
                  className="inline-flex min-h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border-0 bg-gradient-to-br from-cm-forest to-cm-green px-3 text-[12.5px] font-bold text-[#fffdf8] shadow-[0_3px_10px_rgba(21,62,45,0.18)] transition hover:brightness-105 active:scale-[0.98]"
                >
                  <CheckCircle2 size={14} />
                  Mark paid
                </button>
                <select
                  aria-label="Order status"
                  value={order.status}
                  onChange={(event) => onStatusChange(order, event.target.value)}
                  className="min-h-9 w-[112px] rounded-xl border border-cm-line bg-cm-canvas/70 px-2.5 text-[12px] font-bold text-cm-ink outline-none transition focus:border-cm-green focus:bg-white"
                >
                  {ORDER_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {capitalize(status)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onPayment(order)}
                  className="inline-flex min-h-8.5 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-cm-line bg-white px-2.5 text-[12px] font-bold text-cm-ink-soft transition hover:border-cm-line-strong hover:bg-cm-canvas hover:text-cm-forest"
                >
                  <WalletCards size={13} />
                  Payment
                </button>
                <button
                  type="button"
                  onClick={() => onNotify(order)}
                  className="inline-flex min-h-8.5 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-cm-line bg-white px-2.5 text-[12px] font-bold text-cm-ink-soft transition hover:border-cm-line-strong hover:bg-cm-canvas hover:text-cm-forest"
                >
                  <Bell size={13} />
                  Notify
                </button>
              </div>
            </>
          ) : (
            <div className="grid grid-cols-[1fr_1fr_auto] gap-2">
              <button
                type="button"
                onClick={() => onPayment(order)}
                className="inline-flex min-h-9 items-center justify-center gap-1 whitespace-nowrap rounded-xl border border-cm-line bg-white px-2 text-[12px] font-bold text-cm-ink-soft transition hover:border-cm-line-strong hover:bg-cm-canvas hover:text-cm-forest"
              >
                <WalletCards size={13} />
                Payment
              </button>
              <button
                type="button"
                onClick={() => onNotify(order)}
                className="inline-flex min-h-9 items-center justify-center gap-1 whitespace-nowrap rounded-xl border border-cm-line bg-white px-2 text-[12px] font-bold text-cm-ink-soft transition hover:border-cm-line-strong hover:bg-cm-canvas hover:text-cm-forest"
              >
                <Bell size={13} />
                Notify
              </button>
              <select
                aria-label="Order status"
                value={order.status}
                onChange={(event) => onStatusChange(order, event.target.value)}
                className="min-h-9 rounded-xl border border-cm-line bg-cm-canvas/70 px-2 text-[12px] font-bold text-cm-ink outline-none transition focus:border-cm-green focus:bg-white"
              >
                {ORDER_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {capitalize(status)}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </footer>
    </article>
  );
}
