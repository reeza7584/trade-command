import { ValidationError } from '../calculations/errors.js';
import { PRIMARY_ACCOUNT_ID } from '../domain/account.js';
import { toLocalDateKey } from '../domain/dates.js';
import {
  DailyTradeLockError,
  getDailyLossState,
  isRegistrationBlockedByDailyLock,
} from '../domain/daily-loss.js';
import { createLedgerEntry, createLedgerId } from '../domain/ledger.js';
import {
  createRegistrationKey,
  createTradeId,
  tradeDateToClosedAt,
  validateTradeInput,
} from '../domain/trade.js';
import { recomputeDailyStatForDate } from './daily-stats.js';
import {
  DatabaseError,
  getRecord,
  requestToPromise,
  runTransaction,
} from './idb.js';
import { INDEXES, STORES } from './schema.js';

export class DuplicateTradeError extends Error {
  constructor(message, options = {}) {
    super(
      message ??
        'This trade submission was already saved. It was not recorded twice.',
      options,
    );
    this.name = 'DuplicateTradeError';
    this.code = 'DUPLICATE_TRADE';
  }
}

export class TradeNotFoundError extends Error {
  constructor(message, options = {}) {
    super(
      message ?? 'The trade could not be found for this account.',
      options,
    );
    this.name = 'TradeNotFoundError';
    this.code = 'TRADE_NOT_FOUND';
  }
}

export async function getTrade(db, tradeId) {
  return getRecord(db, STORES.TRADES, tradeId);
}

function listAccountTradesFromStore(tradeStore, accountId) {
  const index = tradeStore.index(INDEXES.TRADES_BY_ACCOUNT_CLOSED_AT);
  const range = IDBKeyRange.bound([accountId, ''], [accountId, '\uffff']);
  return requestToPromise(index.getAll(range));
}

/**
 * Lists closed trades for an account in ascending closedAt order.
 */
export async function listTradesForAccount(
  db,
  accountId = PRIMARY_ACCOUNT_ID,
) {
  return runTransaction(db, [STORES.TRADES], 'readonly', (transaction) =>
    listAccountTradesFromStore(
      transaction.objectStore(STORES.TRADES),
      accountId,
    ),
  );
}

function normalizeRegistrationKey(value) {
  if (value === undefined) {
    return createRegistrationKey();
  }

  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new ValidationError(
      'registrationKey',
      'A valid submission key is required to save a trade.',
    );
  }

  return value.trim();
}

function isConstraintError(error) {
  return (
    error?.name === 'ConstraintError' ||
    (typeof error?.message === 'string' &&
      error.message.toLowerCase().includes('constraint'))
  );
}

function resolveNow(now, message) {
  const timestamp = now instanceof Date ? now : now();
  if (!(timestamp instanceof Date) || Number.isNaN(timestamp.getTime())) {
    throw new TypeError(message);
  }
  return timestamp;
}

function requireAccountId(accountId, action) {
  if (typeof accountId !== 'string' || accountId.trim().length === 0) {
    throw new ValidationError(
      'accountId',
      `An account is required to ${action} a trade.`,
    );
  }
  return accountId;
}

function requireTradeId(tradeId) {
  if (typeof tradeId !== 'string' || tradeId.trim().length === 0) {
    throw new ValidationError('tradeId', 'A valid trade id is required.');
  }
  return tradeId;
}

function requireStoredAccount(account) {
  if (account === undefined) {
    throw new DatabaseError(
      'The account record could not be found in local storage.',
    );
  }
  if (
    typeof account.closedBalanceCents !== 'number' ||
    !Number.isSafeInteger(account.closedBalanceCents) ||
    account.closedBalanceCents < 0
  ) {
    throw new DatabaseError(
      'The stored closed balance is invalid. No changes were applied.',
    );
  }
  return account;
}

function getPreviousPeak(account) {
  if (
    typeof account.peakBalanceCents === 'number' &&
    Number.isSafeInteger(account.peakBalanceCents) &&
    account.peakBalanceCents >= 0
  ) {
    return account.peakBalanceCents;
  }
  const initial =
    typeof account.initialBalanceCents === 'number' &&
    Number.isSafeInteger(account.initialBalanceCents) &&
    account.initialBalanceCents >= 0
      ? account.initialBalanceCents
      : 0;
  return Math.max(initial, account.closedBalanceCents);
}

