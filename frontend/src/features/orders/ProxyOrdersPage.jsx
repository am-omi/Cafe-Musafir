import { ClipboardPlus, RefreshCw, UtensilsCrossed } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getProxyOrders } from '../../api/orders';
import ErrorMessage from '../../components/ErrorMessage';
import { useFetch } from '../../hooks/useFetch';
import { formatDateTime, formatMoney } from '../../utils/format';

export default function ProxyOrdersPage() {
  const orders = useFetch(getProxyOrders, 'Could not load proxy orders.');

  return (
    <main className="mx-auto max-w-[1440px] px-5 pb-10 pt-5 font-sans text-cm-ink lg:px-7">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="m-0 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.12em] text-cm-green">
            <ClipboardPlus size={14} /> Admin · Walk-in service
          </p>
          <h1 className="m-0 mt-1 font-display text-[30px] font-bold leading-tight tracking-[-0.025em]">
            Proxy orders
          </h1>
          <p className="m-0 mt-1 text-[13.5px] text-cm-muted">
            Orders placed for customers who cannot order online. No customer phone or account is needed.
          </p>
        </div>
        <Link
          to="/admin/proxy-orders/menu"
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border-0 bg-cm-forest px-4 text-sm font-bold text-white no-underline transition hover:bg-cm-green"
        >
          <UtensilsCrossed size={16} /> Open menu
        </Link>
      </header>

      <section className="rounded-2xl border border-cm-line bg-white p-4 shadow-cm-card sm:p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="m-0 font-display text-xl font-bold text-cm-forest">Proxy order history</h2>
            <p className="m-0 mt-1 text-sm text-cm-muted">Every admin-created proxy order is saved here.</p>
          </div>
          <button
            type="button"
            onClick={orders.reload}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-cm-line bg-white px-3 text-xs font-bold text-cm-forest"
          >
            <RefreshCw size={13} className={orders.loading ? 'animate-spin' : ''} /> Refresh
          </button>
        </div>
        <ErrorMessage>{orders.error}</ErrorMessage>
        {orders.loading && !orders.data ? (
          <p className="py-6 text-center text-sm text-cm-muted">Loading proxy orders…</p>
        ) : !orders.data?.length ? (
          <p className="rounded-xl bg-cm-canvas px-4 py-8 text-center text-sm text-cm-muted">
            No proxy orders yet. Open the menu to place one.
          </p>
        ) : (
          <ul className="m-0 list-none divide-y divide-cm-line p-0">
            {orders.data.map((order) => (
              <li className="py-4 first:pt-0 last:pb-0" key={order._id}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <strong className="text-base text-cm-forest">Token No. {order.tokenNumber}</strong>
                    <p className="m-0 mt-1 text-xs text-cm-muted">
                      {order.tableName || (order.tableNumber ? `Table ${order.tableNumber}` : 'Walk-in')} · {formatDateTime(order.createdAt)}
                    </p>
                  </div>
                  <span className="rounded-full bg-cm-green-soft px-2.5 py-1 text-xs font-bold capitalize text-cm-forest">
                    {order.status}
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <p className="m-0 text-sm text-cm-ink-soft">
                    {order.items.map((item) => `${item.name} × ${item.quantity}`).join(', ')}
                  </p>
                  <strong className="text-sm tabular-nums">{formatMoney(order.totalAmount)}</strong>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
