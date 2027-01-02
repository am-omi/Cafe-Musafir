import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  Clock,
  Coffee,
  Flame,
  RefreshCw,
  Sparkles,
  Table2,
  TrendingUp,
  UtensilsCrossed,
  Wallet,
  XCircle,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { closeAdminBusinessDay, getAdminDashboard } from '../../api/reports';
import ErrorMessage from '../../components/ErrorMessage';
import { ORDER_STATUSES } from '../../constants/orders';
import { useAction } from '../../hooks/useAction';
import { useFetch } from '../../hooks/useFetch';
import {
  capitalize,
  formatBusinessDate,
  formatMoney,
  formatTime,
  formatToday,
  getOrderTableName,
} from '../../utils/format';
import { getToken } from '../../utils/session';
import { createSocket } from '../../utils/socket';
import OrdersDialog from './OrdersDialog';

const STATUS_META = {
  pending: {
    Icon: Clock,
    bg: 'bg-[#ede5e5]',
    fg: 'text-[#7e1315]',
    bar: 'bg-[#d11f22]',
    border: 'hover:border-[#e4adae]',
    badge: 'border-[#e4adae] bg-[#ede5e5] text-[#7e1315]',
  },
  preparing: {
    Icon: Flame,
    bg: 'bg-[#eee6e6]',
    fg: 'text-[#961618]',
    bar: 'bg-[#da2023]',
    border: 'hover:border-[#eabebf]',
    badge: 'border-[#eabebf] bg-[#eee6e6] text-[#961618]',
  },
  ready: {
    Icon: Sparkles,
    bg: 'bg-[#ece3e3]',
    fg: 'text-[#621819]',
    bar: 'bg-[#8a1f21]',
    border: 'hover:border-[#e3bfc0]',
    badge: 'border-[#e3bfc0] bg-[#ece3e3] text-[#621819]',
  },
  delivered: {
    Icon: CheckCircle2,
    bg: 'bg-cm-green-soft',
    fg: 'text-cm-forest',
    bar: 'bg-cm-forest',
    border: 'hover:border-[#d7b7b8]',
    badge: 'border-[#d7b7b8] bg-cm-green-soft text-cm-forest',
  },
  cancelled: {
    Icon: XCircle,
    bg: 'bg-[#f4efef]',
    fg: 'text-[#9b2628]',
    bar: 'bg-[#b53e40]',
    border: 'hover:border-[#dfd1d1]',
    badge: 'border-[#dfd1d1] bg-[#f4efef] text-[#9b2628]',
  },
};

