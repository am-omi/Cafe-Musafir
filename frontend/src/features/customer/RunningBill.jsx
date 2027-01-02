import { useState } from 'react';
import {
  Bell,
  Calendar,
  Check,
  CheckCircle,
  ChevronDown,
  ChevronUp,
  ClipboardCopy,
  Download,
  Loader2,
  X,
  XCircle,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import Brand from '../../components/Brand';
import OrderNotes from '../../components/OrderNotes';
import { formatMoney, getOrderTableName } from '../../utils/format';
import { downloadOrderReceiptPng } from './receiptImage';

const STATUS_STEPS = [
  { key: 'pending', label: 'Pending' },
  { key: 'delivered', label: 'Served' },
];

const ITEM_STATUS_LABELS = {
  pending: 'Pending',
  preparing: 'Preparing',
  ready: 'Ready for delivery',
  delivered: 'Served',
  cancelled: 'Cancelled'
};

function formatDateTime(dateString) {
  if (!dateString) return '';
  const date = new Date(dateString);
  return date.toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function StatusBadge({ order }) {
  if (order.paymentStatus === 'paid') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#ece3e3] px-2.5 py-0.5 text-[11.5px] font-bold text-[#621819]">
        <CheckCircle size={13} /> Paid
      </span>
    );
  }
  if (order.status === 'cancelled') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#f4efef] px-2.5 py-0.5 text-[11.5px] font-bold text-[#9b2628]">
        <XCircle size={13} /> Cancelled
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ede5e5] px-2.5 py-0.5 text-[11.5px] font-bold text-[#7e1315]">
      <span className="h-1.5 w-1.5 rounded-full bg-[#d11f22]" aria-hidden="true" />
      Unpaid · {formatMoney(order.remainingAmount ?? order.totalAmount)}
    </span>
  );
}

