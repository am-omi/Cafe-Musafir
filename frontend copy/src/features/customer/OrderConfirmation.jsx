import { Bell, Download } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getOrderTokenUrl } from '../../api/orders';
import Brand from '../../components/Brand';
import { formatMoney } from '../../utils/format';

export default function OrderConfirmation({ order, notification }) {
  return (
    <main className="customer-shell">
      {notification && <div className="customer-alert"><Bell size={20} />{notification}</div>}
      <div className="customer-card success-card">
        <Brand compact />
        <div className="success-mark">✓</div>
        <p className="eyebrow">Order confirmed</p>
        <h1>{order.tokenNumber}</h1>
        <p>Table {order.tableNumber} · Status: <strong>{order.status}</strong></p>
        <div className="token-summary">
          {order.items.map((item) => (
            <div key={item.product}><span>{item.name} × {item.quantity}</span><strong>{formatMoney(item.subtotal)}</strong></div>
          ))}
          <div className="token-total"><span>Total</span><strong>{formatMoney(order.totalAmount)}</strong></div>
        </div>
        <a className="primary-button" href={getOrderTokenUrl(order.customerReference)} download>
          <Download size={18} /> Download token PNG
        </a>
        <Link className="secondary-button order-review-link" to="/review">Share your feedback</Link>
      </div>
    </main>
  );
}
