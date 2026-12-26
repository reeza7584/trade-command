/**
 * Daily two-loss trading guard rules.
 *
 * The daily loss count is always derived from persisted trade records so it
 * cannot drift from the journal after edits, deletions, date changes, reloads,
 * or restores. A trade counts as a daily loss only when its stored net realized
 * P/L is negative and its stored trade date is the requested local calendar
 * day. Wins and breakeven trades never reduce or reset the count.
 */

export const DAILY_LOSS_LIMIT = 2;
export const DAILY_TRADE_LOCK_CODE = 'DAILY_TRADE_LOCK';

export const DAILY_TRADE_LOCK_MESSAGE =
  'Daily trading lock active: two losing trades have already been recorded for this account on this calendar day. New trade registration is disabled until the next calendar day.';

export class DailyTradeLockError extends Error {
  constructor(options = {}) {
    const message =
      typeof options.message === 'string' && options.message.length > 0
        ? options.message
        : DAILY_TRADE_LOCK_MESSAGE;
    super(message, options);
    this.name = 'DailyTradeLockError';
    this.code = DAILY_TRADE_LOCK_CODE;
    this.dateKey =
      typeof options.dateKey === 'string' && options.dateKey.length > 0
        ? options.dateKey
        : null;
    this.lossCount =
      Number.isSafeInteger(options.lossCount) && options.lossCount >= 0
        ? options.lossCount
        : DAILY_LOSS_LIMIT;
    this.limit = DAILY_LOSS_LIMIT;
  }
}

function getTradeDateKey(trade) {
  if (!trade || typeof trade !== 'object') {
    return null;
  }
  if (typeof trade.tradeDate === 'string' && trade.tradeDate.length >= 10) {
    return trade.tradeDate.slice(0, 10);
  }
  if (typeof trade.closedAt === 'string' && trade.closedAt.length >= 10) {
    return trade.closedAt.slice(0, 10);
  }
  return null;
}

export function isLosingTrade(trade) {
  return (
    trade !== null &&
    typeof trade === 'object' &&
    typeof trade.netPnlCents === 'number' &&
    Number.isFinite(trade.netPnlCents) &&
    trade.netPnlCents < 0
  );
}

/**
 * Counts losing trades recorded for one stored trade date.
 */
export function countDailyLosses(trades, dateKey) {
  if (
    !Array.isArray(trades) ||
    typeof dateKey !== 'string' ||
    dateKey.length === 0
  ) {
    return 0;
  }

  let count = 0;
  for (const trade of trades) {
    if (!isLosingTrade(trade)) {
      continue;
    }
    if (getTradeDateKey(trade) === dateKey) {
      count += 1;
    }
  }
  return count;
}

/**
 * Derives the complete daily guard state for an account on a local day.
 */
export function getDailyLossState(trades, dateKey) {
  const normalizedDateKey =
    typeof dateKey === 'string' && dateKey.length > 0 ? dateKey : null;
  const lossCount = normalizedDateKey
    ? countDailyLosses(trades, normalizedDateKey)
    : 0;
  const locked = lossCount >= DAILY_LOSS_LIMIT;
  return Object.freeze({
    dateKey: normalizedDateKey,
    lossCount,
    limit: DAILY_LOSS_LIMIT,
    locked,
    remaining: Math.max(0, DAILY_LOSS_LIMIT - lossCount),
  });
}

/**
 * Returns true when a registration for `tradeDate` must be rejected on a day
 * whose account loss count has reached the daily limit.
 *
 * TRADE COMMAND only records completed trades (there is no separate order or
 * open-position flow). A trade dated strictly before the active registration
 * day is a historical record and remains recordable; a trade dated on the
 * locked day or later is treated as a new registration and is blocked.
 */
export function isRegistrationBlockedByDailyLock(
  dailyLossState,
  tradeDate,
  registrationDateKey,
) {
  if (!dailyLossState?.locked) {
    return false;
  }
  if (
    typeof registrationDateKey !== 'string' ||
    registrationDateKey.length === 0
  ) {
    return true;
  }
  if (typeof tradeDate !== 'string' || tradeDate.length === 0) {
    return true;
  }
  return tradeDate >= registrationDateKey;
}