function OrderProgress({ status }) {
  const activeIndex = status === 'delivered' ? 1 : 0;

  return (
    <div className="mt-3 rounded-xl border border-cm-line bg-cm-canvas/70 px-3 py-2.5" aria-label={`Order status: ${STATUS_STEPS[activeIndex].label}`}>
      <div className="grid grid-cols-2 gap-1">
        {STATUS_STEPS.map((step, index) => {
          const isDone = index <= activeIndex;
          const isCurrent = index === activeIndex;
          return (
            <div key={step.key} className="flex flex-col items-center gap-1.5">
              <div className="relative flex w-full items-center justify-center">
                {index > 0 && (
                  <span
                    className={`absolute left-0 right-1/2 top-1/2 h-[2px] -translate-y-1/2 rounded-full ${
                      index <= activeIndex ? 'bg-cm-green' : 'bg-cm-line-strong'
                    }`}
                    aria-hidden="true"
                  />
                )}
                {index < STATUS_STEPS.length - 1 && (
                  <span
                    className={`absolute left-1/2 right-0 top-1/2 h-[2px] -translate-y-1/2 rounded-full ${
                      index < activeIndex ? 'bg-cm-green' : 'bg-cm-line-strong'
                    }`}
                    aria-hidden="true"
                  />
                )}
                <span
                  className={`relative z-10 grid h-5 w-5 place-items-center rounded-full border-2 text-[10px] transition ${
                    isCurrent
                      ? 'border-cm-forest bg-cm-forest text-white shadow-[0_0_0_3px_rgba(99,35,36,0.18)]'
                      : isDone
                        ? 'border-cm-green bg-cm-green text-white'
                        : 'border-cm-line-strong bg-white text-transparent'
                  }`}
                >
                  {isDone && <Check size={11} strokeWidth={3} />}
                </span>
              </div>
              <span
                className={`text-[10.5px] leading-none ${
                  isCurrent
                    ? 'font-extrabold text-cm-forest'
                    : isDone
                      ? 'font-semibold text-cm-ink-soft'
                      : 'font-medium text-cm-muted'
                }`}
              >
                {step.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function RunningBill({ order, notification, onStartNewOrder, onAddNote }) {
  const [copied, setCopied] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [dismissedNote, setDismissedNote] = useState('');

  const copyOrderId = async () => {
    try {
      await navigator.clipboard.writeText(order.tokenNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API not available
    }
  };

  const handleDownloadReceipt = async () => {
    if (downloading) return;
    setDownloading(true);
    try {
      await downloadOrderReceiptPng(order);
      setDownloaded(true);
      setTimeout(() => setDownloaded(false), 2200);
    } catch {
      if (order.customerReference) {
        const link = document.createElement('a');
        link.href = `/api/orders/${order.customerReference}/token.png`;
        link.download = `${order.tokenNumber || 'receipt'}.png`;
        document.body.appendChild(link);
        link.click();
        link.remove();
      }
    } finally {
      setDownloading(false);
    }
  };

  const isClosed = order.orderStatus === 'closed';
  const isPaid = order.paymentStatus === 'paid';
  const isCancelled = order.status === 'cancelled';
  const showDetails = isClosed || expanded;
  const visibleNotification = notification && notification !== dismissedNote ? notification : '';

  return (
    <section
      className={`bg-cm-canvas font-sans text-cm-ink ${
        isClosed
          ? 'flex min-h-dvh flex-col items-center justify-center px-4 pb-[calc(32px+env(safe-area-inset-bottom))] pt-7'
          : 'px-4 pb-2 pt-3 sm:px-6 sm:pb-2.5 sm:pt-4'
      }`}
    >
      {visibleNotification && (
        <div
          className="fixed left-1/2 top-[max(12px,env(safe-area-inset-top))] z-60 flex w-[min(500px,calc(100%-24px))] -translate-x-1/2 animate-cm-slide-down items-center gap-2.5 rounded-2xl border border-[#dc9899] bg-[#f3eeee] py-2.5 pl-3.5 pr-2 text-[13.5px] font-semibold text-[#5e1b1c] shadow-[0_12px_32px_rgba(74,25,26,0.18)]"
          role="status"
          aria-live="polite"
        >
          <Bell size={17} className="shrink-0 text-[#b02426]" />
          <span className="flex-1 leading-snug">{visibleNotification}</span>
          <button
            type="button"
            onClick={() => setDismissedNote(notification)}
            aria-label="Dismiss notification"
            className="grid h-7 w-7 shrink-0 place-items-center rounded-full border-0 bg-[#dfd2d2]/70 text-[#6e1f20] transition hover:bg-[#e1a5a6]"
          >
            <X size={14} />
          </button>
        </div>
      )}

      <div
        className={`mx-auto overflow-hidden rounded-[20px] border border-cm-line bg-white shadow-cm-card ${
          isClosed ? 'w-full max-w-[440px]' : 'max-w-[1148px]'
        }`}
      >
        <div
          className="h-[5px] bg-gradient-to-r from-cm-forest via-cm-green to-cm-gold"
          aria-hidden="true"
        />
        <div className={isClosed ? 'px-[22px] pb-6 pt-[26px] text-center' : 'px-4 py-3.5 sm:px-5 sm:py-4'}>
          <header className={`flex flex-col gap-2.5 ${isClosed ? 'items-center' : ''}`}>
            {/* Top bar: Brand + Bill toggle on one clean line */}
            <div className={`flex items-center gap-2 ${isClosed ? 'justify-center' : 'justify-between'}`}>
              <Brand variant="customer" compact />
              {!isClosed && (
                <button
                  type="button"
                  onClick={() => setExpanded((prev) => !prev)}
                  aria-expanded={expanded}
                  className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-cm-line bg-cm-canvas px-2.5 py-1.5 text-[12px] font-bold text-cm-forest transition hover:border-cm-line-strong hover:bg-cm-surface-warm sm:px-3 sm:text-[12.5px]"
                >
                  {expanded ? (
                    <>Hide bill <ChevronUp size={14} /></>
                  ) : (
                    <>View bill · {formatMoney(order.totalAmount)} <ChevronDown size={14} /></>
                  )}
                </button>
              )}
            </div>

            {/* Token ID + status + actions */}
            <div
              className={`flex flex-col gap-2 sm:flex-row sm:items-center ${
                isClosed ? 'items-center sm:flex-col' : 'sm:justify-between'
              }`}
            >
              <div className={`flex flex-wrap items-center gap-2 ${isClosed ? 'justify-center' : ''}`}>
                <h2 className="m-0 font-display text-[25px] font-bold leading-none tracking-[-0.02em] text-cm-forest sm:text-[27px]">
                  {order.tokenNumber}
                </h2>
                <StatusBadge order={order} />
              </div>

              <div className={`flex items-center gap-2 ${isClosed ? 'justify-center' : ''}`}>
                <button
                  type="button"
                  onClick={copyOrderId}
                  aria-label="Copy order ID"
                  className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-3 py-1 text-[12.5px] font-bold transition ${
                    copied
                      ? 'border-[#d7b7b8] bg-cm-green-soft text-cm-forest'
                      : 'border-cm-line bg-cm-canvas text-cm-ink-soft hover:bg-cm-surface-warm hover:text-cm-forest'
                  }`}
                >
                  {copied ? <Check size={14} /> : <ClipboardCopy size={14} />}
                  {copied ? 'Copied' : 'Copy ID'}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadReceipt}
                  disabled={downloading}
                  aria-label="Download bill receipt"
                  className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-3 py-1 text-[12.5px] font-bold transition ${
                    downloaded
                      ? 'border-[#d7b7b8] bg-cm-green-soft text-cm-forest'
                      : 'border-[#e0cccc] bg-cm-green-soft/80 text-cm-forest hover:bg-cm-green-soft'
                  }`}
                >
                  {downloading ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : downloaded ? (
                    <Check size={14} />
                  ) : (
                    <Download size={14} />
                  )}
                  {downloading ? 'Saving…' : downloaded ? 'Saved' : 'Receipt'}
                </button>
              </div>
            </div>

            <div className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-cm-muted ${isClosed ? 'justify-center' : ''}`}>
              {(order.tableName || order.tableNumber) && (
                <span className="font-semibold text-cm-ink-soft">{getOrderTableName(order)}</span>
              )}
              <span className="inline-flex items-center gap-1.5">
                <Calendar size={12.5} />
                Ordered {formatDateTime(order.createdAt)}
              </span>
              {!isClosed && (
                <span>
                  · {order.items.reduce((sum, item) => sum + item.quantity, 0)} items
                </span>
              )}
            </div>
          </header>

          {!isClosed && !isCancelled && <OrderProgress status={order.status} />}

          {!isCancelled && (
            <section className="mt-3 rounded-xl border border-cm-line bg-white px-3.5 py-3 text-left" aria-live="polite">
              <h3 className="m-0 mb-2 text-[13px] font-extrabold text-cm-forest">Food progress</h3>
              <div className="grid gap-2">
                {order.items.map((item) => {
                  const status = item.status || 'pending';
                  return (
                    <div key={`${item.product}-${item.price}`} className="flex items-center justify-between gap-3 text-[13px]">
                      <span className="font-semibold text-cm-ink">{item.name} × {item.quantity}</span>
                      <span className={`item-fulfillment item-fulfillment-${status}`}>
                        {ITEM_STATUS_LABELS[status] || status}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {(order.notes?.length > 0 || !isClosed) && (
            <div className="mt-3 text-left">
              <OrderNotes notes={order.notes} onSubmit={!isClosed && !isCancelled ? onAddNote : undefined} disabled={isClosed || isCancelled} />
            </div>
          )}

          {showDetails && (
            <>
              <div className="my-3.5 border-y border-dashed border-cm-line-strong py-3 text-left">
                {order.items.map((item) => (
                  <div
                    key={`${item.product}-${item.price}`}
                    className="flex items-center gap-2 py-1.5 text-sm"
                  >
                    <span className={`flex-1 font-semibold ${item.status === 'cancelled' ? 'text-cm-muted line-through' : 'text-cm-ink'}`}>
                      {item.name}
                    </span>
                    <span className="text-[13px] font-semibold tabular-nums text-cm-muted">
                      × {item.quantity}
                    </span>
                    {item.status === 'cancelled' ? (
                      <span className="text-[11px] font-bold text-[#9b2628]">Cancelled</span>
                    ) : (
                      <span className="min-w-[68px] text-right font-bold tabular-nums text-cm-forest">
                        {formatMoney(item.subtotal)}
                      </span>
                    )}
                  </div>
                ))}
              </div>

              <div className="flex items-baseline justify-between text-[17px] text-cm-forest">
                <span className="font-semibold text-cm-ink-soft">Total</span>
                <strong className="text-[21px] font-extrabold tabular-nums">
                  {formatMoney(order.totalAmount)}
                </strong>
              </div>

              {!isClosed && (
                <p className="m-0 mt-3 rounded-xl border border-cm-line bg-cm-canvas px-3 py-2.5 text-[12.5px] leading-[1.45] text-cm-ink-soft">
                  Tell the staff your Token No. <strong className="text-cm-forest">{order.tokenNumber}</strong> to pay.
                  You can add more items from the menu below.
                </p>
              )}
            </>
          )}

          {isPaid && (
            <div className="mb-1 mt-[18px] flex flex-col items-center gap-1.5 rounded-[14px] border border-[#e3bfc0] bg-[#eee7e7] p-[18px] text-[#621819]">
              <CheckCircle size={30} />
              <p className="m-0 text-[17px] font-bold">Payment Confirmed!</p>
              <p className="m-0 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#5e292a]">
                <Calendar size={13} />
                {formatDateTime(order.paymentTimestamp || order.closedAt || order.updatedAt)}
              </p>
            </div>
          )}

          {isClosed && (
            <div className="mt-[18px] flex flex-col gap-2.5">
              {onStartNewOrder && (
                <button
                  type="button"
                  onClick={onStartNewOrder}
                  className="inline-flex min-h-[46px] w-full items-center justify-center rounded-xl border-0 bg-gradient-to-br from-cm-forest to-cm-green px-4 font-bold text-[#fffdf8] shadow-[0_4px_14px_rgba(62,21,22,0.22)] transition hover:brightness-105"
                >
                  Start new order
                </button>
              )}
              <Link
                to="/review"
                className="inline-flex min-h-[46px] w-full items-center justify-center rounded-xl border border-cm-line-strong bg-cm-canvas px-4 font-bold text-cm-ink no-underline transition hover:bg-cm-surface-warm"
              >
                Leave feedback
              </Link>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
