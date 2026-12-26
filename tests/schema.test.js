import test from 'node:test';
import assert from 'node:assert/strict';

import {
  DB_VERSION,
  INDEXES,
  STORES,
  upgradeSchema,
} from '../src/db/schema.js';

function createStore(name, keyPath) {
  const indexes = new Map();
  const store = {
    name,
    options: { keyPath },
    indexes,
    createIndex(indexName, indexKeyPath, indexOptions = {}) {
      if (indexes.has(indexName)) {
        throw new Error(`Index "${indexName}" already exists.`);
      }
      indexes.set(indexName, {
        keyPath: indexKeyPath,
        options: indexOptions,
      });
    },
    deleteIndex(indexName) {
      if (!indexes.has(indexName)) {
        throw new Error(`Index "${indexName}" was not found.`);
      }
      indexes.delete(indexName);
    },
    get indexNames() {
      return {
        contains: (indexName) => indexes.has(indexName),
      };
    },
  };
  return store;
}

function createFakeDatabase() {
  const stores = new Map();

  return {
    stores,
    createObjectStore(name, options) {
      if (stores.has(name)) {
        throw new Error(`Object store "${name}" already exists.`);
      }
      const store = createStore(name, options.keyPath);
      stores.set(name, store);
      return store;
    },
    transaction(storeNames) {
      const names = Array.isArray(storeNames) ? storeNames : [storeNames];
      return {
        objectStore(name) {
          if (!names.includes(name)) {
            throw new Error(`Store "${name}" is not part of this transaction.`);
          }
          const store = stores.get(name);
          if (!store) {
            throw new Error(`Store "${name}" was not found.`);
          }
          return store;
        },
      };
    },
  };
}

test('schema v3 creates account, trade, instrument, daily-stat, ledger and app-state stores', () => {
  const db = createFakeDatabase();
  upgradeSchema(db, 0);

  assert.equal(DB_VERSION, 3);
  assert.deepEqual([...db.stores.keys()], [
    STORES.ACCOUNTS,
    STORES.TRADES,
    STORES.INSTRUMENTS,
    STORES.DAILY_STATS,
    STORES.LEDGER_ENTRIES,
    STORES.APP_STATE,
  ]);

  assert.equal(db.stores.get(STORES.ACCOUNTS).options.keyPath, 'id');
  assert.equal(db.stores.get(STORES.TRADES).options.keyPath, 'id');
  assert.equal(db.stores.get(STORES.INSTRUMENTS).options.keyPath, 'id');
  assert.deepEqual(db.stores.get(STORES.DAILY_STATS).options.keyPath, [
    'accountId',
    'date',
  ]);
  assert.equal(db.stores.get(STORES.LEDGER_ENTRIES).options.keyPath, 'id');
  assert.equal(db.stores.get(STORES.APP_STATE).options.keyPath, 'key');
});

test('schema v3 creates the expected indexes', () => {
  const db = createFakeDatabase();
  upgradeSchema(db, 0);

  const tradesIndexes = db.stores.get(STORES.TRADES).indexes;
  assert.deepEqual(
    tradesIndexes.get(INDEXES.TRADES_BY_ACCOUNT_CLOSED_AT).keyPath,
    ['accountId', 'closedAt'],
  );
  assert.equal(
    tradesIndexes.get(INDEXES.TRADES_BY_REGISTRATION_KEY).options.unique,
    true,
  );

  const instrumentIndexes = db.stores.get(STORES.INSTRUMENTS).indexes;
  assert.equal(
    instrumentIndexes.get(INDEXES.INSTRUMENTS_BY_SYMBOL).options.unique,
    false,
  );
  assert.deepEqual(
    instrumentIndexes.get(INDEXES.INSTRUMENTS_BY_PROVIDER_SYMBOL).keyPath,
    ['provider', 'symbol'],
  );
  assert.equal(
    instrumentIndexes.get(INDEXES.INSTRUMENTS_BY_PROVIDER_SYMBOL).options
      .unique,
    true,
  );

  const dailyIndexes = db.stores.get(STORES.DAILY_STATS).indexes;
  assert.equal(
    dailyIndexes.get(INDEXES.DAILY_STATS_BY_DATE).keyPath,
    'date',
  );

  const ledgerIndexes = db.stores.get(STORES.LEDGER_ENTRIES).indexes;
  assert.deepEqual(
    ledgerIndexes.get(INDEXES.LEDGER_BY_ACCOUNT_OCCURRED_AT).keyPath,
    ['accountId', 'occurredAt'],
  );
  assert.equal(
    ledgerIndexes.get(INDEXES.LEDGER_BY_TRADE).keyPath,
    'tradeId',
  );
});

test('schema v3 migration from v1 adds ledger/app-state stores and upgrades instrument indexes', () => {
  const db = createFakeDatabase();
  const instruments = createStore(STORES.INSTRUMENTS, 'id');
  instruments.createIndex(INDEXES.INSTRUMENTS_BY_SYMBOL, 'symbol', {
    unique: true,
  });
  db.stores.set(STORES.INSTRUMENTS, instruments);

  upgradeSchema(db, 1, db.transaction([STORES.INSTRUMENTS]));

  assert.deepEqual([...db.stores.keys()], [
    STORES.INSTRUMENTS,
    STORES.LEDGER_ENTRIES,
    STORES.APP_STATE,
  ]);
  assert.equal(
    instruments.indexes.get(INDEXES.INSTRUMENTS_BY_SYMBOL).options.unique,
    false,
  );
  assert.deepEqual(
    instruments.indexes.get(INDEXES.INSTRUMENTS_BY_PROVIDER_SYMBOL).keyPath,
    ['provider', 'symbol'],
  );
});

test('schema v3 migration from v2 preserves existing stores and adds provider index', () => {
  const db = createFakeDatabase();
  const instruments = createStore(STORES.INSTRUMENTS, 'id');
  instruments.createIndex(INDEXES.INSTRUMENTS_BY_SYMBOL, 'symbol', {
    unique: true,
  });
  db.stores.set(STORES.INSTRUMENTS, instruments);
  db.stores.set(STORES.ACCOUNTS, createStore(STORES.ACCOUNTS, 'id'));

  upgradeSchema(db, 2, db.transaction([STORES.INSTRUMENTS]));

  assert.deepEqual([...db.stores.keys()], [
    STORES.INSTRUMENTS,
    STORES.ACCOUNTS,
  ]);
  assert.equal(
    instruments.indexes.get(INDEXES.INSTRUMENTS_BY_SYMBOL).options.unique,
    false,
  );
  assert.equal(
    instruments.indexes.get(INDEXES.INSTRUMENTS_BY_PROVIDER_SYMBOL).options
      .unique,
    true,
  );
});

test('schema migration is a no-op for the current version', () => {
  const db = createFakeDatabase();
  upgradeSchema(db, 3);
  assert.equal(db.stores.size, 0);
});
