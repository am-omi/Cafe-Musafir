import { Bell, CheckCircle, WalletCards } from 'lucide-react';
import StatusBadge from '../../components/StatusBadge';
import { ORDER_STATUSES } from '../../constants/orders';
import { formatMoney } from '../../utils/format';
import OrderItems from './OrderItems';

function PaymentBadge({ order }) {
  if (order.paymentStatus === 'paid') {
    return <span className="payment-badge paid">Paid</span>;
  }
  if (order.paymentStatus === 'partially_paid') {
    return <span className="payment-badge partial">৳{order.paidAmount} paid</span>;
  }
  return <span className="payment-badge unpaid">Unpaid</span>;
}

export default function OrderCard({ order, onPayment, onMarkPaid, onNotify, onStatusChange }) {
  const canMarkPaid = order.paymentStatus !== 'paid' && order.status !== 'cancelled';

  return (
    <article className="order-card">
      <div className="order-card-head">
        <div><strong>{order.tokenNumber}</strong><span>Table {order.tableNumber}</span></div>
        <div className="order-badges">
          <PaymentBadge order={order} />
          <StatusBadge status={order.status} />
        </div>
      </div>
      <OrderItems items={order.items} />
      <div className="order-card-foot">
        <div className="order-totals">
          <strong>{formatMoney(order.totalAmount)}</strong>
          {order.remainingAmount > 0 && (
            <span className="remaining">Due: {formatMoney(order.remainingAmount)}</span>
          )}
        </div>
        <div className="order-actions">
          {canMarkPaid && (
            <button className="mark-paid-button" onClick={() => onMarkPaid(order)}>
              <CheckCircle size={15} /> Mark as Paid
            </button>
          )}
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
