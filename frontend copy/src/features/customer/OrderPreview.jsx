import { X } from 'lucide-react';
import { formatMoney } from '../../utils/format';

export default function OrderPreview({ items, onConfirm, onCancel, submitting }) {
  const total = items.reduce((sum, { product, quantity }) => sum + product.price * quantity, 0);

  return (
    <div className="order-preview-overlay">
      <div className="order-preview">
        <header className="preview-header">
          <h2>Confirm Your Order</h2>
          <button type="button" className="close-button" onClick={onCancel} aria-label="Close">
            <X size={24} />
          </button>
        </header>

        <div className="preview-items">
          {items.map(({ product, quantity }) => (
            <div key={product._id} className="preview-item">
              <div className="preview-item-info">
                <span className="preview-item-name">{product.name}</span>
                <span className="preview-item-price">{formatMoney(product.price)} each</span>
              </div>
              <div className="preview-item-qty">× {quantity}</div>
              <div className="preview-item-subtotal">{formatMoney(product.price * quantity)}</div>
            </div>
          ))}
        </div>

        <div className="preview-total">
          <span>Total</span>
          <strong>{formatMoney(total)}</strong>
        </div>

        <div className="preview-actions">
          <button type="button" className="secondary-button" onClick={onCancel} disabled={submitting}>
            Go Back
          </button>
          <button type="button" className="primary-button" onClick={onConfirm} disabled={submitting}>
            {submitting ? 'Placing Order...' : 'Confirm Order'}
          </button>
        </div>
      </div>
    </div>
  );
}
