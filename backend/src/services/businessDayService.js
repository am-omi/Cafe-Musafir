import { BusinessDay } from '../models/index.js';
import { HttpError } from '../utils/HttpError.js';
import { isValidDateKey, nextDateKey, toDateKey } from '../utils/dates.js';

const BUSINESS_DAY_ID = 'cafe-musafir';
const DUPLICATE_KEY_CODE = 11000;

async function loadBusinessDay() {
  const existing = await BusinessDay.findById(BUSINESS_DAY_ID).lean();
  if (existing) return existing;

  try {
    return (await BusinessDay.create({
      _id: BUSINESS_DAY_ID,
      activeDate: toDateKey(new Date())
    })).toObject();
  } catch (error) {
    if (error?.code !== DUPLICATE_KEY_CODE) throw error;
    const created = await BusinessDay.findById(BUSINESS_DAY_ID).lean();
    if (!created) throw error;
    return created;
  }
}

export async function getActiveBusinessDay() {
  const businessDay = await loadBusinessDay();
  return { activeDate: businessDay.activeDate };
}

export async function getActiveBusinessDate() {
  return (await getActiveBusinessDay()).activeDate;
}

export async function closeBusinessDay(activeDate, adminId) {
  if (!isValidDateKey(activeDate)) throw new HttpError(400, 'Enter a valid business date.');

  const businessDay = await loadBusinessDay();
  if (businessDay.activeDate !== activeDate) {
    throw new HttpError(409, 'The business date has changed. Refresh and try again.');
  }

  const closedAt = new Date();
  const nextActiveDate = nextDateKey(activeDate);
  const updated = await BusinessDay.findOneAndUpdate(
    { _id: BUSINESS_DAY_ID, activeDate },
    {
      $set: { activeDate: nextActiveDate },
      $push: { closedDays: { date: activeDate, closedAt, closedBy: adminId } }
    },
    { new: true, runValidators: true }
  ).lean();

  if (!updated) throw new HttpError(409, 'The business date has changed. Refresh and try again.');
  return { closedDate: activeDate, activeDate: updated.activeDate, closedAt };
}