function getTradeDate(trade) {
  if (typeof trade.tradeDate === 'string' && trade.tradeDate.length > 0) {
    return trade.tradeDate;
  }
  if (typeof trade.closedAt === 'string' && trade.closedAt.length >= 10) {
    return trade.closedAt.slice(0, 10);
  }
  throw new DatabaseError(
    'The stored trade is missing its trade date. No changes were applied.',
  );
}

function createTradeLedgerEntry({
  timestamp,
  accountId,
  amountCents,
  balanceAfterCents,
  tradeId,
  tradeDate,
  operation,
  reason,
}) {
  const nowIso = timestamp.toISOString();
  return createLedgerEntry({
    id: createLedgerId(timestamp),
    accountId,
    type: 'trade_pnl',
    amountCents,
    balanceAfterCents,
    occurredAt: nowIso,
    createdAt: nowIso,
    tradeId,
    tradeDate,
    operation,
    reason,
  });
}

/**
 * Registers a completed trade and atomically updates the account's closed
 * balance, daily statistics, and the account ledger.
 */
export async function registerTrade(
  db,
  input,
  { now = () => new Date(), accountId = PRIMARY_ACCOUNT_ID } = {},
) {
  const normalized = validateTradeInput(input);
  const registrationKey = normalizeRegistrationKey(input.registrationKey);
  const normalizedAccountId = requireAccountId(accountId, 'save');
  const timestamp = resolveNow(
    now,
    'A valid date is required to register a trade.',
  );
  const nowIso = timestamp.toISOString();
  const tradeId = createTradeId(timestamp);

  const trade = {
    id: tradeId,
    accountId: normalizedAccountId,
    registrationKey,
    ...normalized,
    closedAt: tradeDateToClosedAt(normalized.tradeDate),
    createdAt: nowIso,
  };

  try {
    return await runTransaction(
      db,
      [
        STORES.ACCOUNTS,
        STORES.TRADES,
        STORES.DAILY_STATS,
        STORES.LEDGER_ENTRIES,
      ],
      'readwrite',
      async (transaction) => {
        const accountStore = transaction.objectStore(STORES.ACCOUNTS);
        const tradeStore = transaction.objectStore(STORES.TRADES);
        const dailyStore = transaction.objectStore(STORES.DAILY_STATS);
        const ledgerStore = transaction.objectStore(STORES.LEDGER_ENTRIES);

        const account = requireStoredAccount(
          await requestToPromise(accountStore.get(normalizedAccountId)),
        );

        const existingSubmission = await requestToPromise(
          tradeStore.index(INDEXES.TRADES_BY_REGISTRATION_KEY).get(
            registrationKey,
          ),
        );
        if (existingSubmission !== undefined) {
          throw new DuplicateTradeError();
        }

        // Derive the account's daily loss guard inside this same serialized
        // readwrite transaction so concurrent registrations cannot exceed the
        // two-loss limit and no persisted counter can drift from the trades.
        const registrationDateKey = toLocalDateKey(timestamp);
        const accountTrades = await listAccountTradesFromStore(
          tradeStore,
          normalizedAccountId,
        );
        const dailyLossState = getDailyLossState(
          accountTrades,
          registrationDateKey,
        );
        if (
          isRegistrationBlockedByDailyLock(
            dailyLossState,
            normalized.tradeDate,
            registrationDateKey,
          )
        ) {
          throw new DailyTradeLockError({
            dateKey: registrationDateKey,
            lossCount: dailyLossState.lossCount,
          });
        }

        const closedBalanceCents =
          account.closedBalanceCents + normalized.netPnlCents;
        if (!Number.isSafeInteger(closedBalanceCents)) {
          throw new ValidationError(
            'realizedPnl',
            'This realized P/L would make the closed balance exceed the safe range.',
          );
        }
        if (closedBalanceCents < 0) {
          throw new ValidationError(
            'realizedPnl',
            'This loss would make the closed balance negative.',
          );
        }

        const updatedAccount = {
          ...account,
          closedBalanceCents,
          peakBalanceCents: Math.max(
            getPreviousPeak(account),
            closedBalanceCents,
          ),
          updatedAt: nowIso,
        };

        const ledgerEntry = createTradeLedgerEntry({
          timestamp,
          accountId: normalizedAccountId,
          amountCents: normalized.netPnlCents,
          balanceAfterCents: closedBalanceCents,
          tradeId,
          tradeDate: normalized.tradeDate,
          operation: 'register',
        });

        await requestToPromise(tradeStore.add(trade));
        const dailyStat = await recomputeDailyStatForDate(
          tradeStore,
          dailyStore,
          normalizedAccountId,
          normalized.tradeDate,
          nowIso,
        );
        await requestToPromise(ledgerStore.add(ledgerEntry));
        await requestToPromise(accountStore.put(updatedAccount));

        return {
          trade,
          account: updatedAccount,
          dailyStat,
          ledgerEntry,
        };
      },
    );
  } catch (error) {
    if (error instanceof DuplicateTradeError) {
      throw error;
    }
    if (isConstraintError(error)) {
      throw new DuplicateTradeError(undefined, { cause: error });
    }
    throw error;
  }
}

