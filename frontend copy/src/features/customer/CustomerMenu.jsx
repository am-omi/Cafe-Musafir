import { Table2 } from 'lucide-react';
import Brand from '../../components/Brand';
import CartBar from './CartBar';
import MenuProductCard from './MenuProductCard';

export default function CustomerMenu({ table, products, cart, cartItems, submitting, error, hasRunningOrder, onChangeQuantity, onSubmit }) {
  const categories = [...new Set(products.map((product) => product.category))];

  return (
    <main className="customer-shell">
      <header className="customer-header">
        <Brand />
        <div className="table-pill"><Table2 size={17} /> Table {table.number}</div>
      </header>
      {error && <p className="customer-error">{error}</p>}
      <section className="category-strip">
        {categories.map((category) => <a key={category} href={`#${category}`}>{category}</a>)}
      </section>
      <div className="menu-grid">
        {categories.map((category) => (
          <section className="category-section" id={category} key={category}>
            <h2>{category}</h2>
            <div className="product-grid">
              {products.filter((product) => product.category === category).map((product) => (
                <MenuProductCard
                  key={product._id}
                  product={product}
                  quantity={cart[product._id] || 0}
                  onChangeQuantity={(delta) => onChangeQuantity(product._id, delta)}
                />
              ))}
            </div>
          </section>
        ))}
      </div>
      {cartItems.length > 0 && (
        <CartBar items={cartItems} disabled={submitting} isAddition={hasRunningOrder} onSubmit={onSubmit} />
      )}
    </main>
  );
}
