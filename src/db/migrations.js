import { inferAccountType } from '../domain/account.js';
import {
  createInitialLedgerEntry,
  createLedgerEntry,
} from '../domain/ledger.js';
import {
  APP_STATE_KEYS,
  STORES,
} from './schema.js';
import { requestToPromise, runTransaction } from './transaction.js';

export const SCHEMA_DATA_VERSION = 2;

function isSafeNonNegativeInteger(value) {
  return (
    typeof value === 'number' &&
    Number.isSafeInteger(value) &&
    value >= 0
  );
}

function normalizeLegacyAccount(account) {
  const initialBalanceCents = isSafeNonNegativeInteger(
    account.initialBalanceCents,
  )
    ? account.initialBalanceCents
    : 0;
  const closedBalanceCents = isSafeNonNegativeInteger(
    account.closedBalanceCents,
  )
    ? account.closedBalanceCents
    : initialBalanceCents;
  const accountType = account.accountType
    ? inferAccountType(account.accountType)
    : inferAccountType(account.type);
  const peakCandidate = isSafeNonNegativeInteger(account.peakBalanceCents)
    ? account.peakBalanceCents
    : Math.max(initialBalanceCents, closedBalanceCents);

  return {
    ...account,
    type:
      typeof account.type === 'string' && account.type.trim().length > 0
        ? account.type
        : accountType,
    accountType,
    initialBalanceCents,
    closedBalanceCents,
    peakBalanceCents: Math.max(
      peakCandidate,
      initialBalanceCents,
      closedBalanceCents,
    ),
    riskLimitCents: isSafeNonNegativeInteger(account.riskLimitCents)
      ? account.riskLimitCents
      : 0,
    drawdownLimitCents: isSafeNonNegativeInteger(account.drawdownLimitCents)
      ? account.drawdownLimitCents
      : 0,
  };
}

function compareLegacyTrades(first, second) {
  const firstCreated = String(first.createdAt ?? '');
  const secondCreated = String(second.createdAt ?? '');
  if (firstCreated !== secondCreated) {
    return firstCreated < secondCreated ? -1 : 1;
  }
  const firstClosed = String(first.closedAt ?? '');
  const secondClosed = String(second.closedAt ?? '');
  if (firstClosed !== secondClosed) {
    return firstClosed < secondClosed ? -1 : 1;
  }
  const firstId = String(first.id ?? '');
  const secondId = String(second.id ?? '');
  if (firstId === secondId) {
    return 0;
  }
  return firstId < secondId ? -1 : 1;
}

/**
 * Backfills version 1 data for the version 2 schema:
 * - normalizes account fields (type category, risk/drawdown limits, peak)
 * - creates an initial-balance ledger entry and per-trade realized P/L entries
 * - records a reconciling adjustment only if a legacy stored balance differs
 *   from the sum of its initial balance and trades
 * - initializes the active account selection when missing
 *
 * Existing account balances, trades and timestamps are preserved.
 */
