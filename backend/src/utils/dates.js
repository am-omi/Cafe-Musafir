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
