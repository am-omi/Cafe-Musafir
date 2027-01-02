import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import { addOwnerOrderNote, updateOwnerItemStatus } from '../../api/orders';
import { getOwnerDashboard } from '../../api/reports';
import ErrorMessage from '../../components/ErrorMessage';
import MetricCard from '../../components/MetricCard';
import PageHeading from '../../components/PageHeading';
import { useFetch } from '../../hooks/useFetch';
import { useAction } from '../../hooks/useAction';
import { formatMoney } from '../../utils/format';
import { playNewOrderChime } from '../orders/orderChime';
import { getToken } from '../../utils/session';
import { createSocket } from '../../utils/socket';
import OwnerOrderCard from './OwnerOrderCard';

const REFRESH_INTERVAL_MS = 30_000;
const ORDER_FILTERS = [
  {
    key: 'pending',
    label: 'Pending',
    matches: (order) => order.status !== 'cancelled'
      && order.items.some((item) => !['delivered', 'cancelled'].includes(item.status || 'pending'))
  },
  {
    key: 'cancelled',
    label: 'Cancelled',
    matches: (order) => order.status === 'cancelled' || order.items.some((item) => item.status === 'cancelled')
  },
  {
    key: 'served',
    label: 'Served',
    matches: (order) => order.items.some((item) => item.status === 'delivered')
      && order.items.every((item) => ['delivered', 'cancelled'].includes(item.status || 'pending'))
  },
  { key: 'paid', label: 'Paid', matches: (order) => order.paymentStatus === 'paid' },
  {
    key: 'due',
    label: 'Due',
    matches: (order) => order.status !== 'cancelled'
      && ['unpaid', 'partially_paid'].includes(order.paymentStatus)
  },
  { key: 'all', label: 'All', matches: () => true }
];

