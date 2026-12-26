import { ValidationError } from './errors.js';

export const BPS_SCALE = 10_000;
export const MAX_RISK_BPS = 10_000;

const MAX_SAFE = BigInt(Number.MAX_SAFE_INTEGER);
const MIN_SAFE = BigInt(Number.MIN_SAFE_INTEGER);
const MONEY_PATTERN = /^(-?)(\d+)(?:\.(\d{1,2}))?$/;
const PERCENT_PATTERN = /^(\d+)(?:\.(\d{1,2}))?$/;

function toSafeNumber(value, field) {
  if (value > MAX_SAFE || value < MIN_SAFE) {
    throw new ValidationError(field, 'Amount is too large to store safely.');
  }

  return Number(value);
}

/**
 * Parses a decimal major-unit string (for example "1250.50") into integer cents.
 * No floating-point arithmetic is used.
 */
export function parseMoneyToCents(input, { allowNegative = false } = {}) {
  if (typeof input !== 'string') {
    throw new ValidationError(
      'amount',
      'Amount must be entered as a decimal string (for example "1250.50").',
    );
  }

  const value = input.trim();
  if (value.length === 0) {
    throw new ValidationError('amount', 'Enter an amount.');
  }

  const match = MONEY_PATTERN.exec(value);
  if (!match) {
    throw new ValidationError(
      'amount',
      'Use digits with up to 2 decimal places (for example 1250.50).',
    );
  }

  const negative = match[1] === '-';
  if (negative && !allowNegative) {
    throw new ValidationError('amount', 'Amount cannot be negative.');
  }

  const whole = BigInt(match[2]);
  const fraction = BigInt((match[3] ?? '').padEnd(2, '0'));
  let cents = whole * 100n + fraction;
  if (negative) {
    cents = -cents;
  }

  return toSafeNumber(cents, 'amount');
}

/**
 * Parses a percentage string (for example "0.5") into integer basis points.
 * 1% = 100 bps, so 0.5% = 50 bps. Supports up to 2 decimal places in percent.
 */
export function parsePercentToBps(input) {
  if (typeof input !== 'string') {
    throw new ValidationError(
      'riskPercent',
      'Risk percentage must be entered as a decimal string (for example "0.5").',
    );
  }

  const value = input.trim();
  if (value.length === 0) {
    throw new ValidationError('riskPercent', 'Enter a risk percentage.');
  }

  const match = PERCENT_PATTERN.exec(value);
  if (!match) {
    throw new ValidationError(
      'riskPercent',
      'Use a percentage from 0.01 to 100 with up to 2 decimal places (for example 0.5).',
    );
  }

  const whole = BigInt(match[1]);
  const fraction = BigInt((match[2] ?? '').padEnd(2, '0'));
  const bps = whole * 100n + fraction;

  if (bps < 1n || bps > BigInt(MAX_RISK_BPS)) {
    throw new ValidationError(
      'riskPercent',
      'Risk per trade must be between 0.01% and 100%.',
    );
  }

  return Number(bps);
}
