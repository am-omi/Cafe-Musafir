import { FileDown } from 'lucide-react';
import { getOwnerReport } from '../../api/reports';
import DataTable from '../../components/DataTable';
import ErrorMessage from '../../components/ErrorMessage';
import MetricCard from '../../components/MetricCard';
import PageHeading from '../../components/PageHeading';
import StatusBadge from '../../components/StatusBadge';
import { useFetch } from '../../hooks/useFetch';
import { formatDate, formatDateTime, formatMoney, getOrderTableName } from '../../utils/format';
import { downloadOwnerReportPdf } from './ownerReportPdf';

const EMPTY_MESSAGE = 'No sales recorded in this period.';

const DAILY_COLUMNS = [
  { label: 'Date', render: (row) => formatDate(`${row.date}T00:00:00`) },
  { label: 'Orders', render: (row) => row.orders },
  { label: 'Sales', render: (row) => formatMoney(row.sales) },
  { label: 'Collected', render: (row) => formatMoney(row.paid) },
  { label: 'Outstanding', render: (row) => formatMoney(row.unpaid) }
];

const ORDER_COLUMNS = [
  { label: 'Date and time', render: (order) => formatDateTime(order.createdAt) },
  { label: 'Token No.', render: (order) => <strong>{order.tokenNumber}</strong> },
  { label: 'Table', render: (order) => getOrderTableName(order) },
  { label: 'Status', render: (order) => <StatusBadge status={order.status} /> },
  { label: 'Sales', render: (order) => formatMoney(order.sales) },
  { label: 'Collected', render: (order) => formatMoney(order.paid) }
];

export default function OwnerReportPage() {
  const { data: report, error, loading } = useFetch(getOwnerReport, 'Could not load your sales report.');
  const period = report && (
    <span className="report-period">Last 30 days · {formatDate(report.from)} – {formatDate(report.to)}</span>
  );

  return (
    <div className="page">
      <PageHeading className="owner-page-heading" eyebrow="Owner portal" title="Sales report" detail={period}>
        {report && (
          <button className="primary-button" onClick={() => downloadOwnerReportPdf(report)}>
            <FileDown size={17} /> Download PDF
          </button>
        )}
      </PageHeading>
      <ErrorMessage>{error}</ErrorMessage>
      {loading && <p className="page-loading">Loading your sales report…</p>}
      {report && (
        <>
          <div className="metric-grid owner-report-metrics">
            <MetricCard label="Sales" value={formatMoney(report.summary.sales)} />
            <MetricCard label="Collected" value={formatMoney(report.summary.paid)} />
            <MetricCard label="Outstanding" value={formatMoney(report.summary.unpaid)} />
            <MetricCard label="Orders" value={report.summary.orders} />
          </div>
          <section className="panel owner-report-panel">
            <h2>Daily sales</h2>
            <DataTable columns={DAILY_COLUMNS} rows={report.daily} getRowKey={(row) => row.date} emptyMessage={EMPTY_MESSAGE} />
          </section>
          <section className="panel owner-report-panel">
            <h2>Sale records</h2>
            <DataTable columns={ORDER_COLUMNS} rows={report.orders} getRowKey={(order) => order.id} emptyMessage={EMPTY_MESSAGE} />
          </section>
        </>
      )}
    </div>
  );
}
