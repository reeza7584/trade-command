import { APP_VERSION } from '../app/version.js';
import {
  createBackupDocument,
  serializeBackupDocument,
  validateBackupDocument,
} from '../backup/backup-format.js';
import { STORE_NAMES, STORES } from './schema.js';
import {
  requestToPromise,
  runTransaction,
} from './transaction.js';

const RESTORE_ORDER = Object.freeze([
  STORES.ACCOUNTS,
  STORES.INSTRUMENTS,
  STORES.TRADES,
  STORES.DAILY_STATS,
  STORES.LEDGER_ENTRIES,
  STORES.APP_STATE,
]);

/**
 * Reads every persistent store in one consistent read transaction.
 */
export async function readAllData(db) {
  return runTransaction(db, STORE_NAMES, 'readonly', async (transaction) => {
    const [
      accounts,
      trades,
      instruments,
      dailyStats,
      ledgerEntries,
      appState,
    ] = await Promise.all([
      requestToPromise(transaction.objectStore(STORES.ACCOUNTS).getAll()),
      requestToPromise(transaction.objectStore(STORES.TRADES).getAll()),
      requestToPromise(transaction.objectStore(STORES.INSTRUMENTS).getAll()),
      requestToPromise(transaction.objectStore(STORES.DAILY_STATS).getAll()),
      requestToPromise(transaction.objectStore(STORES.LEDGER_ENTRIES).getAll()),
      requestToPromise(transaction.objectStore(STORES.APP_STATE).getAll()),
    ]);
    return {
      accounts,
      trades,
      instruments,
      dailyStats,
      ledgerEntries,
      appState,
    };
  });
}

export async function createBackupFromDatabase(
  db,
  { now = () => new Date(), language = 'en', appVersion = APP_VERSION } = {},
) {
  const timestamp = now instanceof Date ? now : now();
  if (!(timestamp instanceof Date) || Number.isNaN(timestamp.getTime())) {
    throw new TypeError('A valid date is required to create a backup.');
  }
  const snapshot = await readAllData(db);
  const document = createBackupDocument(snapshot, {
    now: timestamp,
    language,
    appVersion,
  });
  return {
    document,
    text: serializeBackupDocument(document),
  };
}

/**
 * Replaces every persistent store with a validated backup inside one
 * readwrite transaction. Validation happens before any write, and any
 * write/constraint failure aborts the transaction so existing data remains.
 */
export async function restoreBackupToDatabase(
  db,
  candidate,
  { now = () => new Date() } = {},
) {
  const backup = validateBackupDocument(candidate);
  const timestamp = now instanceof Date ? now : now();
  if (!(timestamp instanceof Date) || Number.isNaN(timestamp.getTime())) {
    throw new TypeError('A valid date is required to restore a backup.');
  }

  await runTransaction(db, STORE_NAMES, 'readwrite', async (transaction) => {
    // Re-check the whole document immediately before the destructive step.
    validateBackupDocument(backup);

    for (const storeName of RESTORE_ORDER) {
      await requestToPromise(transaction.objectStore(storeName).clear());
    }

    const recordsByStore = {
      [STORES.ACCOUNTS]: backup.data.accounts,
      [STORES.INSTRUMENTS]: backup.data.instruments,
      [STORES.TRADES]: backup.data.trades,
      [STORES.DAILY_STATS]: backup.data.dailyStats,
      [STORES.LEDGER_ENTRIES]: backup.data.ledgerEntries,
      [STORES.APP_STATE]: backup.data.appState,
    };

    for (const storeName of RESTORE_ORDER) {
      const store = transaction.objectStore(storeName);
      for (const record of recordsByStore[storeName]) {
        await requestToPromise(store.add(record));
      }
    }
  });

  return {
    restoredAt: timestamp.toISOString(),
    exportedAt: backup.exportedAt,
    appVersion: backup.appVersion,
    preferences: { ...backup.preferences },
    counts: {
      accounts: backup.data.accounts.length,
      trades: backup.data.trades.length,
      instruments: backup.data.instruments.length,
      dailyStats: backup.data.dailyStats.length,
      ledgerEntries: backup.data.ledgerEntries.length,
      appState: backup.data.appState.length,
    },
  };
}
