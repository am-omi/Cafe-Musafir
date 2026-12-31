import { ChevronRight, ShoppingBag } from 'lucide-react';
import { formatMoney } from '../../utils/format';

export default function CartBar({ items, disabled, isAddition, onSubmit }) {
  const count = items.reduce((sum, { quantity }) => sum + quantity, 0);
  const total = items.reduce((sum, { product, quantity }) => sum + product.price * quantity, 0);
  const label = isAddition ? 'Add to order' : 'Place order';

  return (
    <aside className="cart-bar">
      <div><ShoppingBag size={20} /><strong>{count} items</strong></div>
      <button onClick={onSubmit} disabled={disabled}>
        {label} · {formatMoney(total)} <ChevronRight size={18} />
      </button>
    </aside>
  );
}
