import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { getErrorMessage } from '../../api/client';
import { getMenu } from '../../api/products';
import { clearSession, getCurrentOrder, placeOrder } from '../../api/orders';
import Brand from '../../components/Brand';
import { MAX_ITEM_QUANTITY } from '../../constants/orders';
import { createIdempotencyKey } from '../../utils/idempotencyKey';
import { joinCustomerRoom, onCustomerNotification, onOrderUpdate } from '../../utils/socket';
import CustomerMenu from './CustomerMenu';
import OrderPreview from './OrderPreview';
import RunningBill from './RunningBill';

export default function CustomerOrderPage() {
  const { qrIdentifier } = useParams();
  const [table, setTable] = useState(null);
  const [products, setProducts] = useState([]);
  const [cart, setCart] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [order, setOrder] = useState(null);
  const [notification, setNotification] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  // Load menu and any existing open order
  useEffect(() => {
    Promise.all([
      getMenu(qrIdentifier),
      getCurrentOrder()
    ])
      .then(([menu, existingOrder]) => {
        setTable(menu.table);
        setProducts(menu.products);
        if (existingOrder) setOrder(existingOrder);
      })
      .catch((failure) => setError(getErrorMessage(failure, 'Could not open this menu')))
      .finally(() => setLoading(false));
  }, [qrIdentifier]);

  // Listen to socket events when we have an order
  const customerReference = order?.customerReference;
  useEffect(() => {
    if (!customerReference) return undefined;
    joinCustomerRoom(customerReference);

    const unsubNotification = onCustomerNotification(({ message }) => setNotification(message));
    const unsubOrder = onOrderUpdate((updated) => {
      setOrder(updated);
      // When payment is confirmed, the session is closed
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
        {
          qrIdentifier,
          items: cartItems.map(({ product, quantity }) => ({ product: product._id, quantity }))
        },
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
    return <div className="center-state"><Brand /><p>Loading menu…</p></div>;
  }

  if (error && !table) {
    return <div className="center-state"><Brand /><p className="error-text">{error}</p></div>;
  }

  // Show bill only after order is closed (paid or cancelled)
  const isClosed = order?.orderStatus === 'closed';

  return (
    <>
      {/* Running bill shown when there's an active or recently closed order */}
      {order && (
        <RunningBill
          order={order}
          notification={notification}
          onStartNewOrder={isClosed ? startNewOrder : undefined}
        />
      )}

      {/* Menu shown when no order yet, or order is still open for additions */}
      {(!order || !isClosed) && (
        <CustomerMenu
          table={table}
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
          onConfirm={submitOrder}
          onCancel={closePreview}
          submitting={submitting}
        />
      )}
    </>
  );
}
