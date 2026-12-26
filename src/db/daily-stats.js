import { PRIMARY_ACCOUNT_ID } from '../domain/account.js';
import {
  DatabaseError,
  getRecord,
  requestToPromise,
  runTransaction,
} from './idb.js';
import { INDEXES, STORES } from './schema.js';

export async function getDailyStat(db, accountId, date) {
  return getRecord(db, STORES.DAILY_STATS, [accountId, date]);
}

export async function listDailyStatsForAccount(
  db,
  accountId = PRIMARY_ACCOUNT_ID,
) {
  return runTransaction(
    db,
    [STORES.DAILY_STATS],
    'readonly',
    (transaction) => {
      const range = IDBKeyRange.bound(
        [accountId, ''],
        [accountId, '\uffff'],
      );
      return requestToPromise(
        transaction.objectStore(STORES.DAILY_STATS).getAll(range),
      );
    },
  );
}

/**
 * Rebuilds one day's statistics from the account's persisted trades inside an
 * existing readwrite transaction. This keeps daily stats exact after trade
 * creation, edits that move dates, and deletions.
 */
export async function recomputeDailyStatForDate(
  tradeStore,
  dailyStore,
  accountId,
  date,
  nowIso,
) {
  const range = IDBKeyRange.bound([accountId, ''], [accountId, '\uffff']);
  const trades = await requestToPromise(
    tradeStore
      .index(INDEXES.TRADES_BY_ACCOUNT_CLOSED_AT)
      .getAll(range),
  );

  let tradeCount = 0;
  let realizedPnlCents = 0;
  for (const trade of trades) {
    if (trade.accountId !== accountId || trade.tradeDate !== date) {
      continue;
    }
    if (!Number.isSafeInteger(trade.netPnlCents)) {
      throw new DatabaseError(
        'A stored trade has an invalid realized P/L. No changes were applied.',
      );
    }
    const nextTotal = realizedPnlCents + trade.netPnlCents;
    if (!Number.isSafeInteger(nextTotal)) {
      throw new DatabaseError(
        'Daily statistics exceed the safe integer range. No changes were applied.',
      );
    }
    realizedPnlCents = nextTotal;
    tradeCount += 1;
  }

  if (tradeCount === 0) {
    await requestToPromise(dailyStore.delete([accountId, date]));
    return undefined;
  }

  const updatedStat = {
    accountId,
    date,
    realizedPnlCents: realizedPnlCents === 0 ? 0 : realizedPnlCents,
    tradeCount,
    updatedAt: nowIso,
  };
  await requestToPromise(dailyStore.put(updatedStat));
  return updatedStat;
}

/**
 * Applies a realized P/L and trade-count delta to a daily statistics record
 * inside an existing readwrite transaction. Removes the record when its trade
 * count reaches zero so daily stats always mirror the journal.
 */
export async function applyDailyStatDelta(
  dailyStore,
  accountId,
  date,
  { pnlDeltaCents, countDelta, nowIso },
) {
  if (
    !Number.isSafeInteger(pnlDeltaCents) ||
    !Number.isSafeInteger(countDelta)
  ) {
    throw new DatabaseError('The daily statistic delta is invalid.');
  }

  const key = [accountId, date];
  const existing = await requestToPromise(dailyStore.get(key));
  const previousPnl =
    existing?.realizedPnlCents !== undefined ? existing.realizedPnlCents : 0;
  const previousCount =
    existing?.tradeCount !== undefined ? existing.tradeCount : 0;

  if (
    !Number.isSafeInteger(previousPnl) ||
    !Number.isSafeInteger(previousCount) ||
    previousCount < 0
  ) {
    throw new DatabaseError(
      'The stored daily statistics are invalid. No changes were applied.',
    );
  }

  const realizedPnlCents = previousPnl + pnlDeltaCents;
  const tradeCount = previousCount + countDelta;
  if (
    !Number.isSafeInteger(realizedPnlCents) ||
    !Number.isSafeInteger(tradeCount)
  ) {
    throw new DatabaseError(
      'Daily statistics exceed the safe integer range. No changes were applied.',
    );
  }
  if (tradeCount < 0) {
    throw new DatabaseError(
      'The stored daily statistics are inconsistent. No changes were applied.',
    );
  }

  if (tradeCount === 0) {
    if (realizedPnlCents !== 0) {
      throw new DatabaseError(
        'The stored daily statistics are inconsistent. No changes were applied.',
      );
    }
    await requestToPromise(dailyStore.delete(key));
    return undefined;
  }

  const updatedStat = {
    accountId,
    date,
    realizedPnlCents: realizedPnlCents === 0 ? 0 : realizedPnlCents,
    tradeCount,
    updatedAt: nowIso,
  };
  await requestToPromise(dailyStore.put(updatedStat));
  return updatedStat;
}
