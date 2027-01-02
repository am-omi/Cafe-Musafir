import { HttpError } from './HttpError.js';

// The café's business day. Bangladesh has no daylight saving time.
const TIME_ZONE = 'Asia/Dhaka';
const UTC_OFFSET = '+06:00';

const dateKeyFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit'
});

/** Formats a date as YYYY-MM-DD in the café's time zone. */
export const toDateKey = (date) => dateKeyFormat.format(new Date(date));

function parseLocalTime(day, time) {
  const date = new Date(`${day}T${time}${UTC_OFFSET}`);
  if (Number.isNaN(date.getTime())) throw new HttpError(400, 'Enter a valid report date.');
  return date;
}

export const startOfDay = (day) => parseLocalTime(day, '00:00:00.000');

export const endOfDay = (day) => parseLocalTime(day, '23:59:59.999');

export const businessDateFilter = (day) => ({
  $or: [
    { businessDate: day },
    {
      businessDate: { $exists: false },
      createdAt: { $gte: startOfDay(day), $lte: endOfDay(day) }
    }
  ]
});

export function isValidDateKey(day) {
  if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const date = new Date(`${day}T00:00:00.000${UTC_OFFSET}`);
  return !Number.isNaN(date.getTime()) && toDateKey(date) === day;
}

export function nextDateKey(day) {
  if (!isValidDateKey(day)) throw new HttpError(400, 'Enter a valid business date.');
  const date = new Date(`${day}T00:00:00.000${UTC_OFFSET}`);
  date.setUTCDate(date.getUTCDate() + 1);
  return toDateKey(date);
}
