import { ValidationError } from '../calculations/errors.js';

/**
 * Returns a local calendar day key in YYYY-MM-DD form.
 * Daily statistics use the user's local day, not UTC.
 */
export function toLocalDateKey(date = new Date()) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
    throw new ValidationError('date', 'A valid date is required.');
  }

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
