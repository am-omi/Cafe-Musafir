import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { getErrorMessage } from '../../api/client';
import { getMenu, placeOrder } from '../../api/orders';
import Brand from '../../components/Brand';
import { MAX_ITEM_QUANTITY } from '../../constants/orders';
import { createIdempotencyKey } from '../../utils/idempotencyKey';
import { createSocket } from '../../utils/socket';
import CustomerMenu from './CustomerMenu';
import OrderConfirmation from './OrderConfirmation';

export default function CustomerOrderPage() {
  const { qrIdentifier } = useParams();
  const [table, setTable] = useState(null);
  const [products, setProducts] = useState([]);
  const [cart, setCart] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [order, setOrder] = useState(null);
  const [notification, setNotification] = useState('');

  useEffect(() => {
    getMenu(qrIdentifier)
      .then((menu) => {
        setTable(menu.table);
        setProducts(menu.products);
      })
      .catch((failure) => setError(getErrorMessage(failure, 'Could not open this menu')))
      .finally(() => setLoading(false));
  }, [qrIdentifier]);

  const customerReference = order?.customerReference;
  useEffect(() => {
    if (!customerReference) return undefined;
    const socket = createSocket();
    socket.emit('customer:join', customerReference);
    socket.on('customer:notification', ({ message }) => setNotification(message));
    socket.on('order:update', setOrder);
    return () => socket.disconnect();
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

  const submitOrder = async () => {
    setLoading(true);
    try {
      setOrder(await placeOrder({
        qrIdentifier,
        idempotencyKey: createIdempotencyKey(),
        items: cartItems.map(({ product, quantity }) => ({ product: product._id, quantity }))
      }));
      setCart({});
    } catch (failure) {
      setError(getErrorMessage(failure, 'Order could not be placed'));
    } finally {
      setLoading(false);
    }
  };

  if (order) return <OrderConfirmation order={order} notification={notification} />;
  if (error) return <div className="center-state"><Brand /><p className="error-text">{error}</p></div>;
  if (!table) return <div className="center-state"><Brand /><p>Loading menu…</p></div>;

  return (
    <CustomerMenu
      table={table}
      products={products}
      cart={cart}
      cartItems={cartItems}
      submitting={loading}
      onChangeQuantity={changeQuantity}
      onSubmit={submitOrder}
    />
  );
}
