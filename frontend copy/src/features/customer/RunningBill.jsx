import { Bell, Calendar, CheckCircle, ClipboardCopy, XCircle } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import Brand from '../../components/Brand';
import { formatMoney } from '../../utils/format';

function formatDateTime(dateString) {
  if (!dateString) return '';
  const date = new Date(dateString);
  return date.toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function StatusBadge({ order }) {
  if (order.paymentStatus === 'paid') {
    return <span className="bill-status paid"><CheckCircle size={16} /> Paid</span>;
  }
  if (order.status === 'cancelled') {
    return <span className="bill-status cancelled"><XCircle size={16} /> Cancelled</span>;
  }
  return <span className="bill-status unpaid">Unpaid · ৳{order.remainingAmount}</span>;
}

export default function RunningBill({ order, notification, onStartNewOrder }) {
  const [copied, setCopied] = useState(false);

  const copyOrderId = async () => {
    try {
      await navigator.clipboard.writeText(order.tokenNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API not available
    }
  };

  const isClosed = order.orderStatus === 'closed';
  const isPaid = order.paymentStatus === 'paid';

  return (
    <section className={`running-bill ${isClosed ? 'closed' : 'open'}`}>
      {notification && (
        <div className="customer-alert">
          <Bell size={18} />
          <span>{notification}</span>
        </div>
      )}

      <header className="bill-header">
        <Brand compact />
        <div className="bill-id-row">
          <h2 className="bill-order-id">{order.tokenNumber}</h2>
          <button
            type="button"
            className="copy-button"
            onClick={copyOrderId}
            aria-label="Copy order ID"
          >
            <ClipboardCopy size={18} />
            {copied ? 'Copied!' : 'Copy'}
          </button>
        </div>
        <p className="bill-meta">
          {order.tableNumber && <span>Table {order.tableNumber} · </span>}
          <StatusBadge order={order} />
        </p>
        <p className="bill-date">
          <Calendar size={14} />
          Ordered: {formatDateTime(order.createdAt)}
        </p>
      </header>

      <div className="bill-items">
        {order.items.map((item) => (
          <div key={`${item.product}-${item.price}`} className="bill-item">
            <span className="item-name">{item.name}</span>
            <span className="item-qty">× {item.quantity}</span>
            <span className="item-price">{formatMoney(item.subtotal)}</span>
          </div>
        ))}
      </div>

      <div className="bill-total">
        <span>Total</span>
        <strong>{formatMoney(order.totalAmount)}</strong>
      </div>

      {!isClosed && (
        <p className="bill-hint">
          Tell the staff your order ID <strong>{order.tokenNumber}</strong> to pay.
          You can add more items below.
        </p>
      )}

      {isPaid && (
        <div className="bill-paid-message">
          <CheckCircle size={32} />
          <p>Payment Confirmed!</p>
          <p className="bill-paid-date">
            <Calendar size={14} />
            {formatDateTime(order.paymentTimestamp || order.closedAt || order.updatedAt)}
          </p>
        </div>
      )}

      {isClosed && (
        <div className="bill-actions">
          {onStartNewOrder && (
            <button type="button" className="primary-button" onClick={onStartNewOrder}>
              Start new order
            </button>
          )}
          <Link className="secondary-button" to="/review">Leave feedback</Link>
        </div>
      )}
    </section>
  );
}
