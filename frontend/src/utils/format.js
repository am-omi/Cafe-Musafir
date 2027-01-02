const LOCALE = 'en-BD';

export const formatMoney = (value) => `৳${Number(value || 0).toLocaleString(LOCALE)}`;

export const formatDate = (value) => new Date(value).toLocaleDateString(LOCALE);

export const formatDateTime = (value) => new Date(value).toLocaleString(LOCALE);

export const formatTime = (value) =>
  new Date(value).toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' });

export const getOrderTableName = ({ tableName, table, tableNumber } = {}) =>
  tableName || table?.name || (tableNumber ? 'Table' : 'Walk-in');

export const formatToday = () =>
  new Date().toLocaleDateString(LOCALE, { weekday: 'short', month: 'short', day: 'numeric' });

export const formatBusinessDate = (date) =>
  new Date(`${date}T12:00:00+06:00`).toLocaleDateString(LOCALE, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'Asia/Dhaka'
  });

export const capitalize = (text) => text[0].toUpperCase() + text.slice(1);
