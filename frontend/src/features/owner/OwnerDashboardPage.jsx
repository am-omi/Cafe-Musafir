import { useEffect } from 'react';
import { RefreshCw } from 'lucide-react';
import { getOwnerDashboard } from '../../api/reports';
import ErrorMessage from '../../components/ErrorMessage';
import MetricCard from '../../components/MetricCard';
import PageHeading from '../../components/PageHeading';
import { ORDER_STATUSES } from '../../constants/orders';
import { useFetch } from '../../hooks/useFetch';
import { capitalize, formatMoney } from '../../utils/format';
import OwnerOrderCard from './OwnerOrderCard';

const REFRESH_INTERVAL_MS = 30_000;

export default function OwnerDashboardPage() {
  const { data, error, loading, reload } = useFetch(getOwnerDashboard, 'Could not load your owner dashboard.');

  useEffect(() => {
    const interval = window.setInterval(reload, REFRESH_INTERVAL_MS);
    return () => window.clearInterval(interval);
  }, [reload]);

  if (!data) {
    return (
      <div className="page">
        {error ? <ErrorMessage>{error}</ErrorMessage> : <p className="page-loading">Loading your dashboard…</p>}
      </div>
    );
  }

  const { owner, earnings, orderCounts, orders } = data;
  const ordersToPrepare = (orderCounts.pending || 0) + (orderCounts.preparing || 0);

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
      <ErrorMessage>{error}</ErrorMessage>
      <div className="metric-grid">
        <MetricCard label="Your sales" value={formatMoney(earnings.sales)} type="sales" />
        <MetricCard label="Collected" value={formatMoney(earnings.paid)} type="paid" />
        <MetricCard label="Unpaid" value={formatMoney(earnings.unpaid)} type="unpaid" />
        <MetricCard label="Orders to prepare" value={ordersToPrepare} type="orders" />
      </div>
      <div className="status-grid owner-status-grid">
        {ORDER_STATUSES.map((status) => (
          <div key={status}><span>{capitalize(status)}</span><strong>{orderCounts[status] || 0}</strong></div>
        ))}
      </div>
      <section className="panel owner-orders-panel">
        <div className="owner-orders-heading">
          <h2>Orders for your menu items</h2>
          <p>Only your items and earnings are shown.</p>
        </div>
        {orders.length ? (
          <div className="owner-order-list">
            {orders.map((order) => <OwnerOrderCard key={order.id} order={order} />)}
          </div>
        ) : <p className="empty-state">No orders for your items yet.</p>}
      </section>
    </div>
  );
}