const OWNER_ACCENTS = [
  'bg-cm-green-soft text-cm-forest',
  'bg-[#ede5e5] text-[#7e1315]',
  'bg-[#eee7e7] text-[#6d2425]',
  'bg-[#f1ecec] text-[#8a3a3b]',
];

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function DashboardSkeleton() {
  return (
    <div className="mx-auto max-w-[1440px] px-5 pb-10 pt-5 font-sans lg:px-7" aria-busy="true">
      <div className="cm-shimmer mb-5 h-36 rounded-2xl" />
      <div className="mb-5 grid grid-cols-2 gap-3.5 xl:grid-cols-4">
        {[0, 1, 2, 3].map((item) => (
          <div key={item} className="cm-shimmer h-28 rounded-2xl" />
        ))}
      </div>
      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        {[0, 1, 2, 3, 4].map((item) => (
          <div key={item} className="cm-shimmer h-20 rounded-2xl" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.45fr)_minmax(320px,1fr)]">
        <div className="cm-shimmer h-80 rounded-2xl" />
        <div className="cm-shimmer h-80 rounded-2xl" />
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const [period, setPeriod] = useState('today');
  const fetchDashboard = useCallback(() => getAdminDashboard({ period }), [period]);
  const { data, error, loading, reload } = useFetch(
    fetchDashboard,
    'Could not load the dashboard.'
  );
  const [dialog, setDialog] = useState(null);
  const [live, setLive] = useState(false);
  const [closingDay, setClosingDay] = useState(false);
  const closeDayAction = useAction();
  const closeDialog = useCallback(() => setDialog(null), []);

  useEffect(() => {
    const socket = createSocket({ auth: { token: getToken() } });
    const onConnect = () => setLive(true);
    const onDisconnect = () => setLive(false);
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('orders:new', reload);
    socket.on('orders:update', reload);
    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('orders:new', reload);
      socket.off('orders:update', reload);
      socket.disconnect();
    };
  }, [reload]);

  if (error && !data) {
    return (
      <div className="mx-auto max-w-[1440px] px-5 py-8 font-sans lg:px-7">
        <ErrorMessage>{error}</ErrorMessage>
        <button
          type="button"
          onClick={reload}
          className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-xl border-0 bg-cm-forest px-4 text-sm font-bold text-[#fffdf8]"
        >
          <RefreshCw size={15} /> Try again
        </button>
      </div>
    );
  }

  if (!data) return <DashboardSkeleton />;

  const { stats, recentOrders = [], ownerSales = [] } = data;
  const totalSales = Number(stats.totalSales || 0);
  const paidAmount = Number(stats.paidAmount || 0);
  const unpaidAmount = Number(stats.unpaidAmount || 0);
  const totalOrders = Number(stats.totalOrders || 0);
  const collectionRate = totalSales > 0 ? Math.min(100, Math.round((paidAmount / totalSales) * 100)) : 0;
  const averageOrderValue = totalOrders > 0 ? totalSales / totalOrders : 0;
  const maxOwnerSales = Math.max(1, ...ownerSales.map((owner) => Number(owner.sales || 0)));
  const activeKitchenCount = (stats.pending || 0) + (stats.preparing || 0);
  const activeBusinessDate = data.businessDay?.activeDate;

  const closeBusinessDay = async () => {
    if (!activeBusinessDate || closingDay) return;
    const formattedDate = formatBusinessDate(activeBusinessDate);
    if (!window.confirm(
      `Close business date ${formattedDate}? New orders will be recorded under the next date.`
    )) return;

    setClosingDay(true);
    await closeDayAction.run(
      () => closeAdminBusinessDay(activeBusinessDate),
      'Could not close the business day.'
    );
    setClosingDay(false);
    reload();
  };

  const showOrders = (title, filters = {}) => {
    setDialog({ title, filters: { period, ...filters } });
  };

  return (
    <div className="mx-auto max-w-[1440px] px-5 pb-10 pt-5 font-sans text-cm-ink lg:px-7">
      {/* Warm Forest Welcome Hero */}
      <section className="relative mb-5 overflow-hidden rounded-[22px] bg-[radial-gradient(circle_at_90%_18%,rgba(211,123,124,0.24),transparent_42%),radial-gradient(circle_at_10%_90%,rgba(151,65,66,0.28),transparent_42%),linear-gradient(135deg,#4d0004_0%,#670001_58%,#4d0004_100%)] px-6 py-5 text-[#fffdf8] shadow-[0_14px_34px_rgba(62,21,22,0.16)] sm:px-7 sm:py-6">
        <div className="cm-hero-dots pointer-events-none absolute inset-0 opacity-50" aria-hidden="true" />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-5">
          <div className="max-w-[540px]">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-cm-gold-bright/30 bg-white/10 px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-[0.1em] text-cm-gold-bright">
                <Coffee size={12} />
                Overview · {formatToday()}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white/90">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    live ? 'bg-[#d24a4c] shadow-[0_0_0_3px_rgba(210,74,76,0.22)]' : 'bg-white/50'
                  }`}
                />
                {live ? 'Live sync' : 'Connecting'}
              </span>
            </div>

            <h1 className="m-0 mt-2.5 font-display text-[clamp(24px,3vw,32px)] font-bold leading-tight tracking-[-0.025em] text-[#fffdf8]">
              {getGreeting()}, Musafir team
            </h1>
            <p className="m-0 mt-1 text-[13.5px] text-cm-canvas/80">
              {activeKitchenCount > 0
                ? `${activeKitchenCount} order${activeKitchenCount === 1 ? '' : 's'} currently in the kitchen${stats.ready ? ` and ${stats.ready} ready to serve` : ''}.`
                : 'Kitchen queue is clear right now — enjoy the calm moment.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/admin/orders"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-cm-forest bg-cm-forest px-4 text-[13px] font-extrabold text-white no-underline shadow-[0_4px_14px_rgba(0,0,0,0.18)] transition hover:-translate-y-px hover:border-cm-forest-mid hover:bg-cm-forest-mid"
            >
              Live orders <ArrowRight size={15} />
            </Link>
            <Link
              to="/admin/products"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 text-[13px] font-bold text-[#fffdf8] no-underline transition hover:bg-white/18"
            >
              <UtensilsCrossed size={14} /> Menu
            </Link>
            <Link
              to="/admin/reports"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 text-[13px] font-bold text-[#fffdf8] no-underline transition hover:bg-white/18"
            >
              <BarChart3 size={14} /> Reports
            </Link>
            <button
              type="button"
              onClick={reload}
              aria-label="Refresh dashboard"
              title="Refresh dashboard"
              className="grid h-10 w-10 place-items-center rounded-xl border border-white/20 bg-white/10 text-[#fffdf8] transition hover:bg-white/18"
            >
              <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>
      </section>

      <section className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-cm-line bg-white px-5 py-4 shadow-cm-card">
        <div>
          <p className="m-0 text-[11px] font-bold uppercase tracking-[0.12em] text-cm-muted">Open business date</p>
          <strong className="mt-1 block font-display text-xl font-bold text-cm-forest">
            {activeBusinessDate ? formatBusinessDate(activeBusinessDate) : 'Loading date'}
          </strong>
          <p className="m-0 mt-1 text-[12px] text-cm-muted">
            New orders stay on this date until an admin closes it.
          </p>
        </div>
        <button
          type="button"
          onClick={closeBusinessDay}
          disabled={closingDay || loading || !activeBusinessDate}
          className="inline-flex min-h-10 items-center gap-2 rounded-xl border-0 bg-cm-forest px-4 text-[13px] font-bold text-[#fffdf8] transition hover:bg-cm-forest-mid disabled:cursor-wait disabled:opacity-60"
        >
          <Clock size={15} />
          {closingDay ? 'Closing...' : 'Close business day'}
        </button>
      </section>
      <ErrorMessage>{closeDayAction.error}</ErrorMessage>

      <ErrorMessage>{error}</ErrorMessage>

      <section className="mb-3 flex flex-wrap items-center justify-between gap-3" aria-label="Dashboard date filter">
        <p className="m-0 text-[12px] font-bold uppercase tracking-[0.1em] text-cm-muted">
          Records · {period === 'today' && activeBusinessDate ? formatBusinessDate(activeBusinessDate) : 'all dates'}
        </p>
        <div className="inline-flex rounded-xl border border-cm-line bg-white p-0.5 shadow-cm-card" role="group" aria-label="Filter dashboard records">
          {[
            { value: 'today', label: 'Today' },
            { value: 'lifetime', label: 'Lifetime' }
          ].map(({ value, label }) => (
            <button
              key={value}
              type="button"
              onClick={() => setPeriod(value)}
              aria-pressed={period === value}
              className={`rounded-[9px] border-0 px-3.5 py-1.5 text-[12.5px] font-bold transition ${
                period === value
                  ? 'bg-cm-forest text-[#fffdf8] shadow-[0_2px_6px_rgba(62,21,22,0.2)]'
                  : 'bg-transparent text-cm-ink-soft hover:text-cm-forest'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </section>

      {/* Primary KPI Cards */}
      <section className="mb-5 grid grid-cols-2 gap-3.5 xl:grid-cols-4" aria-label="Sales overview">
        <button
          type="button"
          onClick={() => showOrders('All order sales')}
          className="surface-button flex flex-col rounded-2xl border border-cm-line bg-white p-5 text-left shadow-cm-card transition hover:-translate-y-0.5 hover:shadow-cm-hover"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12.5px] font-semibold text-cm-muted">Total sales</span>
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-cm-green-soft text-cm-forest">
              <TrendingUp size={17} />
            </span>
          </div>
          <strong className="mt-2 font-sans text-[28px] font-extrabold leading-tight tabular-nums tracking-[-0.03em] text-cm-ink">
            {formatMoney(totalSales)}
          </strong>
          <div className="mt-3">
            <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-cm-muted">
              <span>Collection rate</span>
              <span className="tabular-nums text-cm-forest">{collectionRate}%</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-cm-canvas">
              <div
                className="h-full rounded-full bg-gradient-to-r from-cm-forest to-[#a42e30] transition-all duration-500"
                style={{ width: `${collectionRate}%` }}
              />
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => showOrders('Paid orders', { paymentStatus: 'paid' })}
          className="surface-button flex flex-col rounded-2xl border border-cm-line bg-white p-5 text-left shadow-cm-card transition hover:-translate-y-0.5 hover:shadow-cm-hover"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12.5px] font-semibold text-cm-muted">Paid collected</span>
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#ece3e3] text-[#621819]">
              <CheckCircle2 size={17} />
            </span>
          </div>
          <strong className="mt-2 font-sans text-[28px] font-extrabold leading-tight tabular-nums tracking-[-0.03em] text-[#621819]">
            {formatMoney(paidAmount)}
          </strong>
          <p className="m-0 mt-auto pt-3 text-[12px] font-medium text-cm-muted">
            Settled payments recorded
          </p>
        </button>

        <button
          type="button"
          onClick={() => showOrders('Orders with balance due', { view: 'active', paymentStatus: 'due' })}
          className={`surface-button flex flex-col rounded-2xl border bg-white p-5 text-left shadow-cm-card transition hover:-translate-y-0.5 hover:shadow-cm-hover ${
            unpaidAmount > 0 ? 'border-[#e4adae]' : 'border-cm-line'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12.5px] font-semibold text-cm-muted">Unpaid balance</span>
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#ede5e5] text-[#7e1315]">
              {unpaidAmount > 0 ? <AlertCircle size={17} /> : <Wallet size={17} />}
            </span>
          </div>
          <strong className="mt-2 font-sans text-[28px] font-extrabold leading-tight tabular-nums tracking-[-0.03em] text-[#921618]">
            {formatMoney(unpaidAmount)}
          </strong>
          <p className="m-0 mt-auto pt-3 text-[12px] font-medium text-cm-muted">
            {unpaidAmount > 0 ? 'Pending table settlements' : 'All balances cleared'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => showOrders('All orders')}
          className="surface-button group flex flex-col rounded-2xl border border-cm-line bg-white p-5 text-left shadow-cm-card transition hover:-translate-y-0.5 hover:border-cm-green/50 hover:shadow-cm-hover"
        >
          <div className="flex w-full items-center justify-between gap-2">
            <span className="text-[12.5px] font-semibold text-cm-muted">Total orders</span>
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-cm-surface-warm text-cm-forest transition group-hover:bg-cm-forest group-hover:text-white">
              <ClipboardList size={17} />
            </span>
          </div>
          <strong className="mt-2 font-sans text-[28px] font-extrabold leading-tight tabular-nums tracking-[-0.03em] text-cm-ink">
            {totalOrders.toLocaleString('en-BD')}
          </strong>
          <p className="m-0 mt-auto flex w-full items-center justify-between pt-3 text-[12px] font-semibold text-cm-muted">
            <span>Avg {formatMoney(Math.round(averageOrderValue))} / order</span>
            <ArrowRight size={13} className="text-cm-forest opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100" />
          </p>
        </button>
      </section>

      {/* Order Pipeline Strip */}
      <section className="mb-5" aria-label="Order status breakdown">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
          {ORDER_STATUSES.map((status) => {
            const meta = STATUS_META[status] || STATUS_META.pending;
            const { Icon } = meta;
            const count = Number(stats[status] || 0);
            const share = totalOrders > 0 ? Math.round((count / totalOrders) * 100) : 0;

            return (
              <button
                type="button"
                key={status}
                onClick={() =>
                  showOrders(`${capitalize(status)} orders`, { status })
                }
                className={`surface-button group flex flex-col gap-2.5 rounded-2xl border border-cm-line bg-white px-4 py-3.5 text-left shadow-cm-card transition hover:-translate-y-0.5 hover:shadow-cm-hover ${meta.border}`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className={`grid h-8 w-8 place-items-center rounded-lg ${meta.bg} ${meta.fg}`}>
                    <Icon size={16} />
                  </span>
                  <strong className="text-[22px] font-extrabold leading-none tabular-nums text-cm-ink">
                    {count}
                  </strong>
                </div>
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-cm-ink-soft">
                    <span>{capitalize(status)}</span>
                    <span className="font-semibold tabular-nums text-cm-muted">{share}%</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-cm-canvas">
                    <div
                      className={`h-full rounded-full ${meta.bar} transition-all duration-500`}
                      style={{ width: `${share}%` }}
                    />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Main Analytics Grid */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1.45fr)_minmax(320px,1fr)]">
        {/* Recent Orders Table Card */}
        <section className="overflow-hidden rounded-2xl border border-cm-line bg-white shadow-cm-card">
          <div className="flex items-center justify-between gap-3 border-b border-cm-line px-5 py-4">
            <div>
              <h2 className="m-0 font-display text-[19px] font-bold tracking-[-0.015em] text-cm-ink">
                Recent orders
              </h2>
              <p className="m-0 mt-0.5 text-[12px] text-cm-muted">
                Latest tickets placed across tables and walk-ins
              </p>
            </div>
            <Link
              to="/admin/orders"
              className="inline-flex items-center gap-1 rounded-full border border-cm-line bg-cm-canvas px-3 py-1.5 text-[12px] font-bold text-cm-forest no-underline transition hover:border-cm-green hover:bg-cm-green-soft"
            >
              View all <ArrowRight size={13} />
            </Link>
          </div>

          <div className="overflow-x-auto">
            {recentOrders.length === 0 ? (
              <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-cm-surface-warm text-cm-muted">
                  <ClipboardList size={19} />
                </span>
                <p className="m-0 text-sm font-semibold text-cm-muted">No recent orders yet.</p>
              </div>
            ) : (
              <table className="w-full border-collapse text-left text-[13.5px]">
                <thead>
                  <tr className="border-b border-cm-line bg-cm-canvas/55 text-[11px] font-bold uppercase tracking-[0.07em] text-cm-muted">
                    <th className="py-2.5 pl-5 pr-3">Token</th>
                    <th className="px-3 py-2.5">Table</th>
                    <th className="px-3 py-2.5 text-right">Total</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="py-2.5 pl-3 pr-5 text-right">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cm-line/65">
                  {recentOrders.map((order) => {
                    const meta = STATUS_META[order.status] || STATUS_META.pending;
                    return (
                      <tr key={order._id} className="transition-colors hover:bg-cm-canvas/60">
                        <td className="whitespace-nowrap py-3 pl-5 pr-3 font-bold text-cm-forest">
                          {order.tokenNumber}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-cm-ink-soft">
                          <span className="inline-flex items-center gap-1 rounded-full border border-cm-line bg-cm-canvas px-2 py-0.5 text-[11.5px] font-semibold">
                            <Table2 size={11} />
                            {getOrderTableName(order)}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-right font-extrabold tabular-nums text-cm-ink">
                          {formatMoney(order.totalAmount)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3">
                          <span
                            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold capitalize ${meta.badge}`}
                          >
                            {order.status}
                          </span>
                        </td>
                        <td className="whitespace-nowrap py-3 pl-3 pr-5 text-right text-xs font-medium tabular-nums text-cm-muted">
                          {formatTime(order.createdAt)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </section>

        {/* Owner-wise Sales Breakdown Card */}
        <section className="overflow-hidden rounded-2xl border border-cm-line bg-white shadow-cm-card">
          <div className="border-b border-cm-line px-5 py-4">
            <h2 className="m-0 font-display text-[19px] font-bold tracking-[-0.015em] text-cm-ink">
              Owner-wise sales
            </h2>
            <p className="m-0 mt-0.5 text-[12px] text-cm-muted">
              Click an owner to inspect their order list
            </p>
          </div>

          <div className="flex flex-col gap-3 p-4">
            {ownerSales.map((owner, index) => {
              const sales = Number(owner.sales || 0);
              const paid = Number(owner.paid || 0);
              const unpaid = Number(owner.unpaid || 0);
              const totalBarWidth = Math.max(sales > 0 ? 6 : 0, Math.round((sales / maxOwnerSales) * 100));
              const paidPct = sales > 0 ? Math.round((paid / sales) * 100) : 0;
              const accent = OWNER_ACCENTS[index % OWNER_ACCENTS.length];
              const initial = (owner.name || 'O').trim()[0].toUpperCase();

              return (
                <button
                  type="button"
                  key={owner._id}
                  onClick={() =>
                    showOrders(`${owner.name} orders`, { owner: owner._id })
                  }
                  className="surface-button group flex flex-col gap-2.5 rounded-xl border border-cm-line bg-cm-canvas/45 p-3.5 text-left transition hover:-translate-y-0.5 hover:border-cm-green/50 hover:bg-white hover:shadow-cm-card"
                >
                  <div className="flex w-full items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl text-sm font-extrabold ${accent}`}
                      >
                        {initial}
                      </span>
                      <div className="min-w-0">
                        <strong className="block truncate text-[14.5px] font-bold text-cm-ink">
                          {owner.name}
                        </strong>
                        <span className="text-[11.5px] font-medium text-cm-muted">
                          {paidPct}% collected
                        </span>
                      </div>
                    </div>
                    <strong className="shrink-0 text-[16px] font-extrabold tabular-nums text-cm-forest">
                      {formatMoney(sales)}
                    </strong>
                  </div>

                  {/* Proportional Paid vs Unpaid bar */}
                  <div className="h-2 w-full overflow-hidden rounded-full bg-cm-line/60">
                    <div
                      className="flex h-full overflow-hidden rounded-full transition-all duration-500"
                      style={{ width: `${totalBarWidth}%` }}
                    >
                      <div
                        className="h-full bg-cm-green"
                        style={{ width: `${paidPct}%` }}
                      />
                      <div
                        className="h-full bg-[#d37b7c]"
                        style={{ width: `${Math.max(0, 100 - paidPct)}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex w-full items-center justify-between text-[11.5px] font-semibold tabular-nums">
                    <span className="inline-flex items-center gap-1.5 text-[#621819]">
                      <span className="h-2 w-2 rounded-full bg-cm-green" />
                      Paid {formatMoney(paid)}
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-[#7e1315]">
                      <span className="h-2 w-2 rounded-full bg-[#d37b7c]" />
                      Unpaid {formatMoney(unpaid)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {dialog && (
        <OrdersDialog title={dialog.title} filters={dialog.filters} onClose={closeDialog} />
      )}
    </div>
  );
}
