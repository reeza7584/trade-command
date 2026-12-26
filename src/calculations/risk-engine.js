import { ValidationError } from './errors.js';
import { BPS_SCALE, MAX_RISK_BPS } from './money.js';

const HALF_BPS_SCALE = BPS_SCALE / 2;

/**
 * Calculates the risk budget for the next trade.
 *
 * - `balanceCents` must be the latest closed-trade balance in integer cents.
 * - `riskBps` is the risk percentage in basis points (0.5% = 50 bps).
 * - The result is rounded half-up to the nearest cent using integer arithmetic.
 *
 * Display formatting is deliberately not part of this module and must never be
 * used as an input to a calculation.
 */
export function calculateRisk(input) {
  if (input === null || typeof input !== 'object' || Array.isArray(input)) {
    throw new ValidationError(
      'input',
      'Risk calculation requires an object with balanceCents and riskBps.',
    );
  }

  const { balanceCents, riskBps } = input;

  if (
    typeof balanceCents !== 'number' ||
    !Number.isSafeInteger(balanceCents) ||
    balanceCents < 0
  ) {
    throw new ValidationError(
      'balanceCents',
      'Closed balance must be a safe, non-negative integer number of cents.',
    );
  }

  if (
    typeof riskBps !== 'number' ||
    !Number.isSafeInteger(riskBps) ||
    riskBps < 1 ||
    riskBps > MAX_RISK_BPS
  ) {
    throw new ValidationError(
      'riskBps',
      `Risk must be a whole number of basis points between 1 and ${MAX_RISK_BPS}.`,
    );
  }

  const numerator = BigInt(balanceCents) * BigInt(riskBps);
  const roundedCents =
    (numerator + BigInt(HALF_BPS_SCALE)) / BigInt(BPS_SCALE);
  const riskCents = Number(roundedCents);

  if (!Number.isSafeInteger(riskCents)) {
    throw new ValidationError(
      'riskCents',
      'Calculated risk exceeds the safe integer range.',
    );
  }

  return {
    balanceCents,
    riskBps,
    riskCents,
  };
}

/**
 * Calculates risk from an account record's closed-trade balance.
 * `initialBalanceCents` is intentionally ignored so risk always follows the
 * latest closed balance. An optional positive `riskLimitCents` caps the risk
 * budget per trade for that account.
 */
export function calculateAccountRisk(account) {
  if (account === null || typeof account !== 'object' || Array.isArray(account)) {
    throw new ValidationError(
      'account',
      'Risk calculation requires an account record.',
    );
  }

  const base = calculateRisk({
    balanceCents: account.closedBalanceCents,
    riskBps: account.riskBps,
  });

  const rawLimit = account.riskLimitCents;
  if (
    rawLimit !== undefined &&
    rawLimit !== null &&
    (typeof rawLimit !== 'number' ||
      !Number.isSafeInteger(rawLimit) ||
      rawLimit < 0)
  ) {
    throw new ValidationError(
      'riskLimitCents',
      'Risk limit must be a non-negative integer number of cents.',
    );
  }
  const riskLimitCents = rawLimit ?? 0;
  const limitApplied = riskLimitCents > 0 && base.riskCents > riskLimitCents;

  return {
    balanceCents: base.balanceCents,
    riskBps: base.riskBps,
    riskCents: limitApplied ? riskLimitCents : base.riskCents,
    riskLimitCents,
    limitApplied,
  };
}

/**
 * Calculates drawdown from the account's high-water balance and compares it
 * with the account-specific drawdown limit (0 means no limit configured).
 */
export function calculateAccountDrawdown(account) {
  if (account === null || typeof account !== 'object' || Array.isArray(account)) {
    throw new ValidationError(
      'account',
      'Drawdown calculation requires an account record.',
    );
  }

  if (
    typeof account.closedBalanceCents !== 'number' ||
    !Number.isSafeInteger(account.closedBalanceCents) ||
    account.closedBalanceCents < 0
  ) {
    throw new ValidationError(
      'closedBalanceCents',
      'Closed balance must be a safe, non-negative integer number of cents.',
    );
  }

  const initial =
    typeof account.initialBalanceCents === 'number' &&
    Number.isSafeInteger(account.initialBalanceCents) &&
    account.initialBalanceCents >= 0
      ? account.initialBalanceCents
      : 0;
  const peakBalanceCents =
    typeof account.peakBalanceCents === 'number' &&
    Number.isSafeInteger(account.peakBalanceCents) &&
    account.peakBalanceCents >= 0
      ? Math.max(account.peakBalanceCents, account.closedBalanceCents)
      : Math.max(initial, account.closedBalanceCents);

  const rawLimit = account.drawdownLimitCents;
  if (
    rawLimit !== undefined &&
    rawLimit !== null &&
    (typeof rawLimit !== 'number' ||
      !Number.isSafeInteger(rawLimit) ||
      rawLimit < 0)
  ) {
    throw new ValidationError(
      'drawdownLimitCents',
      'Drawdown limit must be a non-negative integer number of cents.',
    );
  }
  const drawdownLimitCents = rawLimit ?? 0;
  const drawdownCents = Math.max(0, peakBalanceCents - account.closedBalanceCents);
  const remainingCents =
    drawdownLimitCents > 0
      ? Math.max(0, drawdownLimitCents - drawdownCents)
      : null;

  return {
    peakBalanceCents,
    drawdownCents,
    drawdownLimitCents,
    remainingCents,
    limitBreached:
      drawdownLimitCents > 0 && drawdownCents > drawdownLimitCents,
    limitReached:
      drawdownLimitCents > 0 && drawdownCents >= drawdownLimitCents,
  };
}
