import { Bell, Download } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getOrderTokenUrl } from '../../api/orders';
import Brand from '../../components/Brand';
import { formatMoney, getOrderTableName } from '../../utils/format';

export default function OrderConfirmation({ order, notification }) {
  return (
    <main className="min-h-dvh bg-cm-canvas px-4 py-10 font-sans text-cm-ink">
      {notification && (
        <div
          className="fixed left-1/2 top-[max(14px,env(safe-area-inset-top))] z-60 flex w-[min(500px,calc(100%-24px))] -translate-x-1/2 animate-cm-slide-down items-center gap-2 rounded-[14px] border border-[#dc9899] bg-[#f3eeee] px-[15px] py-3 text-[13.5px] font-semibold text-[#5e1b1c] shadow-[0_12px_32px_rgba(74,25,26,0.16)]"
          role="status"
          aria-live="polite"
        >
          <Bell size={18} className="shrink-0" />
          <span>{notification}</span>
        </div>
      )}

      <div className="mx-auto max-w-[460px] rounded-[20px] border border-cm-line bg-white px-6 pb-7 pt-10 text-center shadow-cm-card">
        <div className="flex justify-center">
          <Brand variant="customer" compact />
        </div>
        <div className="mx-auto mb-4 mt-7 grid h-[72px] w-[72px] place-items-center rounded-full bg-[#eae1e1] text-4xl text-cm-forest">
          ✓
        </div>
        <p className="m-0 text-[11px] font-extrabold uppercase tracking-[0.09em] text-cm-green">
          Order confirmed
        </p>
        <p className="mb-0 mt-2 text-xs font-bold uppercase tracking-[0.08em] text-cm-muted">Token No.</p>
        <h1 className="m-0 mt-2 font-display text-3xl font-bold tracking-[-0.025em] text-cm-forest">
          {order.tokenNumber}
        </h1>
        <p className="m-0 mt-1 text-sm text-cm-muted">
          {getOrderTableName(order)} · Status: <strong className="text-cm-ink">{order.status}</strong>
        </p>

        <div className="my-6 rounded-[14px] border border-cm-line bg-cm-canvas px-[18px] py-4 text-left">
          {order.items.map((item) => (
            <div key={item.product} className="flex justify-between py-1.5 text-sm text-cm-ink-soft">
              <span>{item.name} × {item.quantity}</span>
              <strong className="tabular-nums text-cm-ink">{formatMoney(item.subtotal)}</strong>
            </div>
          ))}
          <div className="mt-2 flex justify-between border-t border-dashed border-cm-line-strong pt-2.5 text-lg font-bold text-cm-forest">
            <span>Total</span>
            <strong className="tabular-nums">{formatMoney(order.totalAmount)}</strong>
          </div>
        </div>

        <a
          className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-br from-cm-forest to-cm-green px-4 font-bold text-[#fffdf8] no-underline shadow-[0_4px_14px_rgba(62,21,22,0.22)] transition hover:brightness-105"
          href={getOrderTokenUrl(order.customerReference)}
          download
        >
          <Download size={18} /> Download token PNG
        </a>
        <Link
          className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center rounded-xl border border-cm-line-strong bg-cm-canvas px-4 font-bold text-cm-ink no-underline transition hover:bg-cm-surface-warm"
          to="/review"
        >
          Share your feedback
        </Link>
      </div>
    </main>
  );
}
