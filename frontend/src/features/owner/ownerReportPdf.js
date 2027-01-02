import { downloadBlob } from '../../utils/download';
import { getOrderTableName } from '../../utils/format';
import { createTextPdf } from '../../utils/pdf';

const TITLE = 'CAFE MUSAFIR | OWNER SALES REPORT';
const FILENAME = 'cafe-musafir-owner-sales-last-30-days.pdf';

const formatAmount = (value) => `BDT ${Number(value || 0).toFixed(2)}`;
const formatDay = (value) => new Date(value).toLocaleDateString('en-GB');
const column = (value, width) => String(value).padEnd(width).slice(0, width);
const amountColumn = (value) => formatAmount(value).padEnd(14);

const formatDailyRow = (row) =>
  `${row.date}   ${String(row.orders).padEnd(6)} ${amountColumn(row.sales)} ${amountColumn(row.paid)} ${formatAmount(row.unpaid)}`;

function formatOrderRow(order) {
  const date = new Date(order.createdAt).toLocaleDateString('en-CA');
  return `${date}   ${column(order.tokenNumber, 10)}  ${column(getOrderTableName(order), 20)} ${column(order.status, 12)} ${amountColumn(order.sales)} ${formatAmount(order.paid)}`;
}

export function downloadOwnerReportPdf({ owner, from, to, summary, daily, orders }) {
  const lines = [
    `Owner: ${owner.name} (code ${owner.code})`,
    `Period: ${formatDay(from)} - ${formatDay(to)}`,
    '',
    `Orders: ${summary.orders}    Sales: ${formatAmount(summary.sales)}`,
    `Collected: ${formatAmount(summary.paid)}    Outstanding: ${formatAmount(summary.unpaid)}`,
    '',
    'DAILY TOTALS',
    'DATE       ORDERS   SALES          COLLECTED      OUTSTANDING',
    ...daily.map(formatDailyRow),
    '',
    'SALE RECORDS',
    'DATE       TOKEN       TABLE NAME           STATUS       SALES          COLLECTED',
    '--------------------------------------------------------------------------------',
    ...orders.map(formatOrderRow)
  ];
  downloadBlob(createTextPdf(TITLE, lines), FILENAME);
}
