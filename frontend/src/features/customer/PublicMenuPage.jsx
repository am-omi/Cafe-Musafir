import { useEffect, useMemo, useState } from 'react';
import { getErrorMessage } from '../../api/client';
import { addCustomerOrderNote, clearSession, getCurrentOrder, placeOrder } from '../../api/orders';
import { getPublicMenu } from '../../api/products';
import Brand from '../../components/Brand';
import { MAX_ITEM_QUANTITY } from '../../constants/orders';
import { createIdempotencyKey } from '../../utils/idempotencyKey';
import { joinCustomerRoom, onCustomerNotification, onOrderUpdate } from '../../utils/socket';
import CustomerMenu from './CustomerMenu';
import MenuSkeleton from './MenuSkeleton';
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

  const loadMenu = () => {
    setLoading(true);
    setError('');
    Promise.all([getPublicMenu(), getCurrentOrder()])
      .then(([menuProducts, existingOrder]) => {
        setProducts(menuProducts);
        if (existingOrder) setOrder(existingOrder);
      })
      .catch((failure) => setError(getErrorMessage(failure, 'Could not load menu')))
      .finally(() => setLoading(false));
  };

  // Load products and any existing open order
  useEffect(() => {
    loadMenu();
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

  const cartItems = useMemo(
    () => products
      .filter((product) => cart[product._id])
      .map((product) => ({ product, quantity: cart[product._id] })),
    [products, cart]
  );

  // Close review sheet automatically if user removes the last item inside it
  useEffect(() => {
    if (showPreview && cartItems.length === 0) {
      setShowPreview(false);
    }
  }, [showPreview, cartItems.length]);

  const changeQuantity = (productId, delta) => {
    setCart(({ [productId]: quantity = 0, ...others }) => {
      const next = Math.min(quantity + delta, MAX_ITEM_QUANTITY);
      return next > 0 ? { ...others, [productId]: next } : others;
    });
  };

  const openPreview = () => setShowPreview(true);
  const closePreview = () => setShowPreview(false);

  const submitOrder = async (note = '') => {
    setSubmitting(true);
    setError('');
    try {
      const result = await placeOrder(
        { items: cartItems.map(({ product, quantity }) => ({ product: product._id, quantity })), note },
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

  const addOrderNote = async (message) => {
    const updated = await addCustomerOrderNote(message);
    setOrder(updated);
    return true;
  };

  const startNewOrder = () => {
    setOrder(null);
    setNotification('');
    setError('');
  };

  if (loading) {
    return <MenuSkeleton subtitle="Freshly crafted menu" />;
  }

  if (error && products.length === 0) {
    return (
      <div className="grid min-h-dvh place-content-center justify-items-center gap-3.5 bg-cm-canvas px-5 py-7 text-center font-sans text-cm-ink">
        <Brand variant="customer" subtitle="Freshly crafted menu" />
        <p className="m-0 max-w-[340px] font-semibold text-[#9b2628]">{error}</p>
        <button
          type="button"
          onClick={loadMenu}
          className="inline-flex min-h-[42px] items-center justify-center rounded-xl border-0 bg-cm-forest px-5 font-bold text-[#fffdf8] shadow-[0_4px_12px_rgba(62,21,22,0.2)] transition hover:bg-cm-forest-mid"
        >
          Try again
        </button>
      </div>
    );
  }

  const isClosed = order?.orderStatus === 'closed';

  return (
    <>
      {/* Running bill shown when there's an order */}
      {order && (
        <RunningBill
          order={order}
          notification={notification}
          onAddNote={addOrderNote}
          onStartNewOrder={isClosed ? startNewOrder : undefined}
        />
      )}

      {/* Menu shown when no order yet, or order is still open for additions */}
      {(!order || !isClosed) && (
        <CustomerMenu
          products={products}
          cart={cart}
          cartItems={cartItems}
          submitting={submitting}
          error={error}
          hasRunningOrder={!!order}
          onChangeQuantity={changeQuantity}
          onSubmit={openPreview}
        />
      )}

      {/* Order confirmation preview */}
      {showPreview && (
        <OrderPreview
          items={cartItems}
          isAddition={!!order}
          onChangeQuantity={changeQuantity}
          onConfirm={submitOrder}
          onCancel={closePreview}
          submitting={submitting}
        />
      )}
    </>
  );
}
