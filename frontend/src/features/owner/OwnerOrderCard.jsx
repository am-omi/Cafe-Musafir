import StatusBadge from '../../components/StatusBadge';
import OrderNotes from '../../components/OrderNotes';
import { formatDateTime, formatMoney, getOrderTableName } from '../../utils/format';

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

function getItemBatches(order) {
  const batches = new Map();
  for (const item of order.items) {
    const addedAt = item.addedAt || order.createdAt;
    const key = item.batchId || String(addedAt);
    if (!batches.has(key)) batches.set(key, { addedAt, items: [] });
    batches.get(key).items.push(item);
  }
  return [...batches.entries()]
    .map(([id, batch]) => ({ id, ...batch }))
    .sort((first, second) => new Date(second.addedAt) - new Date(first.addedAt));
}

export default function OwnerOrderCard({ order, onAdvanceItem, onAddNote }) {
  const itemBatches = getItemBatches(order);
  const originalBatch = itemBatches.reduce((earliest, batch) => (
    !earliest || new Date(batch.addedAt) < new Date(earliest.addedAt) ? batch : earliest
  ), null);
  return (
    <article className="order-card">
      <div className="order-card-head">
        <div>
          <strong className="token-number-highlight">Token No. {order.tokenNumber}</strong>
          <span className="owner-order-table-meta">
            <span className={order.tableName || order.table?.name || order.tableNumber ? 'table-number-highlight' : ''}>
              {getOrderTableName(order)}
            </span>
            {' · '}{formatDateTime(order.createdAt)}
          </span>
        </div>
        <StatusBadge status={order.status} />
      </div>
      <div className="owner-item-list">
        {itemBatches.map((batch) => (
          <section className="owner-item-batch" key={batch.id}>
            <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-cm-muted">
              <span>{batch.id === originalBatch?.id ? 'Original order' : 'Added items'}</span>
              <time>{formatDateTime(batch.addedAt)}</time>
            </div>
            {batch.items.map((item, index) => {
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
          </section>
        ))}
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
