import { useCallback } from 'react';
import { getOrders } from '../../api/orders';
import Dialog from '../../components/Dialog';
import ErrorMessage from '../../components/ErrorMessage';
import { useFetch } from '../../hooks/useFetch';
import OrderTable from '../orders/OrderTable';

export default function OrdersDialog({ title, filters, onClose }) {
  const fetchOrders = useCallback(() => getOrders(filters), [filters]);
  const { data: orders, error, loading } = useFetch(fetchOrders, 'Could not load orders.');

  return (
    <Dialog eyebrow="Order details" title={title} onClose={onClose}>
      {loading && <p className="page-loading">Loading orders…</p>}
      <ErrorMessage>{error}</ErrorMessage>
      {orders && <OrderTable orders={orders} />}
    </Dialog>
  );
}
