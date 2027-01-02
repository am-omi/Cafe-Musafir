import { useMemo, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getErrorMessage } from '../../api/client';
import { createProxyOrder } from '../../api/orders';
import { getProducts } from '../../api/products';
import { getTables } from '../../api/tables';
import Brand from '../../components/Brand';
import { MAX_ITEM_QUANTITY } from '../../constants/orders';
import { useFetch } from '../../hooks/useFetch';
import CustomerMenu from '../customer/CustomerMenu';
import MenuSkeleton from '../customer/MenuSkeleton';
import OrderPreview from '../customer/OrderPreview';

export default function ProxyOrderMenuPage() {
  const productsRequest = useFetch(getProducts, 'Could not load menu products.');
  const tablesRequest = useFetch(getTables, 'Could not load tables.');
  const [cart, setCart] = useState({});
  const [selectedTableId, setSelectedTableId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const products = useMemo(
    () => (productsRequest.data || []).filter((product) => product.active),
    [productsRequest.data]
  );
  const activeTables = useMemo(
    () => (tablesRequest.data || []).filter((table) => table.active),
    [tablesRequest.data]
  );
  const table = activeTables.find((entry) => entry._id === selectedTableId) || null;
  const cartItems = useMemo(
    () => products
      .filter((product) => cart[product._id])
      .map((product) => ({ product, quantity: cart[product._id] })),
    [products, cart]
  );

  const changeQuantity = (productId, delta) => {
    setCart((current) => {
      const quantity = current[productId] || 0;
      const next = Math.min(quantity + delta, MAX_ITEM_QUANTITY);
      if (next > 0) return { ...current, [productId]: next };
      const nextCart = { ...current };
      delete nextCart[productId];
      return nextCart;
    });
  };

  const submitOrder = async () => {
    setSubmitting(true);
    setError('');
    setSuccess('');
    try {
      const order = await createProxyOrder({
        items: cartItems.map(({ product, quantity }) => ({ product: product._id, quantity })),
        ...(selectedTableId && { tableId: selectedTableId }),
      });
      setCart({});
      setShowPreview(false);
      setSuccess(`Proxy order created · Token No. ${order.tokenNumber}`);
    } catch (failure) {
      setError(getErrorMessage(failure, 'Proxy order could not be placed.'));
      setShowPreview(false);
    } finally {
      setSubmitting(false);
    }
  };

  if (productsRequest.loading || tablesRequest.loading) {
    return <MenuSkeleton subtitle="Proxy order menu" />;
  }

  const loadError = productsRequest.error || tablesRequest.error;

  if (loadError && !productsRequest.data) {
    return (
      <main className="grid min-h-dvh place-content-center justify-items-center gap-3.5 bg-cm-canvas px-5 py-7 text-center font-sans text-cm-ink">
        <Brand variant="customer" subtitle="Proxy order menu" />
        <p className="m-0 max-w-[340px] font-semibold text-[#9b2628]">{loadError}</p>
        <button
          type="button"
          onClick={() => {
            productsRequest.reload();
            tablesRequest.reload();
          }}
          className="rounded-xl border-0 bg-cm-forest px-5 py-2.5 font-bold text-white"
        >
          Try again
        </button>
      </main>
    );
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-cm-line bg-white px-4 py-3 sm:px-6">
        <Link
          to="/admin/proxy-orders"
          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-cm-line bg-white px-3 text-sm font-bold text-cm-forest no-underline"
        >
          <ArrowLeft size={15} /> Proxy orders
        </Link>
        {success && (
          <p className="m-0 rounded-lg bg-cm-green-soft px-3 py-2 text-sm font-bold text-cm-forest" role="status">
            {success}
          </p>
        )}
      </div>
      <CustomerMenu
        table={table}
        products={products}
        cart={cart}
        cartItems={cartItems}
        submitting={submitting}
        error={error || (tablesRequest.error ? `Table list unavailable: ${tablesRequest.error}` : '')}
        hasRunningOrder={false}
        onChangeQuantity={changeQuantity}
        onSubmit={() => setShowPreview(true)}
        tableOptions={activeTables}
        selectedTableId={selectedTableId}
        onSelectTable={setSelectedTableId}
        hideReviewLink
      />
      {showPreview && (
        <OrderPreview
          items={cartItems}
          table={table}
          contextLabel="Pay at the counter after the order is placed."
          isAddition={false}
          onChangeQuantity={changeQuantity}
          onConfirm={submitOrder}
          onCancel={() => setShowPreview(false)}
          submitting={submitting}
        />
      )}
    </>
  );
}
