const LOCALE = 'en-BD';

export const formatMoney = (value) => `৳${Number(value || 0).toLocaleString(LOCALE)}`;

export const formatDate = (value) => new Date(value).toLocaleDateString(LOCALE);

export const formatDateTime = (value) => new Date(value).toLocaleString(LOCALE);

export const formatTime = (value) =>
  new Date(value).toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' });

export const formatToday = () =>
  new Date().toLocaleDateString(LOCALE, { weekday: 'short', month: 'short', day: 'numeric' });

export const capitalize = (text) => text[0].toUpperCase() + text.slice(1);
