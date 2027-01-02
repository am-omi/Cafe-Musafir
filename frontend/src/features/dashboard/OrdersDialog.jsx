import { useCallback, useEffect } from 'react';
import { ClipboardList, Table2, X } from 'lucide-react';
import { getOrders } from '../../api/orders';
import ErrorMessage from '../../components/ErrorMessage';
import { useFetch } from '../../hooks/useFetch';
import { formatMoney, formatTime } from '../../utils/format';

const STATUS_BADGE = {
  pending: 'border-[#e4adae] bg-[#ede5e5] text-[#7e1315]',
  preparing: 'border-[#eabebf] bg-[#eee6e6] text-[#961618]',
  ready: 'border-[#e3bfc0] bg-[#ece3e3] text-[#621819]',
  delivered: 'border-[#d7b7b8] bg-cm-green-soft text-cm-forest',
  cancelled: 'border-[#dfd1d1] bg-[#f4efef] text-[#9b2628]',
};

export default function OrdersDialog({ title, filters, onClose }) {
  const fetchOrders = useCallback(() => getOrders(filters), [filters]);
  const { data: orders, error, loading } = useFetch(fetchOrders, 'Could not load orders.');

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  return (
    <div
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="orders-dialog-title"
      className="fixed inset-0 z-[100] grid animate-cm-fade-in place-items-center bg-[#1d0c0c]/50 p-4 font-sans backdrop-blur-[4px]"
    >
      <section className="flex max-h-[84vh] w-full max-w-[820px] animate-cm-pop flex-col overflow-hidden rounded-2xl border border-cm-line bg-white shadow-[0_24px_70px_rgba(31,14,14,0.28)]">
        <header className="flex shrink-0 items-start justify-between gap-4 border-b border-cm-line bg-cm-canvas/55 px-6 py-4">
          <div>
            <p className="m-0 text-[11px] font-extrabold uppercase tracking-[0.1em] text-cm-green">
              Order details
            </p>
            <h2
              id="orders-dialog-title"
              className="m-0 mt-0.5 flex items-center gap-2 font-display text-[22px] font-bold tracking-[-0.02em] text-cm-ink"
            >
              {title}
              {orders && (
                <span className="rounded-full bg-cm-green-soft px-2.5 py-0.5 font-sans text-xs font-bold tabular-nums text-cm-forest">
                  {orders.length}
                </span>
              )}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-cm-line bg-white text-cm-muted transition hover:bg-cm-surface-warm hover:text-cm-ink"
          >
            <X size={18} />
          </button>
        </header>

        <div className="flex-1 overflow-auto">
          <ErrorMessage>{error}</ErrorMessage>

          {loading ? (
            <div className="divide-y divide-cm-line/60 px-6 py-2">
              {[0, 1, 2, 3].map((row) => (
                <div key={row} className="flex items-center gap-4 py-3.5">
                  <div className="cm-shimmer h-4 w-24 rounded-md" />
                  <div className="cm-shimmer h-4 w-16 rounded-md" />
                  <div className="cm-shimmer ml-auto h-4 w-20 rounded-md" />
                  <div className="cm-shimmer h-6 w-20 rounded-full" />
                </div>
              ))}
            </div>
          ) : orders && orders.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-cm-surface-warm text-cm-muted">
                <ClipboardList size={20} />
              </span>
              <p className="m-0 text-sm font-semibold text-cm-muted">No orders found.</p>
            </div>
          ) : (
            orders && (
              <table className="w-full border-collapse text-left text-[13.5px]">
                <thead className="sticky top-0 z-10 bg-cm-canvas/95 backdrop-blur-sm">
                  <tr className="border-b border-cm-line text-[11px] font-bold uppercase tracking-[0.07em] text-cm-muted">
                    <th className="py-3 pl-6 pr-3">Token No.</th>
                    <th className="px-3 py-3">Table</th>
                    <th className="px-3 py-3 text-right">Total</th>
                    <th className="px-3 py-3 text-right">Paid</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="py-3 pl-3 pr-6 text-right">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cm-line/65">
                  {orders.map((order) => (
                    <tr key={order._id} className="transition-colors hover:bg-cm-canvas/60">
                      <td className="whitespace-nowrap py-3 pl-6 pr-3 font-bold text-cm-forest">
                        {order.tokenNumber}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-cm-ink-soft">
                        <span className="inline-flex items-center gap-1 rounded-full border border-cm-line bg-cm-canvas px-2 py-0.5 text-[11.5px] font-semibold">
                          <Table2 size={11} />
                          {order.tableNumber ? `Table ${order.tableNumber}` : 'Walk-in'}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-right font-extrabold tabular-nums text-cm-ink">
                        {formatMoney(order.totalAmount)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-right font-semibold tabular-nums text-cm-ink-soft">
                        {formatMoney(order.paidAmount)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold capitalize ${
                            STATUS_BADGE[order.status] || STATUS_BADGE.pending
                          }`}
                        >
                          {order.status}
                        </span>
                      </td>
                      <td className="whitespace-nowrap py-3 pl-3 pr-6 text-right text-xs font-medium tabular-nums text-cm-muted">
                        {formatTime(order.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )
          )}
        </div>
      </section>
    </div>
  );
}
