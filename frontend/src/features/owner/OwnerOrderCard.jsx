import StatusBadge from '../../components/StatusBadge';
import OrderNotes from '../../components/OrderNotes';
import { formatDateTime, formatMoney } from '../../utils/format';

const ITEM_STATUS_LABELS = {
  pending: 'Pending',
  preparing: 'Preparing',
  ready: 'Ready',
  delivered: 'Served',
  cancelled: 'Cancelled'
};

const NEXT_STATUS = {
  pending: 'Mark served',
  preparing: 'Mark served',
  ready: 'Mark served'
};

export default function OwnerOrderCard({ order, onAdvanceItem, onAddNote }) {
  return (
    <article className="order-card">
      <div className="order-card-head">
        <div><strong>Token No. {order.tokenNumber}</strong><span>{order.tableName || (order.tableNumber ? `Table ${order.tableNumber}` : 'Walk-in')} · {formatDateTime(order.createdAt)}</span></div>
        <StatusBadge status={order.status} />
      </div>
      <div className="owner-item-list">
        {order.items.map((item, index) => {
          const status = item.status || 'pending';
          const nextLabel = NEXT_STATUS[status];
          return (
            <div className="owner-item-row" key={`${item.product || item.name}-${index}`}>
              <div className="owner-item-details">
                <strong>{item.name} × {item.quantity}</strong>
                <span className={`item-fulfillment item-fulfillment-${status}`}>
                  {ITEM_STATUS_LABELS[status] || status}
                </span>
              </div>
              {status !== 'cancelled' && (
                <div className="owner-item-actions">
                  {nextLabel && order.status !== 'cancelled' && (
                    <button type="button" className="owner-item-action" onClick={() => onAdvanceItem(order, item)}>
                      {nextLabel}
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div className="owner-order-foot">
        <span>Payment: {order.paymentStatus.replace('_', ' ')}</span>
        <strong>Your sales: {formatMoney(order.sales)}</strong>
      </div>
      <div className="mt-3">
        <OrderNotes
          notes={order.notes}
          onSubmit={(message) => onAddNote(order, message)}
          disabled={order.status === 'cancelled' || order.orderStatus === 'closed'}
          presentation="popup"
        />
      </div>
    </article>
  );
}
