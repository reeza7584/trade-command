/**
 * Exact value formatting helpers shared by JSON backups and CSV exports.
 * They work only with integer cents / basis points and never use floating
 * point arithmetic for persisted monetary or risk values.
 */

export function centsToDecimalString(cents) {
  if (!Number.isSafeInteger(cents)) {
    throw new TypeError('A safe integer amount of cents is required.');
  }
  const negative = cents < 0;
  const absolute = Math.abs(cents);
  const whole = Math.floor(absolute / 100);
  const fraction = String(absolute % 100).padStart(2, '0');
  return `${negative ? '-' : ''}${whole}.${fraction}`;
}

export function bpsToPercentString(bps) {
  if (!Number.isSafeInteger(bps) || bps < 0) {
    throw new TypeError('A safe, non-negative integer number of basis points is required.');
  }
  const whole = Math.floor(bps / 100);
  const fraction = String(bps % 100).padStart(2, '0');
  return `${whole}.${fraction}`;
}

export function compareStrings(first, second) {
  const a = String(first ?? '');
  const b = String(second ?? '');
  if (a === b) {
    return 0;
  }
  return a < b ? -1 : 1;
}
