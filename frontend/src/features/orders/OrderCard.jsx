import { Bell, WalletCards } from 'lucide-react';
import StatusBadge from '../../components/StatusBadge';
import { ORDER_STATUSES } from '../../constants/orders';
import { formatMoney } from '../../utils/format';
import OrderItems from './OrderItems';

export default function OrderCard({ order, onPayment, onNotify, onStatusChange }) {
  return (
    <article className="order-card">
      <div className="order-card-head">
        <div><strong>{order.tokenNumber}</strong><span>Table {order.tableNumber}</span></div>
        <StatusBadge status={order.status} />
      </div>
      <OrderItems items={order.items} />
      <div className="order-card-foot">
        <strong>{formatMoney(order.totalAmount)}</strong>
        <div>
          <button onClick={() => onPayment(order)}><WalletCards size={15} /> Payment</button>
          <button onClick={() => onNotify(order)}><Bell size={15} /> Notify</button>
          <select aria-label="Order status" value={order.status} onChange={(event) => onStatusChange(order, event.target.value)}>
            {ORDER_STATUSES.map((status) => <option key={status}>{status}</option>)}
          </select>
        </div>
      </div>
    </article>
  );
}
