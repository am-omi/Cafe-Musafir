import { useCallback, useState } from 'react';
import { getAdminDashboard } from '../../api/reports';
import ErrorMessage from '../../components/ErrorMessage';
import MetricCard from '../../components/MetricCard';
import PageHeading from '../../components/PageHeading';
import { ORDER_STATUSES } from '../../constants/orders';
import { useFetch } from '../../hooks/useFetch';
import { capitalize, formatMoney } from '../../utils/format';
import OrderTable from '../orders/OrderTable';
import OrdersDialog from './OrdersDialog';

export default function DashboardPage() {
  const { data, error } = useFetch(getAdminDashboard, 'Could not load the dashboard.');
  const [dialog, setDialog] = useState(null);
  const closeDialog = useCallback(() => setDialog(null), []);

  if (error) return <div className="page"><ErrorMessage>{error}</ErrorMessage></div>;
  if (!data) return <div className="page-loading">Loading dashboard…</div>;
  const { stats, recentOrders, ownerSales } = data;

  return (
    <div className="page">
      <PageHeading eyebrow="Overview" title="Good day, Musafir team" />
      <div className="metric-grid">
        <MetricCard label="Total sales" value={formatMoney(stats.totalSales)} type="sales" />
        <MetricCard label="Paid" value={formatMoney(stats.paidAmount)} type="paid" />
        <MetricCard label="Unpaid" value={formatMoney(stats.unpaidAmount)} type="unpaid" />
        <MetricCard
          label="Total orders"
          value={stats.totalOrders}
          type="orders"
          onClick={() => setDialog({ title: 'All orders', filters: {} })}
        />
      </div>
      <div className="status-grid">
        {ORDER_STATUSES.map((status) => (
          <button type="button" key={status} onClick={() => setDialog({ title: `${capitalize(status)} orders`, filters: { status } })}>
            <span>{capitalize(status)}</span><strong>{stats[status]}</strong>
          </button>
        ))}
      </div>
      <div className="dashboard-grid">
        <section className="panel">
          <h2>Recent orders</h2>
          <OrderTable orders={recentOrders} compact />
        </section>
        <section className="panel">
          <h2>Owner-wise sales</h2>
          <div className="owner-list">
            {ownerSales.map((owner) => (
              <button
                className="owner-sales-button"
                type="button"
                key={owner._id}
                onClick={() => setDialog({ title: `${owner.name} orders`, filters: { owner: owner._id } })}
              >
                <div><strong>{owner.name}</strong><span>{formatMoney(owner.sales)}</span></div>
                <p>Paid {formatMoney(owner.paid)} · Unpaid {formatMoney(owner.unpaid)}</p>
              </button>
            ))}
          </div>
        </section>
      </div>
      {dialog && <OrdersDialog title={dialog.title} filters={dialog.filters} onClose={closeDialog} />}
    </div>
  );
}
