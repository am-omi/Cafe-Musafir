/** Formats a date as YYYY-MM-DD for grouping rows by day. */
export const toDateKey = (date) => new Date(date).toISOString().slice(0, 10);
