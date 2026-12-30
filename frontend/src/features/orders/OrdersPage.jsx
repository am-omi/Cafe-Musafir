import { useCallback, useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { getOrders, markOrderPaid, notifyCustomer, recordPayment, updateOrderStatus } from '../../api/orders';
import { getTables } from '../../api/tables';
import ErrorMessage from '../../components/ErrorMessage';
import PageHeading from '../../components/PageHeading';
import { ORDER_STATUSES } from '../../constants/orders';
import { useAction } from '../../hooks/useAction';
import { useFetch } from '../../hooks/useFetch';
import { getToken } from '../../utils/session';
import { createSocket } from '../../utils/socket';
import OrderCard from './OrderCard';

const VIEW_OPTIONS = [
  { value: '', label: 'All orders' },
  { value: 'active', label: 'Active (unpaid)' },
  { value: 'completed', label: 'Completed' }
];

export default function OrdersPage() {
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({ search: '', status: '', table: '', view: 'active' });
  const fetchOrders = useCallback(() => getOrders(filters), [filters]);
  const orders = useFetch(fetchOrders, 'Could not load orders.');
  const tables = useFetch(getTables, 'Could not load table filters.');
  const action = useAction();
  const { reload } = orders;

  useEffect(() => {
    const socket = createSocket({ auth: { token: getToken() } });
    socket.on('orders:new', reload);
    socket.on('orders:update', reload);
    return () => socket.disconnect();
  }, [reload]);

  // The typed search only applies on Enter or when another filter changes.
  const applyFilters = (changes) => setFilters((current) => ({ ...current, search, ...changes }));

  const changeStatus = (order, status) => {
    const reason = status === 'cancelled' ? window.prompt('Cancellation reason') : undefined;
    if (status === 'cancelled' && !reason) return;
    action.run(() => updateOrderStatus(order._id, { status, reason }), 'Could not update the order status.');
  };

  const addPayment = (order) => {
    const amount = window.prompt('Payment amount', String(order.remainingAmount));
    if (!amount) return;
    action.run(
      () => recordPayment(order._id, { amount: Number(amount), method: 'cash' }),
      'Could not record the payment.'
    );
  };

  const confirmCashPayment = (order) => {
    if (!window.confirm(`Confirm cash payment of ৳${order.remainingAmount} for order ${order.tokenNumber}?`)) return;
    action.run(
      () => markOrderPaid(order._id, order.remainingAmount),
      'Could not confirm payment.'
    );
  };

  const sendNotification = (order) => {
    const message = window.prompt('Customer notification');
    if (message) action.run(() => notifyCustomer(order._id, message), 'Could not notify the customer.');
  };

  return (
    <div className="page">
      <PageHeading eyebrow="Operations" title="Orders" />
      <div className="toolbar">
        <div className="search-box">
          <Search size={17} />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onKeyDown={(event) => event.key === 'Enter' && applyFilters()}
            placeholder="Search token"
          />
        </div>
        <select aria-label="Filter by view" value={filters.view} onChange={(event) => applyFilters({ view: event.target.value })}>
          {VIEW_OPTIONS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
        </select>
        <select aria-label="Filter by status" value={filters.status} onChange={(event) => applyFilters({ status: event.target.value })}>
          <option value="">All statuses</option>
          {ORDER_STATUSES.map((status) => <option key={status}>{status}</option>)}
        </select>
        <select aria-label="Filter by table number" value={filters.table} onChange={(event) => applyFilters({ table: event.target.value })}>
          <option value="">All tables</option>
          {tables.data?.map((table) => <option value={table.number} key={table._id}>Table {table.number}</option>)}
        </select>
      </div>
      <ErrorMessage>{action.error || orders.error || tables.error}</ErrorMessage>
      <div className="orders-list">
        {orders.data?.map((order) => (
          <OrderCard
            key={order._id}
            order={order}
            onPayment={addPayment}
            onMarkPaid={confirmCashPayment}
            onNotify={sendNotification}
            onStatusChange={changeStatus}
          />
        ))}
      </div>
    </div>
  );
}
