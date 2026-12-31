import { useCallback, useState } from 'react';
import { Download } from 'lucide-react';
import { getAdminReport, getOwners } from '../../api/reports';
import ErrorMessage from '../../components/ErrorMessage';
import MetricCard from '../../components/MetricCard';
import PageHeading from '../../components/PageHeading';
import { useFetch } from '../../hooks/useFetch';
import { downloadCsv } from '../../utils/download';
import { formatMoney } from '../../utils/format';

const NO_FILTERS = { from: '', to: '', owner: '' };

export default function ReportsPage() {
  const [form, setForm] = useState(NO_FILTERS);
  const [filters, setFilters] = useState(NO_FILTERS);
  const fetchReport = useCallback(() => getAdminReport(filters), [filters]);
  const { data: report, error } = useFetch(fetchReport, 'Could not load the report.');
  const owners = useFetch(getOwners, 'Could not load owners.');

  const updateField = ({ target }) => setForm((current) => ({ ...current, [target.name]: target.value }));

  const exportCsv = () => {
    if (!report) return;
    const rows = report.daily.map((row) => [row.date, row.orders, row.sales]);
    downloadCsv([['Date', 'Orders', 'Sales'], ...rows], 'cafe-musafir-report.csv');
  };

  return (
    <div className="page">
      <PageHeading eyebrow="Analytics" title="Reports">
        <button className="secondary-button" onClick={exportCsv}><Download size={17} /> Export CSV</button>
      </PageHeading>
      <div className="toolbar">
        <input type="date" name="from" aria-label="From date" value={form.from} onChange={updateField} />
        <input type="date" name="to" aria-label="To date" value={form.to} onChange={updateField} />
        <select name="owner" aria-label="Filter by owner" value={form.owner} onChange={updateField}>
          <option value="">All owners</option>
          {owners.data?.map((owner) => <option value={owner._id} key={owner._id}>{owner.name}</option>)}
        </select>
        <button className="primary-button" onClick={() => setFilters({ ...form })}>Apply</button>
      </div>
      <ErrorMessage>{error || owners.error}</ErrorMessage>
      {report && (
        <>
          <div className="metric-grid">
            <MetricCard label="Sales" value={formatMoney(report.sales)} />
            <MetricCard label="Collected" value={formatMoney(report.paid)} />
            <MetricCard label="Outstanding" value={formatMoney(report.unpaid)} />
            <MetricCard label="Orders" value={report.orders} />
          </div>
          <section className="panel">
            <h2>Product performance</h2>
            <div className="owner-list">
              {report.products.map((product) => (
                <div key={product.name}>
                  <div><strong>{product.name}</strong><span>{formatMoney(product.sales)}</span></div>
                  <p>{product.quantity} items sold</p>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
