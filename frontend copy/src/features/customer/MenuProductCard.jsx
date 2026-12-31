import { Minus, Plus, UtensilsCrossed } from 'lucide-react';
import { formatMoney } from '../../utils/format';

export default function MenuProductCard({ product, quantity, onChangeQuantity }) {
  return (
    <article className="product-card">
      {product.imageUrl
        ? <img src={product.imageUrl} alt={product.name} />
        : <div className="product-placeholder"><UtensilsCrossed /></div>}
      <div className="product-info">
        <h3>{product.name}</h3>
        {product.description && <p>{product.description}</p>}
        <div className="product-bottom">
          <strong>{formatMoney(product.price)}</strong>
          {quantity ? (
            <div className="quantity">
              <button onClick={() => onChangeQuantity(-1)} aria-label="Decrease"><Minus size={15} /></button>
              <span>{quantity}</span>
              <button onClick={() => onChangeQuantity(1)} aria-label="Increase"><Plus size={15} /></button>
            </div>
          ) : (
            <button className="add-button" onClick={() => onChangeQuantity(1)}>Add</button>
          )}
        </div>
      </div>
    </article>
  );
}