export default function OwnerDashboardPage() {
  const [tokenSearch, setTokenSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [period, setPeriod] = useState('today');
  const fetchDashboard = useCallback(
    () => getOwnerDashboard({ search: appliedSearch, period }),
    [appliedSearch, period]
  );
  const { data, error, loading, reload } = useFetch(fetchDashboard, 'Could not load your owner dashboard.');
  const action = useAction();
  const [activeFilter, setActiveFilter] = useState('all');
  const [newOrderAlert, setNewOrderAlert] = useState('');

  useEffect(() => {
    const socket = createSocket({ auth: { token: getToken() } });
    socket.on('owner:orders:update', reload);
    let alertTimer;
    const handleNewOrder = ({ tokenNumber, isAddition, items = [] }) => {
      const itemSummary = items.map(({ name, quantity }) => `${name} × ${quantity}`).join(', ');
      setNewOrderAlert(`${isAddition ? 'New items added to' : 'New order for'} token ${tokenNumber}${itemSummary ? `: ${itemSummary}` : ''}`);
      playNewOrderChime();
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate([180, 90, 180]);
      }
      window.clearTimeout(alertTimer);
      alertTimer = window.setTimeout(() => setNewOrderAlert(''), 8000);
      reload();
    };
    socket.on('owner:orders:new', handleNewOrder);
    const interval = window.setInterval(reload, REFRESH_INTERVAL_MS);
    return () => {
      window.clearTimeout(alertTimer);
      window.clearInterval(interval);
      socket.off('owner:orders:update', reload);
      socket.off('owner:orders:new', handleNewOrder);
      socket.disconnect();
    };
  }, [reload]);

  const advanceItem = async (order, item) => {
    if (!['pending', 'preparing', 'ready'].includes(item.status || 'pending')) return;
    const succeeded = await action.run(
      () => updateOwnerItemStatus(order.id, item.product, 'delivered'),
      'Could not update this food item.'
    );
    if (succeeded) reload();
  };

  const addNote = async (order, message) => {
    const succeeded = await action.run(
      () => addOwnerOrderNote(order.id, message),
      'Could not add this order note.'
    );
    if (succeeded) reload();
    return succeeded;
  };

  if (!data) {
    return (
      <div className="page">
        {error ? <ErrorMessage>{error}</ErrorMessage> : <p className="page-loading">Loading your dashboard…</p>}
      </div>
    );
  }

  const { owner, earnings, orders } = data;
  const itemsToServe = orders.reduce((total, order) => total + order.items.filter(
    (item) => !['delivered', 'cancelled'].includes(item.status || 'pending')
  ).length, 0);
  const selectedFilter = ORDER_FILTERS.find(({ key }) => key === activeFilter)
    || ORDER_FILTERS.find(({ key }) => key === 'all');
  const filteredOrders = orders.filter(selectedFilter.matches);

  return (
    <div className="page">
      <PageHeading
        className="owner-page-heading"
        eyebrow={`Owner dashboard · Owner ${owner.code}`}
        title={`Welcome, ${owner.name}`}
      >
        <button className="secondary-button" onClick={reload} disabled={loading}>
          <RefreshCw size={16} /> {loading ? 'Refreshing…' : 'Refresh'}
        </button>
      </PageHeading>
      {newOrderAlert && (
        <div className="mb-3 rounded-xl border border-cm-green/20 bg-cm-green/5 px-4 py-3 text-sm font-bold text-cm-forest" role="status">
          {newOrderAlert}
        </div>
      )}
      <ErrorMessage>{action.error || error}</ErrorMessage>
      <section className="mb-3 flex flex-wrap items-center justify-between gap-3" aria-label="Sales date filter">
        <p className="m-0 text-[12px] font-bold uppercase tracking-[0.1em] text-cm-muted">
          Sales overview · {period === 'today' ? 'Today' : 'Lifetime'}
        </p>
        <div className="inline-flex rounded-xl border border-cm-line bg-white p-0.5 shadow-cm-card" role="group" aria-label="Filter sales overview">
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
      <div className="metric-grid">
        <MetricCard label="Your sales" value={formatMoney(earnings.sales)} type="sales" onClick={() => setActiveFilter('all')} />
        <MetricCard label="Collected" value={formatMoney(earnings.paid)} type="paid" onClick={() => setActiveFilter('paid')} />
        <MetricCard label="Unpaid" value={formatMoney(earnings.unpaid)} type="unpaid" onClick={() => setActiveFilter('due')} />
        <MetricCard label="Items to serve" value={itemsToServe} type="orders" onClick={() => setActiveFilter('pending')} />
      </div>
      <section className="panel owner-orders-panel">
        <div className="owner-orders-heading">
          <h2>Order activity</h2>
          <p>Oldest unserved items appear first, followed by recently updated orders.</p>
        </div>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setAppliedSearch(tokenSearch.trim());
          }}
          className="relative my-3 flex max-w-[500px] items-center gap-2"
        >
          <Search size={15} className="pointer-events-none absolute left-3 text-cm-muted" />
          <input
            type="search"
            value={tokenSearch}
            onChange={(event) => {
              setTokenSearch(event.target.value);
              if (!event.target.value) setAppliedSearch('');
            }}
            placeholder="Search by token number…"
            aria-label="Search owner orders by token number"
            className="min-h-10 w-full rounded-xl border border-cm-line bg-white pl-9 pr-3 text-[13px] outline-none focus:border-cm-green"
          />
          <button
            type="submit"
            className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl border-0 bg-cm-forest px-3 text-xs font-bold text-white hover:bg-cm-forest-mid"
          >
            <Search size={13} /> Search
          </button>
        </form>
        <div className="owner-order-filter-buttons">
          {ORDER_FILTERS.map((filter) => (
            <button
              type="button"
              className={`owner-order-filter-button${activeFilter === filter.key ? ' is-active' : ''}`}
              key={filter.key}
              onClick={() => setActiveFilter(filter.key)}
              aria-pressed={activeFilter === filter.key}
            >
              <span>{filter.label}</span>
              <strong>{orders.filter(filter.matches).length}</strong>
            </button>
          ))}
        </div>
        {filteredOrders.length ? (
          <div className="owner-order-list">
            {filteredOrders.map((order) => (
              <OwnerOrderCard key={order.id} order={order} onAdvanceItem={advanceItem} onAddNote={addNote} />
            ))}
          </div>
        ) : <p className="empty-state">No {selectedFilter.label.toLowerCase()} orders for your items.</p>}
      </section>
    </div>
  );
}
