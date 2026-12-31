import StatusBadge from '../../components/StatusBadge';
import { formatDateTime, formatMoney } from '../../utils/format';
import OrderItems from '../orders/OrderItems';

export default function OwnerOrderCard({ order }) {
  return (
    <article className="order-card">
      <div className="order-card-head">
        <div><strong>{order.tokenNumber}</strong><span>Table {order.tableNumber} · {formatDateTime(order.createdAt)}</span></div>
        <StatusBadge status={order.status} />
      </div>
      <OrderItems items={order.items} />
      <div className="owner-order-foot">
        <span>Payment: {order.paymentStatus.replace('_', ' ')}</span>
        <strong>Your sales: {formatMoney(order.sales)}</strong>
      </div>
    </article>
  );
}
