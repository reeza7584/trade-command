export const DB_NAME = 'trade-command';
export const DB_VERSION = 3;

export const STORES = Object.freeze({
  ACCOUNTS: 'accounts',
  TRADES: 'trades',
  INSTRUMENTS: 'instruments',
  DAILY_STATS: 'dailyStats',
  LEDGER_ENTRIES: 'ledgerEntries',
  APP_STATE: 'appState',
});

export const STORE_NAMES = Object.freeze(Object.values(STORES));

export const APP_STATE_KEYS = Object.freeze({
  SCHEMA_DATA_VERSION: 'schemaDataVersion',
  ACTIVE_ACCOUNT_ID: 'activeAccountId',
});

export const INDEXES = Object.freeze({
  TRADES_BY_ACCOUNT_CLOSED_AT: 'byAccountClosedAt',
  TRADES_BY_REGISTRATION_KEY: 'byRegistrationKey',
  INSTRUMENTS_BY_SYMBOL: 'bySymbol',
  INSTRUMENTS_BY_PROVIDER_SYMBOL: 'byProviderSymbol',
  DAILY_STATS_BY_DATE: 'byDate',
  LEDGER_BY_ACCOUNT_OCCURRED_AT: 'byAccountOccurredAt',
  LEDGER_BY_TRADE: 'byTradeId',
});

function hasIndex(store, indexName) {
  const names = store?.indexNames;
  if (!names) {
    return false;
  }
  if (typeof names.contains === 'function') {
    return names.contains(indexName);
  }
  return [...names].includes(indexName);
}

function getExistingStore(db, transaction, storeName) {
  if (transaction && typeof transaction.objectStore === 'function') {
    return transaction.objectStore(storeName);
  }
  return db.transaction([storeName], 'versionchange').objectStore(storeName);
}

/**
 * Creates or upgrades the IndexedDB schema.
 *
 * Version 1 created the core account, trade, instrument and daily-stat stores.
 * Version 2 adds the append-only account ledger and app-state stores. Version 3
 * makes instrument specifications provider-aware with a unique
 * [provider, symbol] index while keeping the non-unique bySymbol lookup index.
 * Data backfill for existing version 1 records is performed by migrations.js in
 * a normal readwrite transaction immediately after the version upgrade opens.
 *
 * Money values are stored as integer cents. No instrument records are seeded:
 * contract specifications must be explicitly entered and verified by the user.
 */
export function upgradeSchema(db, oldVersion, transaction = null) {
  if (oldVersion < 1) {
    db.createObjectStore(STORES.ACCOUNTS, { keyPath: 'id' });

    const trades = db.createObjectStore(STORES.TRADES, { keyPath: 'id' });
    trades.createIndex(
      INDEXES.TRADES_BY_ACCOUNT_CLOSED_AT,
      ['accountId', 'closedAt'],
      { unique: false },
    );
    trades.createIndex(INDEXES.TRADES_BY_REGISTRATION_KEY, 'registrationKey', {
      unique: true,
    });

    const instruments = db.createObjectStore(STORES.INSTRUMENTS, {
      keyPath: 'id',
    });
    instruments.createIndex(INDEXES.INSTRUMENTS_BY_SYMBOL, 'symbol', {
      unique: false,
    });
    instruments.createIndex(
      INDEXES.INSTRUMENTS_BY_PROVIDER_SYMBOL,
      ['provider', 'symbol'],
      { unique: true },
    );

    const dailyStats = db.createObjectStore(STORES.DAILY_STATS, {
      keyPath: ['accountId', 'date'],
    });
    dailyStats.createIndex(INDEXES.DAILY_STATS_BY_DATE, 'date', {
      unique: false,
    });
  }

  if (oldVersion < 2) {
    const ledger = db.createObjectStore(STORES.LEDGER_ENTRIES, {
      keyPath: 'id',
    });
    ledger.createIndex(
      INDEXES.LEDGER_BY_ACCOUNT_OCCURRED_AT,
      ['accountId', 'occurredAt'],
      { unique: false },
    );
    ledger.createIndex(INDEXES.LEDGER_BY_TRADE, 'tradeId', { unique: false });

    db.createObjectStore(STORES.APP_STATE, { keyPath: 'key' });
  }

  if (oldVersion >= 1 && oldVersion < 3) {
    const instruments = getExistingStore(db, transaction, STORES.INSTRUMENTS);
    if (hasIndex(instruments, INDEXES.INSTRUMENTS_BY_SYMBOL)) {
      instruments.deleteIndex(INDEXES.INSTRUMENTS_BY_SYMBOL);
    }
    if (!hasIndex(instruments, INDEXES.INSTRUMENTS_BY_SYMBOL)) {
      instruments.createIndex(INDEXES.INSTRUMENTS_BY_SYMBOL, 'symbol', {
        unique: false,
      });
    }
    if (!hasIndex(instruments, INDEXES.INSTRUMENTS_BY_PROVIDER_SYMBOL)) {
      instruments.createIndex(
        INDEXES.INSTRUMENTS_BY_PROVIDER_SYMBOL,
        ['provider', 'symbol'],
        { unique: true },
      );
    }
  }
}
