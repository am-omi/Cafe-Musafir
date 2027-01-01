import { formatMoney } from '../../utils/format';

const STATUS_LABELS = {
  pending: 'Pending',
  preparing: 'Preparing',
  ready: 'Ready',
  delivered: 'Served',
  cancelled: 'Cancelled'
};

export default function OrderItems({ items, canCancel = false, onCancelItem }) {
  return (
    <div className="order-items">
      {items.map((item, index) => (
        <div className="order-item-row" key={`${item.product || item.name}-${index}`}>
          <span className="order-item-name">{item.name} × {item.quantity}</span>
          {item.status && (
            <span className={`item-fulfillment item-fulfillment-${item.status}`}>
              {STATUS_LABELS[item.status] || item.status}
            </span>
          )}
          {item.subtotal !== undefined && <strong>{formatMoney(item.subtotal)}</strong>}
          {canCancel && onCancelItem && !['delivered', 'cancelled'].includes(item.status) && (
            <button
              type="button"
              className="cancel-item-button"
              onClick={() => onCancelItem(item)}
              aria-label={`Cancel ${item.name}`}
            >
              Cancel item
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