/**
 * Atomically edits a trade owned by the given account. The original trade id,
 * account, registration key, and creation timestamp are preserved. Repeated
 * identical edits are idempotent because the balance delta is computed from
 * the persisted trade. Trades belonging to another account are never touched.
 */
export async function editTrade(
  db,
  tradeId,
  input,
  { now = () => new Date(), accountId = PRIMARY_ACCOUNT_ID } = {},
) {
  const normalizedTradeId = requireTradeId(tradeId);
  const normalizedAccountId = requireAccountId(accountId, 'edit');
  const normalized = validateTradeInput(input);
  const timestamp = resolveNow(
    now,
    'A valid date is required to update a trade.',
  );
  const nowIso = timestamp.toISOString();

  return runTransaction(
    db,
    [
      STORES.ACCOUNTS,
      STORES.TRADES,
      STORES.DAILY_STATS,
      STORES.LEDGER_ENTRIES,
    ],
    'readwrite',
    async (transaction) => {
      const accountStore = transaction.objectStore(STORES.ACCOUNTS);
      const tradeStore = transaction.objectStore(STORES.TRADES);
      const dailyStore = transaction.objectStore(STORES.DAILY_STATS);
      const ledgerStore = transaction.objectStore(STORES.LEDGER_ENTRIES);

      const previousTrade = await requestToPromise(
        tradeStore.get(normalizedTradeId),
      );
      if (
        previousTrade === undefined ||
        previousTrade.accountId !== normalizedAccountId
      ) {
        throw new TradeNotFoundError();
      }
      if (!Number.isSafeInteger(previousTrade.netPnlCents)) {
        throw new DatabaseError(
          'The stored trade has an invalid realized P/L. No changes were applied.',
        );
      }

      const account = requireStoredAccount(
        await requestToPromise(accountStore.get(normalizedAccountId)),
      );

      const deltaCents =
        normalized.netPnlCents - previousTrade.netPnlCents;
      if (!Number.isSafeInteger(deltaCents)) {
        throw new ValidationError(
          'realizedPnl',
          'This realized P/L is outside the safe range.',
        );
      }

      const closedBalanceCents = account.closedBalanceCents + deltaCents;
      if (!Number.isSafeInteger(closedBalanceCents)) {
        throw new ValidationError(
          'realizedPnl',
          'This edit would make the closed balance exceed the safe range.',
        );
      }
      if (closedBalanceCents < 0) {
        throw new ValidationError(
          'realizedPnl',
          'This edit would make the closed balance negative.',
        );
      }

      const previousDate = getTradeDate(previousTrade);
      const updatedTrade = {
        ...previousTrade,
        ...normalized,
        closedAt: tradeDateToClosedAt(normalized.tradeDate),
        updatedAt: nowIso,
      };

      let ledgerEntry;
      if (deltaCents !== 0) {
        ledgerEntry = createTradeLedgerEntry({
          timestamp,
          accountId: normalizedAccountId,
          amountCents: deltaCents,
          balanceAfterCents: closedBalanceCents,
          tradeId: normalizedTradeId,
          tradeDate: normalized.tradeDate,
          operation: 'edit',
          reason: 'Trade edit adjustment',
        });
      }

      const updatedAccount = {
        ...account,
        closedBalanceCents,
        peakBalanceCents: Math.max(
          getPreviousPeak(account),
          closedBalanceCents,
        ),
        updatedAt: nowIso,
      };

      await requestToPromise(tradeStore.put(updatedTrade));

      if (previousDate !== normalized.tradeDate) {
        await recomputeDailyStatForDate(
          tradeStore,
          dailyStore,
          normalizedAccountId,
          previousDate,
          nowIso,
        );
        await recomputeDailyStatForDate(
          tradeStore,
          dailyStore,
          normalizedAccountId,
          normalized.tradeDate,
          nowIso,
        );
      } else if (deltaCents !== 0) {
        await recomputeDailyStatForDate(
          tradeStore,
          dailyStore,
          normalizedAccountId,
          normalized.tradeDate,
          nowIso,
        );
      }

      if (ledgerEntry) {
        await requestToPromise(ledgerStore.add(ledgerEntry));
      }
      await requestToPromise(accountStore.put(updatedAccount));

      return {
        trade: updatedTrade,
        previousTrade,
        account: updatedAccount,
        ledgerEntry,
      };
    },
  );
}

