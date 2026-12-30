import { formatMoney } from '../../utils/format';

export default function OrderItems({ items }) {
  return (
    <div className="order-items">
      {items.map((item, index) => (
        <div key={`${item.name}-${index}`}>
          <span>{item.name} × {item.quantity}</span>
          <strong>{formatMoney(item.subtotal)}</strong>
        </div>
      ))}
    </div>
  );
}
