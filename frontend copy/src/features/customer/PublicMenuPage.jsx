import { useEffect, useMemo, useState } from 'react';
import { getErrorMessage } from '../../api/client';
import { clearSession, getCurrentOrder, placeOrder } from '../../api/orders';
import { getPublicMenu } from '../../api/products';
import Brand from '../../components/Brand';
import { MAX_ITEM_QUANTITY } from '../../constants/orders';
import { createIdempotencyKey } from '../../utils/idempotencyKey';
import { joinCustomerRoom, onCustomerNotification, onOrderUpdate } from '../../utils/socket';
import CartBar from './CartBar';
import MenuProductCard from './MenuProductCard';
import OrderPreview from './OrderPreview';
import RunningBill from './RunningBill';

export default function PublicMenuPage() {
  const [products, setProducts] = useState([]);
  const [cart, setCart] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [order, setOrder] = useState(null);
  const [notification, setNotification] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  // Load products and any existing open order
  useEffect(() => {
    Promise.all([getPublicMenu(), getCurrentOrder()])
      .then(([menuProducts, existingOrder]) => {
        setProducts(menuProducts);
        if (existingOrder) setOrder(existingOrder);
      })
      .catch((failure) => setError(getErrorMessage(failure, 'Could not load menu')))
      .finally(() => setLoading(false));
  }, []);

  // Listen to socket events when we have an order
  const customerReference = order?.customerReference;
  useEffect(() => {
    if (!customerReference) return undefined;
    joinCustomerRoom(customerReference);

    const unsubNotification = onCustomerNotification(({ message }) => setNotification(message));
    const unsubOrder = onOrderUpdate((updated) => {
      setOrder(updated);
      if (updated.orderStatus === 'closed') {
        clearSession();
        setNotification(updated.paymentStatus === 'paid'
          ? 'Payment confirmed! Thank you for your order.'
          : 'This order has been closed.');
      }
    });

    return () => {
      unsubNotification();
      unsubOrder();
    };
  }, [customerReference]);

  const categories = useMemo(
    () => [...new Set(products.map((p) => p.category))],
    [products]
  );

  const cartItems = useMemo(
    () => products
      .filter((product) => cart[product._id])
      .map((product) => ({ product, quantity: cart[product._id] })),
    [products, cart]
  );

  const changeQuantity = (productId, delta) => {
    setCart(({ [productId]: quantity = 0, ...others }) => {
      const next = Math.min(quantity + delta, MAX_ITEM_QUANTITY);
      return next > 0 ? { ...others, [productId]: next } : others;
    });
  };

  const openPreview = () => setShowPreview(true);
  const closePreview = () => setShowPreview(false);

  const submitOrder = async () => {
    setSubmitting(true);
    setError('');
    try {
      const result = await placeOrder(
        { items: cartItems.map(({ product, quantity }) => ({ product: product._id, quantity })) },
        createIdempotencyKey()
      );
      setOrder(result);
      setCart({});
      setShowPreview(false);
    } catch (failure) {
      setError(getErrorMessage(failure, 'Order could not be placed'));
      setShowPreview(false);
    } finally {
      setSubmitting(false);
    }
  };

  const startNewOrder = () => {
    setOrder(null);
    setNotification('');
    setError('');
  };

  if (loading) {
    return <div className="center-state"><Brand /><p>Loading menu...</p></div>;
  }

  if (error && products.length === 0) {
    return <div className="center-state"><Brand /><p className="error-text">{error}</p></div>;
  }

  const isClosed = order?.orderStatus === 'closed';

  return (
    <>
      {/* Running bill shown when there's an order */}
      {order && (
        <RunningBill
          order={order}
          notification={notification}
          onStartNewOrder={isClosed ? startNewOrder : undefined}
        />
      )}

      {/* Menu shown when no order yet, or order is still open for additions */}
      {(!order || !isClosed) && (
        <main className="customer-shell">
          <header className="customer-header">
            <Brand />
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
                      onChangeQuantity={(delta) => changeQuantity(product._id, delta)}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
          {cartItems.length > 0 && (
            <CartBar items={cartItems} disabled={submitting} isAddition={!!order} onSubmit={openPreview} />
          )}
        </main>
      )}

      {/* Order confirmation preview */}
      {showPreview && (
        <OrderPreview
          items={cartItems}
          onConfirm={submitOrder}
          onCancel={closePreview}
          submitting={submitting}
        />
      )}
    </>
  );
}
