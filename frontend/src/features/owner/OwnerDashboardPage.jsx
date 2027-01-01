import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { cancelOwnerOrderItem, updateOwnerItemStatus } from '../../api/orders';
import { getOwnerDashboard } from '../../api/reports';
import ErrorMessage from '../../components/ErrorMessage';
import Dialog from '../../components/Dialog';
import MetricCard from '../../components/MetricCard';
import PageHeading from '../../components/PageHeading';
import { useFetch } from '../../hooks/useFetch';
import { useAction } from '../../hooks/useAction';
import { formatMoney } from '../../utils/format';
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
  { key: 'all', label: 'All', matches: () => true }
];

export default function OwnerDashboardPage() {
  const { data, error, loading, reload } = useFetch(getOwnerDashboard, 'Could not load your owner dashboard.');
  const action = useAction();
  const [openFilter, setOpenFilter] = useState('');

  useEffect(() => {
    const socket = createSocket({ auth: { token: getToken() } });
    socket.on('owner:orders:update', reload);
    const interval = window.setInterval(reload, REFRESH_INTERVAL_MS);
    return () => {
      window.clearInterval(interval);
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

  const cancelItem = async (order, item) => {
    if (!window.confirm(`Cancel all pending ${item.name} items from order ${order.tokenNumber}?`)) return;
    const succeeded = await action.run(
      () => cancelOwnerOrderItem(order.id, item.product),
      'Could not cancel this food item.'
    );
    if (succeeded) reload();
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
  const selectedFilter = ORDER_FILTERS.find(({ key }) => key === openFilter);
  const filteredOrders = selectedFilter ? orders.filter(selectedFilter.matches) : [];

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
      <ErrorMessage>{action.error || error}</ErrorMessage>
      <div className="metric-grid">
        <MetricCard label="Your sales" value={formatMoney(earnings.sales)} type="sales" />
        <MetricCard label="Collected" value={formatMoney(earnings.paid)} type="paid" />
        <MetricCard label="Unpaid" value={formatMoney(earnings.unpaid)} type="unpaid" />
        <MetricCard label="Items to serve" value={itemsToServe} type="orders" />
      </div>
      <section className="panel owner-orders-panel">
        <div className="owner-orders-heading">
          <h2>Order activity</h2>
          <p>Open a view to review your items and update their status.</p>
        </div>
        <div className="owner-order-filter-buttons">
          {ORDER_FILTERS.map((filter) => (
            <button
              type="button"
              className="owner-order-filter-button"
              key={filter.key}
              onClick={() => setOpenFilter(filter.key)}
              aria-haspopup="dialog"
            >
              <span>{filter.label}</span>
              <strong>{orders.filter(filter.matches).length}</strong>
            </button>
          ))}
        </div>
      </section>
      {selectedFilter && (
        <Dialog eyebrow="Owner orders" title={`${selectedFilter.label} orders`} onClose={() => setOpenFilter('')}>
          <ErrorMessage>{action.error}</ErrorMessage>
          {filteredOrders.length ? (
            <div className="owner-order-list">
              {filteredOrders.map((order) => (
                <OwnerOrderCard key={order.id} order={order} onAdvanceItem={advanceItem} onCancelItem={cancelItem} />
              ))}
            </div>
          ) : <p className="empty-state">No {selectedFilter.label.toLowerCase()} orders for your items.</p>}
        </Dialog>
      )}
    </div>
  );
}