export const updateTrade = editTrade;

/**
 * Atomically deletes a trade owned by the given account and reverses its
 * realized P/L on the balance, daily statistics, and ledger. Trades belonging
 * to another account are rejected without modifying any records.
 */
export async function deleteTrade(
  db,
  tradeId,
  { now = () => new Date(), accountId = PRIMARY_ACCOUNT_ID } = {},
) {
  const normalizedTradeId = requireTradeId(tradeId);
  const normalizedAccountId = requireAccountId(accountId, 'delete');
  const timestamp = resolveNow(
    now,
    'A valid date is required to delete a trade.',
  );
  const nowIso = timestamp.toISOString();

  return runTransaction(
    db,
    [
      STORES.ACCOUNTS,
      STORES.TRADES,
      STORES.DAILY_STATS,
      STORES.LEDGER_ENTRIES,
    ],
    'readwrite',
    async (transaction) => {
      const accountStore = transaction.objectStore(STORES.ACCOUNTS);
      const tradeStore = transaction.objectStore(STORES.TRADES);
      const dailyStore = transaction.objectStore(STORES.DAILY_STATS);
      const ledgerStore = transaction.objectStore(STORES.LEDGER_ENTRIES);

      const trade = await requestToPromise(tradeStore.get(normalizedTradeId));
      if (trade === undefined || trade.accountId !== normalizedAccountId) {
        throw new TradeNotFoundError();
      }
      if (!Number.isSafeInteger(trade.netPnlCents)) {
        throw new DatabaseError(
          'The stored trade has an invalid realized P/L. No changes were applied.',
        );
      }

      const account = requireStoredAccount(
        await requestToPromise(accountStore.get(normalizedAccountId)),
      );
      const closedBalanceCents =
        account.closedBalanceCents - trade.netPnlCents;
      if (!Number.isSafeInteger(closedBalanceCents)) {
        throw new ValidationError(
          'trade',
          'Deleting this trade would make the closed balance exceed the safe range.',
        );
      }
      if (closedBalanceCents < 0) {
        throw new ValidationError(
          'trade',
          'Deleting this trade would make the closed balance negative.',
        );
      }

      const tradeDate = getTradeDate(trade);
      const ledgerEntry =
        trade.netPnlCents !== 0
          ? createTradeLedgerEntry({
              timestamp,
              accountId: normalizedAccountId,
              amountCents: -trade.netPnlCents,
              balanceAfterCents: closedBalanceCents,
              tradeId: normalizedTradeId,
              tradeDate,
              operation: 'delete',
              reason: 'Trade deleted',
            })
          : undefined;

      const updatedAccount = {
        ...account,
        closedBalanceCents,
        peakBalanceCents: Math.max(
          getPreviousPeak(account),
          closedBalanceCents,
        ),
        updatedAt: nowIso,
      };

      await requestToPromise(tradeStore.delete(normalizedTradeId));
      const dailyStat = await recomputeDailyStatForDate(
        tradeStore,
        dailyStore,
        normalizedAccountId,
        tradeDate,
        nowIso,
      );
      if (ledgerEntry) {
        await requestToPromise(ledgerStore.add(ledgerEntry));
      }
      await requestToPromise(accountStore.put(updatedAccount));

      return {
        deletedTrade: trade,
        account: updatedAccount,
        dailyStat,
        ledgerEntry,
      };
    },
  );
}
