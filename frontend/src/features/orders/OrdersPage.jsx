import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  ClipboardList,
  Coffee,
  Flame,
  RefreshCw,
  Search,
  Volume2,
  VolumeX,
  WalletCards,
  X,
} from 'lucide-react';
import {
  getOrders,
  addAdminOrderNote,
  addItemsToOrder,
  cancelAdminOrderItem,
  markOrderPaid,
  notifyCustomer,
  recordPayment,
} from '../../api/orders';
import { getTables } from '../../api/tables';
import ErrorMessage from '../../components/ErrorMessage';
import { ORDER_STATUSES } from '../../constants/orders';
import { useAction } from '../../hooks/useAction';
import { useFetch } from '../../hooks/useFetch';
import { formatMoney } from '../../utils/format';
import { getToken } from '../../utils/session';
import { createSocket } from '../../utils/socket';
import OrderActionModal from './OrderActionModal';
import OrderAddItemsModal from './OrderAddItemsModal';
import { playNewOrderChime } from './orderChime';
import OrderCard from './OrderCard';

const VIEW_OPTIONS = [
  { value: 'active', label: 'Active' },
  { value: 'completed', label: 'Completed' },
  { value: '', label: 'All orders' },
];

const CHIME_STORAGE_KEY = 'cm_admin_order_chime';

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function OrdersPage() {
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({
    search: '',
    status: '',
    table: '',
    view: 'active',
    period: 'today'
  });
  const [socketConnected, setSocketConnected] = useState(false);
  const [modal, setModal] = useState(null);
  const [now, setNow] = useState(() => Date.now());
  const [toast, setToast] = useState(null);
  const [chimeEnabled, setChimeEnabled] = useState(() => {
    try {
      return localStorage.getItem(CHIME_STORAGE_KEY) !== 'off';
    } catch {
      return true;
    }
  });

  const chimeRef = useRef(chimeEnabled);
  const toastTimerRef = useRef(null);

  useEffect(() => {
    chimeRef.current = chimeEnabled;
    try {
      localStorage.setItem(CHIME_STORAGE_KEY, chimeEnabled ? 'on' : 'off');
    } catch {
      // Ignore storage error
    }
  }, [chimeEnabled]);

  const showToast = useCallback((message, tone = 'success') => {
    setToast({ message, tone, id: Date.now() });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3500);
  }, []);

  useEffect(() => () => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
  }, []);

  // Tick elapsed order age badges every 30s
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const fetchOrders = useCallback(() => getOrders(filters), [filters]);
  const orders = useFetch(fetchOrders, 'Could not load orders.');
  const tables = useFetch(getTables, 'Could not load table filters.');
  const action = useAction();
  const { reload } = orders;

  useEffect(() => {
    const socket = createSocket({ auth: { token: getToken() } });
    const handleConnect = () => setSocketConnected(true);
    const handleDisconnect = () => setSocketConnected(false);
    const handleNewOrder = (payload) => {
      if (chimeRef.current) playNewOrderChime();
      const label = payload?.tokenNumber ? `New order · Token No. ${payload.tokenNumber}` : 'New customer order received!';
      showToast(label, 'new');
      reload();
    };
    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('orders:new', handleNewOrder);
    socket.on('orders:update', reload);
    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('orders:new', handleNewOrder);
      socket.off('orders:update', reload);
      socket.disconnect();
    };
  }, [reload, showToast]);

  const orderList = useMemo(() => orders.data || [], [orders.data]);

  const stats = useMemo(() => {
    const counts = { pending: 0, preparing: 0, ready: 0, delivered: 0, cancelled: 0 };
    let totalDue = 0;
    for (const order of orderList) {
      if (counts[order.status] !== undefined) counts[order.status] += 1;
      if (order.status !== 'cancelled') totalDue += order.remainingAmount || 0;
    }
    return {
      total: orderList.length,
      pending: counts.pending + counts.preparing + counts.ready,
      served: counts.delivered,
      totalDue,
      counts,
    };
  }, [orderList]);

  const applyFilters = (changes = {}) =>
    setFilters((current) => ({ ...current, search, ...changes }));

  const hasCustomFilters =
    Boolean(filters.search)
    || Boolean(filters.status)
    || Boolean(filters.table)
    || filters.view !== 'active'
    || filters.period !== 'today';

  const resetFilters = () => {
    setSearch('');
    setFilters((current) => ({
      search: '',
      status: '',
      table: '',
      view: 'active',
      period: current.period
    }));
  };

  const handleModalConfirm = async ({ amount, method, message, items = [] }) => {
    const { type, order } = modal;
    if (type === 'markPaid') {
      const ok = await action.run(
        () => markOrderPaid(order._id, order.remainingAmount),
        'Could not confirm payment.'
      );
      if (ok) showToast(`Token No. ${order.tokenNumber} marked as paid`);
      return ok;
    }
    if (type === 'payment') {
      const ok = await action.run(
        () => recordPayment(order._id, amount, method),
        'Could not record the payment.'
      );
      if (ok) showToast(`Saved ${formatMoney(amount)} (${method}) for Token No. ${order.tokenNumber}`);
      return ok;
    }
    if (type === 'notify') {
      const ok = await action.run(
        () => notifyCustomer(order._id, message),
        'Could not notify the customer.'
      );
      if (ok) showToast(`Alert sent for Token No. ${order.tokenNumber}`);
      return ok;
    }
    if (type === 'cancelItem') {
      const ok = await action.run(
        () => cancelAdminOrderItem(order._id, modal.item.product),
        'Could not cancel the order item.'
      );
      if (ok) showToast(`${modal.item.name} cancelled from Token No. ${order.tokenNumber}`);
      return ok;
    }
    if (type === 'addItems') {
      const ok = await action.run(
        () => addItemsToOrder(order._id, items),
        'Could not add items to the order.'
      );
      if (ok) {
        setModal(null);
        showToast(`Items added to Token No. ${order.tokenNumber}`);
        reload();
      }
      return ok;
    }
    return false;
  };

  const addNote = async (order, message) => {
    const ok = await action.run(
      () => addAdminOrderNote(order._id, message),
      'Could not add this order note.'
    );
    if (ok) reload();
    return ok;
  };

  const isLoading = orders.loading && orderList.length === 0;

  return (
    <div className="mx-auto max-w-[1440px] px-5 pb-10 pt-5 font-sans text-cm-ink lg:px-7">
      {/* Live Feedback Toast */}
      {toast && (
        <div
          key={toast.id}
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-[90] flex animate-cm-pop items-center gap-2.5 rounded-2xl border px-4 py-3 text-[13px] font-bold shadow-[0_14px_38px_rgba(62,21,22,0.22)] ${
            toast.tone === 'new'
              ? 'border-cm-gold bg-cm-forest text-[#fffdf8]'
              : 'border-[#e3bfc0] bg-white text-[#621819]'
          }`}
        >
          {toast.tone === 'new' ? (
            <Bell size={16} className="text-cm-gold-bright" />
          ) : (
            <CheckCircle2 size={16} />
          )}
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss toast"
            className="ml-1 grid h-5 w-5 place-items-center rounded-full border-0 bg-black/10 p-0 text-current hover:bg-black/20"
          >
            <X size={12} />
          </button>
        </div>
      )}

      {/* Friendly Operations Header */}
      <header className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="m-0 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.12em] text-cm-green">
            <Coffee size={13} />
            Operations · {getGreeting()}
          </p>
          <h1 className="m-0 mt-1 font-display text-[30px] font-bold leading-tight tracking-[-0.025em] text-cm-ink">
            Orders
          </h1>
          <p className="m-0 mt-1 text-[13.5px] text-cm-muted">
            Advance tickets in one click, collect payments, and keep guests in the loop.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setChimeEnabled((prev) => !prev)}
            title={chimeEnabled ? 'Mute new-order chime' : 'Turn on new-order chime'}
            className={`inline-flex min-h-10 items-center gap-1.5 rounded-xl border px-3 text-[12.5px] font-bold transition ${
              chimeEnabled
                ? 'border-cm-forest bg-cm-forest text-white hover:bg-cm-forest-mid'
                : 'border-cm-line bg-white text-cm-muted hover:bg-cm-canvas'
            }`}
          >
            {chimeEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
            {chimeEnabled ? 'Chime on' : 'Muted'}
          </button>

          <span
            className={`inline-flex min-h-10 items-center gap-1.5 rounded-xl border px-3 text-[12.5px] font-bold ${
              socketConnected
                ? 'border-[#e3bfc0] bg-[#eee7e7] text-[#621819]'
                : 'border-cm-line bg-white text-cm-muted'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                socketConnected ? 'bg-[#8a1f21]' : 'bg-[#c09798]'
              }`}
            />
            {socketConnected ? 'Live' : 'Reconnecting'}
          </span>

          <button
            type="button"
            onClick={reload}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-cm-line bg-white px-3.5 text-[13px] font-bold text-cm-ink-soft shadow-[0_1px_2px_rgba(43,19,19,0.04)] transition hover:border-cm-line-strong hover:bg-cm-canvas hover:text-cm-forest"
          >
            <RefreshCw size={14} className={orders.loading ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>
      </header>

      {/* Interactive Summary KPI Strip */}
      <section className="mb-5 grid grid-cols-2 gap-3.5 xl:grid-cols-4" aria-label="Orders summary">
        <button
          type="button"
          onClick={() => applyFilters({ status: '' })}
          className={`surface-button flex items-center gap-3.5 rounded-2xl border bg-white px-4 py-3.5 text-left shadow-cm-card transition hover:-translate-y-0.5 hover:shadow-cm-hover ${
            filters.status === '' ? 'border-cm-green/50 ring-1 ring-cm-green/15' : 'border-cm-line'
          }`}
        >
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-cm-green-soft text-cm-forest">
            <ClipboardList size={18} />
          </span>
          <div>
            <p className="m-0 text-[12px] font-semibold text-cm-muted">Showing orders</p>
            <strong className="text-[22px] font-extrabold leading-tight tabular-nums text-cm-ink">
              {stats.total}
            </strong>
          </div>
        </button>

        <button
          type="button"
          onClick={() => applyFilters({ status: filters.status === 'pending' ? '' : 'pending' })}
          className={`surface-button flex items-center gap-3.5 rounded-2xl border bg-white px-4 py-3.5 text-left shadow-cm-card transition hover:-translate-y-0.5 hover:shadow-cm-hover ${
            filters.status === 'pending' ? 'border-[#de2225] ring-1 ring-[#de2225]/25' : 'border-cm-line'
          }`}
        >
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#ede5e5] text-[#961618]">
            <Flame size={18} />
          </span>
          <div>
            <p className="m-0 text-[12px] font-semibold text-cm-muted">Pending items</p>
            <strong className="text-[22px] font-extrabold leading-tight tabular-nums text-cm-ink">
              {stats.pending}
            </strong>
          </div>
        </button>

        <button
          type="button"
          onClick={() => applyFilters({ status: filters.status === 'delivered' ? '' : 'delivered' })}
          className={`surface-button flex items-center gap-3.5 rounded-2xl border bg-white px-4 py-3.5 text-left shadow-cm-card transition hover:-translate-y-0.5 hover:shadow-cm-hover ${
            filters.status === 'delivered' ? 'border-[#8a1f21] ring-1 ring-[#8a1f21]/25' : 'border-cm-line'
          }`}
        >
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#ece3e3] text-[#621819]">
            <CheckCircle2 size={18} />
          </span>
          <div>
            <p className="m-0 text-[12px] font-semibold text-cm-muted">Served orders</p>
            <strong className="text-[22px] font-extrabold leading-tight tabular-nums text-cm-ink">
              {stats.served}
            </strong>
          </div>
        </button>

        <button
          type="button"
          onClick={() => applyFilters({ view: 'active', status: '' })}
          className="surface-button flex items-center gap-3.5 rounded-2xl border border-cm-line bg-white px-4 py-3.5 text-left shadow-cm-card transition hover:-translate-y-0.5 hover:shadow-cm-hover"
        >
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#f8f5f5] text-[#9b2628]">
            <WalletCards size={18} />
          </span>
          <div>
            <p className="m-0 text-[12px] font-semibold text-cm-muted">Balance due</p>
            <strong className="text-[22px] font-extrabold leading-tight tabular-nums text-cm-ink">
              {formatMoney(stats.totalDue)}
            </strong>
          </div>
        </button>
      </section>

      {/* Filter Bar Card */}
      <section className="mb-5 flex flex-col gap-3 rounded-2xl border border-cm-line bg-white p-4 shadow-cm-card">
        <div className="flex flex-wrap items-center gap-3">
          <div
            className="inline-flex rounded-xl border border-cm-line bg-cm-canvas/70 p-0.5"
            role="group"
            aria-label="Filter by date"
          >
            {[
              { value: 'today', label: 'Today' },
              { value: 'lifetime', label: 'Lifetime' }
            ].map(({ value, label }) => (
              <button
                key={value}
                type="button"
                onClick={() => applyFilters({ period: value })}
                aria-pressed={filters.period === value}
                className={`rounded-[9px] border-0 px-3 py-1.5 text-[12.5px] font-bold transition ${
                  filters.period === value
                    ? 'bg-cm-forest text-[#fffdf8] shadow-[0_2px_6px_rgba(62,21,22,0.2)]'
                    : 'bg-transparent text-cm-ink-soft hover:text-cm-forest'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* View Segmented Tabs */}
          <div
            className="inline-flex rounded-xl border border-cm-line bg-cm-canvas/70 p-0.5"
            role="group"
            aria-label="Filter by order view"
          >
            {VIEW_OPTIONS.map(({ value, label }) => {
              const active = filters.view === value;
              return (
                <button
                  key={value || 'all'}
                  type="button"
                  onClick={() => applyFilters({ view: value })}
                  className={`rounded-[9px] border-0 px-3 py-1.5 text-[12.5px] font-bold transition ${
                    active
                      ? 'bg-cm-forest text-[#fffdf8] shadow-[0_2px_6px_rgba(62,21,22,0.2)]'
                      : 'bg-transparent text-cm-ink-soft hover:text-cm-forest'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {/* Token Search */}
          <form
            onSubmit={(event) => {
              event.preventDefault();
              applyFilters();
            }}
            className="relative flex min-w-[210px] flex-1 items-center"
          >
            <Search size={15} className="pointer-events-none absolute left-3 text-cm-muted" />
            <input
              type="search"
              value={search}
              onChange={(event) => {
                const value = event.target.value;
                setSearch(value);
                if (!value && filters.search) {
                  setFilters((current) => ({ ...current, search: '' }));
                }
              }}
              placeholder="Search token (e.g. 102) and press Enter…"
              aria-label="Search token"
              className="min-h-10 w-full rounded-xl border border-cm-line bg-cm-canvas/45 pl-9 pr-8 text-[13.5px] font-medium text-cm-ink outline-none transition placeholder:font-normal placeholder:text-[#be6869] focus:border-cm-green focus:bg-white focus:shadow-[0_0_0_3px_rgba(99,35,36,0.11)]"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setFilters((current) => ({ ...current, search: '' }));
                }}
                aria-label="Clear search"
                className="absolute right-2 grid h-6 w-6 place-items-center rounded-full border-0 bg-cm-surface-warm text-cm-ink-soft hover:bg-[#e1d5d5]"
              >
                <X size={13} />
              </button>
            )}
          </form>

          {/* Table Filter */}
          <select
            aria-label="Filter by table name"
            value={filters.table}
            onChange={(event) => applyFilters({ table: event.target.value })}
            className="min-h-10 rounded-xl border border-cm-line bg-cm-canvas/45 px-3 text-[13px] font-semibold text-cm-ink-soft outline-none transition focus:border-cm-green focus:bg-white"
          >
            <option value="">All tables</option>
            {tables.data?.map((table) => (
              <option value={table.number} key={table._id}>
                {table.name}
              </option>
            ))}
          </select>

          {hasCustomFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-cm-line bg-white px-3 text-xs font-bold text-cm-forest transition hover:border-cm-green hover:bg-cm-green-soft"
            >
              <X size={13} />
              Reset
            </button>
          )}
        </div>

        {/* One-click Status Chips with Live Counts */}
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pt-0.5" role="group" aria-label="Quick status filters">
          <button
            type="button"
            onClick={() => applyFilters({ status: '' })}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold transition ${
              filters.status === ''
                ? 'border-cm-forest bg-cm-forest text-[#fffdf8]'
                : 'border-cm-line bg-cm-canvas/60 text-cm-ink-soft hover:border-cm-line-strong hover:text-cm-forest'
            }`}
          >
            All statuses
          </button>
          {ORDER_STATUSES.map((status) => {
            const active = filters.status === status;
            const count = stats.counts[status] || 0;
            return (
              <button
                key={status}
                type="button"
                onClick={() => applyFilters({ status: active ? '' : status })}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold capitalize transition ${
                  active
                    ? 'border-cm-forest bg-cm-forest text-[#fffdf8]'
                    : 'border-cm-line bg-cm-canvas/60 text-cm-ink-soft hover:border-cm-line-strong hover:text-cm-forest'
                }`}
              >
                <span>{status}</span>
                {count > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-px text-[10.5px] font-extrabold tabular-nums ${
                      active ? 'bg-white/20 text-[#fffdf8]' : 'bg-cm-ink/[0.08] text-cm-ink-soft'
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <ErrorMessage>{action.error || orders.error || tables.error}</ErrorMessage>
      </section>

      {/* Orders Grid (3 cards per row on laptop) */}
      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((card) => (
            <div
              key={card}
              className="rounded-2xl border border-cm-line bg-white p-4 shadow-cm-card"
            >
              <div className="flex justify-between">
                <div className="cm-shimmer h-6 w-32 rounded-lg" />
                <div className="cm-shimmer h-6 w-24 rounded-full" />
              </div>
              <div className="my-4 space-y-2 border-y border-dashed border-cm-line py-3">
                <div className="cm-shimmer h-4 w-3/4 rounded-md" />
                <div className="cm-shimmer h-4 w-1/2 rounded-md" />
              </div>
              <div className="flex items-center justify-between">
                <div className="cm-shimmer h-6 w-20 rounded-md" />
                <div className="cm-shimmer h-9 w-36 rounded-xl" />
              </div>
            </div>
          ))}
        </div>
      ) : orderList.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-cm-line-strong bg-white px-6 py-16 text-center">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-cm-green-soft text-cm-forest">
            <Coffee size={22} />
          </span>
          <h3 className="m-0 font-display text-xl font-bold text-cm-ink">
            {filters.view === 'active' && !filters.status && !filters.search && !filters.table
              ? 'All caught up — nice work!'
              : 'No orders match these filters'}
          </h3>
          <p className="m-0 max-w-[360px] text-[13.5px] text-cm-muted">
            {filters.view === 'active' && !filters.status && !filters.search && !filters.table
              ? 'No unpaid active orders right now. Sit back — new customer orders will chime in live.'
              : 'Try switching tabs or clearing your search and filter selections.'}
          </p>
          {hasCustomFilters ? (
            <button
              type="button"
              onClick={resetFilters}
              className="mt-2 rounded-xl border border-cm-line-strong bg-white px-4 py-2 text-xs font-bold text-cm-forest transition hover:bg-cm-green-soft"
            >
              Back to active orders
            </button>
          ) : (
            <button
              type="button"
              onClick={() => applyFilters({ view: '' })}
              className="mt-2 rounded-xl border border-cm-line-strong bg-white px-4 py-2 text-xs font-bold text-cm-forest transition hover:bg-cm-green-soft"
            >
              View all orders
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {orderList.map((order) => (
            <OrderCard
              key={order._id}
              order={order}
              now={now}
              onPayment={(item) => setModal({ type: 'payment', order: item })}
              onMarkPaid={(item) => setModal({ type: 'markPaid', order: item })}
              onNotify={(item) => setModal({ type: 'notify', order: item })}
              onCancelItem={(itemOrder, item) => setModal({ type: 'cancelItem', order: itemOrder, item })}
              onAddItems={(itemOrder) => setModal({ type: 'addItems', order: itemOrder })}
              onAddNote={addNote}
            />
          ))}
        </div>
      )}

      {modal && (
        modal.type === 'addItems' ? (
          <OrderAddItemsModal
            order={modal.order}
            onClose={() => setModal(null)}
            onConfirm={(items) => handleModalConfirm({ items })}
            actionError={action.error}
          />
        ) : (
          <OrderActionModal
            modal={modal}
            onClose={() => setModal(null)}
            onConfirm={handleModalConfirm}
          />
        )
      )}
    </div>
  );
}