export async function migrateDatabaseData(
  db,
  { now = () => new Date() } = {},
) {
  const timestamp = now instanceof Date ? now : now();
  if (!(timestamp instanceof Date) || Number.isNaN(timestamp.getTime())) {
    throw new TypeError('A valid date is required to migrate local data.');
  }
  const nowIso = timestamp.toISOString();

  return runTransaction(
    db,
    [
      STORES.ACCOUNTS,
      STORES.TRADES,
      STORES.LEDGER_ENTRIES,
      STORES.APP_STATE,
    ],
    'readwrite',
    async (transaction) => {
      const appStateStore = transaction.objectStore(STORES.APP_STATE);
      const versionRecord = await requestToPromise(
        appStateStore.get(APP_STATE_KEYS.SCHEMA_DATA_VERSION),
      );
      if (
        versionRecord &&
        typeof versionRecord.value === 'number' &&
        versionRecord.value >= SCHEMA_DATA_VERSION
      ) {
        return { migrated: false };
      }

      const accountStore = transaction.objectStore(STORES.ACCOUNTS);
      const tradeStore = transaction.objectStore(STORES.TRADES);
      const ledgerStore = transaction.objectStore(STORES.LEDGER_ENTRIES);

      const [accounts, trades, existingLedger] = await Promise.all([
        requestToPromise(accountStore.getAll()),
        requestToPromise(tradeStore.getAll()),
        requestToPromise(ledgerStore.getAll()),
      ]);

      const ledgerByAccount = new Map();
      for (const entry of existingLedger) {
        if (typeof entry.accountId !== 'string') {
          continue;
        }
        const entries = ledgerByAccount.get(entry.accountId) ?? [];
        entries.push(entry);
        ledgerByAccount.set(entry.accountId, entries);
      }

      for (const legacyAccount of accounts) {
        const account = normalizeLegacyAccount(legacyAccount);
        const existingEntries = ledgerByAccount.get(account.id) ?? [];

        if (existingEntries.length === 0) {
          const createdAt =
            typeof account.createdAt === 'string' && account.createdAt
              ? account.createdAt
              : nowIso;
          const initialEntry = createInitialLedgerEntry({
            ...account,
            createdAt,
          });
          await requestToPromise(ledgerStore.add(initialEntry));

          let runningBalanceCents = account.initialBalanceCents;
          const accountTrades = trades
            .filter((trade) => trade.accountId === account.id)
            .sort(compareLegacyTrades);

          for (const trade of accountTrades) {
            const pnlCents = Number.isSafeInteger(trade.netPnlCents)
              ? trade.netPnlCents
              : 0;
            const nextBalance = runningBalanceCents + pnlCents;
            if (!Number.isSafeInteger(nextBalance)) {
              throw new Error(
                'A legacy trade balance exceeds the safe integer range.',
              );
            }
            runningBalanceCents = nextBalance;

            const tradeEntry = createLedgerEntry({
              id: `ledger-migrate-${trade.id}`,
              accountId: account.id,
              type: 'trade_pnl',
              amountCents: pnlCents,
              balanceAfterCents: runningBalanceCents,
              occurredAt:
                trade.createdAt ?? trade.closedAt ?? createdAt,
              createdAt: trade.createdAt ?? createdAt,
              tradeId: trade.id,
              tradeDate: trade.tradeDate,
              operation: 'register',
            });
            await requestToPromise(ledgerStore.add(tradeEntry));
          }

          const differenceCents =
            account.closedBalanceCents - runningBalanceCents;
          if (differenceCents !== 0) {
            const adjustment = createLedgerEntry({
              id: `ledger-migrate-${account.id}-adjustment`,
              accountId: account.id,
              type: 'adjustment',
              amountCents: differenceCents,
              balanceAfterCents: account.closedBalanceCents,
              occurredAt: nowIso,
              createdAt: nowIso,
              reason: 'Migrated legacy balance',
            });
            await requestToPromise(ledgerStore.add(adjustment));
          }
        }

        account.peakBalanceCents = Math.max(
          account.peakBalanceCents,
          account.initialBalanceCents,
          account.closedBalanceCents,
        );
        await requestToPromise(accountStore.put(account));
      }

      await requestToPromise(
        appStateStore.put({
          key: APP_STATE_KEYS.SCHEMA_DATA_VERSION,
          value: SCHEMA_DATA_VERSION,
          updatedAt: nowIso,
        }),
      );

      const activeRecord = await requestToPromise(
        appStateStore.get(APP_STATE_KEYS.ACTIVE_ACCOUNT_ID),
      );
      if (!activeRecord && accounts.length > 0) {
        const sorted = [...accounts].sort((first, second) => {
          const createdComparison = String(first.createdAt ?? '').localeCompare(
            String(second.createdAt ?? ''),
          );
          if (createdComparison !== 0) {
            return createdComparison;
          }
          return String(first.id).localeCompare(String(second.id));
        });
        const preferred =
          sorted.find((account) => account.id === 'primary') ?? sorted[0];
        await requestToPromise(
          appStateStore.put({
            key: APP_STATE_KEYS.ACTIVE_ACCOUNT_ID,
            value: preferred.id,
            updatedAt: nowIso,
          }),
        );
      }

      return { migrated: true };
    },
  );
}
