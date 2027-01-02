import DataTable from '../../components/DataTable';
import StatusBadge from '../../components/StatusBadge';
import { formatMoney, formatTime, getOrderTableName } from '../../utils/format';

const PAYMENT_COLUMN = {
  label: 'Payment',
  render: (order) => `${formatMoney(order.paidAmount)} / ${formatMoney(order.totalAmount)}`
};

const getColumns = (compact) => [
  { label: 'Token No.', render: (order) => <strong>{order.tokenNumber}</strong> },
  { label: 'Table', render: (order) => getOrderTableName(order) },
  { label: 'Total', render: (order) => formatMoney(order.totalAmount) },
  { label: 'Status', render: (order) => <StatusBadge status={order.status} /> },
  ...(compact ? [] : [PAYMENT_COLUMN]),
  { label: 'Time', render: (order) => formatTime(order.createdAt) }
];

export default function OrderTable({ orders, compact = false }) {
  return (
    <DataTable
      columns={getColumns(compact)}
      rows={orders}
      getRowKey={(order) => order._id}
      emptyMessage="No orders found."
    />
  );
}
