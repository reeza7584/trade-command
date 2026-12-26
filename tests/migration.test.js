import test from 'node:test';
import assert from 'node:assert/strict';

import { ensureActiveAccount, getAccount, listAccounts } from '../src/db/accounts.js';
import { listDailyStatsForAccount } from '../src/db/daily-stats.js';
import { openDatabase } from '../src/db/idb.js';
import {
  calculateLedgerBalanceCents,
  listLedgerEntriesForAccount,
  reconcileAccountLedger,
} from '../src/db/ledger.js';
import {
  DB_NAME,
  DB_VERSION,
  INDEXES,
  STORES,
} from '../src/db/schema.js';
import { listTradesForAccount } from '../src/db/trades.js';
import { createFakeIndexedDB } from './helpers/fake-indexeddb.js';

const ACCOUNT_CREATED_AT = '2026-12-22T09:00:00.000Z';
const TRADE_ONE_AT = '2026-12-22T10:00:00.000Z';
const TRADE_TWO_AT = '2026-12-22T11:00:00.000Z';
const TRADE_DATE = '2026-12-22';

function legacyAccount(overrides = {}) {
  return {
    id: 'primary',
    name: 'Zora FX',
    type: 'Two-Step Classic',
    currency: 'USD',
    initialBalanceCents: 100_000,
    closedBalanceCents: 100_750,
    riskBps: 50,
    createdAt: ACCOUNT_CREATED_AT,
    updatedAt: TRADE_TWO_AT,
    ...overrides,
  };
}

function legacyTrade(overrides = {}) {
  return {
    id: 'trade-legacy-1',
    accountId: 'primary',
    registrationKey: 'legacy-key-1',
    symbol: 'EUR/USD',
    direction: 'buy',
    entryPrice: '1.0850',
    stopLoss: '1.0800',
    takeProfit: '1.0950',
    riskAmountCents: 500,
    netPnlCents: 1_250,
    result: 'win',
    tradeDate: TRADE_DATE,
    closedAt: `${TRADE_DATE}T00:00:00.000Z`,
    createdAt: TRADE_ONE_AT,
    ...overrides,
  };
}

function createVersionOneSchema(db) {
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
    unique: true,
  });

  const dailyStats = db.createObjectStore(STORES.DAILY_STATS, {
    keyPath: ['accountId', 'date'],
  });
  dailyStats.createIndex(INDEXES.DAILY_STATS_BY_DATE, 'date', {
    unique: false,
  });
}

async function openVersionOneDatabase(factory) {
  const db = await new Promise((resolve, reject) => {
    const request = factory.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      try {
        createVersionOneSchema(request.result);
      } catch (error) {
        reject(error);
      }
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });

  return db;
}

async function writeRecords(db, recordsByStore) {
  await new Promise((resolve, reject) => {
    const storeNames = Object.keys(recordsByStore);
    const transaction = db.transaction(storeNames, 'readwrite');
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error);
    for (const [storeName, records] of Object.entries(recordsByStore)) {
      const store = transaction.objectStore(storeName);
      for (const record of records) {
        store.put(record);
      }
    }
  });
}

async function seedVersionOne(factory, { accounts, trades, dailyStats = [] }) {
  const db = await openVersionOneDatabase(factory);
  assert.equal(db.version, 1);
  await writeRecords(db, {
    [STORES.ACCOUNTS]: accounts,
    [STORES.TRADES]: trades,
    [STORES.DAILY_STATS]: dailyStats,
  });
  db.close();
}

test('migration v1 -> v2 preserves Zora FX, trades, and daily stats and backfills the ledger', async () => {
  const factory = createFakeIndexedDB();
  const firstTrade = legacyTrade();
  const secondTrade = legacyTrade({
    id: 'trade-legacy-2',
    registrationKey: 'legacy-key-2',
    netPnlCents: -500,
    result: 'loss',
    createdAt: TRADE_TWO_AT,
  });
  const dailyStat = {
    accountId: 'primary',
    date: TRADE_DATE,
    realizedPnlCents: 750,
    tradeCount: 2,
    updatedAt: TRADE_TWO_AT,
  };

  await seedVersionOne(factory, {
    accounts: [legacyAccount()],
    trades: [firstTrade, secondTrade],
    dailyStats: [dailyStat],
  });

  const db = await openDatabase({ factory });

  const account = await getAccount(db, 'primary');
  assert.equal(account.name, 'Zora FX');
  assert.equal(account.type, 'Two-Step Classic');
  assert.equal(account.accountType, 'Prop');
  assert.equal(account.currency, 'USD');
  assert.equal(account.initialBalanceCents, 100_000);
  assert.equal(account.closedBalanceCents, 100_750);
  assert.equal(account.peakBalanceCents, 100_750);
  assert.equal(account.riskBps, 50);
  assert.equal(account.riskLimitCents, 0);
  assert.equal(account.drawdownLimitCents, 0);
  assert.equal(account.createdAt, ACCOUNT_CREATED_AT);
  assert.equal(account.updatedAt, TRADE_TWO_AT);

  const trades = await listTradesForAccount(db, 'primary');
  assert.equal(trades.length, 2);
  assert.deepEqual(trades.map((trade) => trade.id), [
    'trade-legacy-1',
    'trade-legacy-2',
  ]);
  assert.deepEqual(trades[0], firstTrade);
  assert.deepEqual(trades[1], secondTrade);

  const stats = await listDailyStatsForAccount(db, 'primary');
  assert.equal(stats.length, 1);
  assert.deepEqual(stats[0], dailyStat);

  const ledger = await listLedgerEntriesForAccount(db, 'primary');
  assert.deepEqual(
    ledger.map((entry) => ({
      type: entry.type,
      amountCents: entry.amountCents,
      balanceAfterCents: entry.balanceAfterCents,
      operation: entry.operation,
      tradeId: entry.tradeId,
      reason: entry.reason,
    })),
    [
      {
        type: 'initial_balance',
        amountCents: 100_000,
        balanceAfterCents: 100_000,
        operation: undefined,
        tradeId: undefined,
        reason: undefined,
      },
      {
        type: 'trade_pnl',
        amountCents: 1_250,
        balanceAfterCents: 101_250,
        operation: 'register',
        tradeId: 'trade-legacy-1',
        reason: undefined,
      },
      {
        type: 'trade_pnl',
        amountCents: -500,
        balanceAfterCents: 100_750,
        operation: 'register',
        tradeId: 'trade-legacy-2',
        reason: undefined,
      },
    ],
  );
  assert.equal(calculateLedgerBalanceCents(ledger), 100_750);
  assert.equal(ledger[1].tradeDate, TRADE_DATE);
  assert.equal(ledger[2].tradeDate, TRADE_DATE);

  const reconciliation = await reconcileAccountLedger(db, 'primary');
  assert.equal(reconciliation.isConsistent, true);
  assert.equal(reconciliation.ledgerBalanceCents, 100_750);

  const accounts = await listAccounts(db);
  assert.equal(accounts.length, 1);
  assert.equal(accounts[0].name, 'Zora FX');
  assert.equal((await ensureActiveAccount(db)).id, 'primary');

  // Reopening must not duplicate backfilled ledger entries.
  db.close();
  const reopened = await openDatabase({ factory });
  assert.equal((await listLedgerEntriesForAccount(reopened, 'primary')).length, 3);
  assert.equal((await getAccount(reopened, 'primary')).closedBalanceCents, 100_750);
  assert.equal((await listTradesForAccount(reopened, 'primary')).length, 2);
  assert.equal((await listDailyStatsForAccount(reopened, 'primary')).length, 1);
  assert.equal(await getAccount(reopened, 'primary').then((item) => item.id), 'primary');
  reopened.close();
});

test('migration v1 -> v2 records a reconciling adjustment when legacy balance differs from ledger', async () => {
  const factory = createFakeIndexedDB();
  await seedVersionOne(factory, {
    accounts: [legacyAccount({ closedBalanceCents: 101_000 })],
    trades: [legacyTrade()],
  });

  const db = await openDatabase({ factory });
  const ledger = await listLedgerEntriesForAccount(db, 'primary');

  assert.equal(ledger.length, 3);
  assert.equal(ledger[2].type, 'adjustment');
  assert.equal(ledger[2].amountCents, -250);
  assert.equal(ledger[2].balanceAfterCents, 101_000);
  assert.equal(ledger[2].reason, 'Migrated legacy balance');
  assert.equal(calculateLedgerBalanceCents(ledger), 101_000);

  const account = await getAccount(db, 'primary');
  assert.equal(account.closedBalanceCents, 101_000);
  assert.equal(account.peakBalanceCents, 101_000);

  const reconciliation = await reconcileAccountLedger(db, 'primary');
  assert.equal(reconciliation.isConsistent, true);
  assert.equal(reconciliation.ledgerBalanceCents, 101_000);
});

test('migration v1 -> v2 normalizes a non-Zora legacy account without seeding Zora FX', async () => {
  const factory = createFakeIndexedDB();
  const customAccount = legacyAccount({
    id: 'legacy-custom',
    name: 'Old Personal',
    type: 'Personal',
    currency: 'EUR',
    initialBalanceCents: 250_000,
    closedBalanceCents: 250_000,
  });
  await seedVersionOne(factory, {
    accounts: [customAccount],
    trades: [],
  });

  const db = await openDatabase({ factory });
  const accounts = await listAccounts(db);
  assert.equal(accounts.length, 1);
  assert.equal(accounts[0].id, 'legacy-custom');
  assert.equal(accounts[0].name, 'Old Personal');
  assert.equal(accounts[0].accountType, 'Personal');
  assert.equal(accounts[0].currency, 'EUR');

  const active = await ensureActiveAccount(db);
  assert.equal(active.id, 'legacy-custom');
  assert.equal((await listAccounts(db)).length, 1);
  assert.equal(await getAccount(db, 'primary'), undefined);

  const ledger = await listLedgerEntriesForAccount(db, 'legacy-custom');
  assert.equal(ledger.length, 1);
  assert.equal(ledger[0].type, 'initial_balance');
  assert.equal(ledger[0].amountCents, 250_000);
});

test('migration v1 -> v2 rolls back data backfill on a write failure and keeps v1 records intact', async () => {
  const factory = createFakeIndexedDB();
  await seedVersionOne(factory, {
    accounts: [legacyAccount()],
    trades: [legacyTrade()],
  });

  factory.setFailWrite(({ store, operation }) =>
    store === STORES.LEDGER_ENTRIES && operation === 'add'
      ? new Error('Simulated ledger write failure')
      : null,
  );

  await assert.rejects(
    () => openDatabase({ factory }),
    /Could not migrate local data/,
  );

  factory.setFailWrite(null);

  // Reopen without migration to inspect that v1 records were not lost or
  // partially changed by the failed backfill transaction.
  const rawDb = await new Promise((resolve, reject) => {
    const request = factory.open(DB_NAME, DB_VERSION);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });

  const account = await new Promise((resolve, reject) => {
    const tx = rawDb.transaction([STORES.ACCOUNTS], 'readonly');
    const req = tx.objectStore(STORES.ACCOUNTS).get('primary');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  assert.equal(account.name, 'Zora FX');
  assert.equal(account.closedBalanceCents, 100_750);
  assert.equal(account.accountType, undefined);
  assert.equal('peakBalanceCents' in account, false);

  const ledgerCount = await new Promise((resolve, reject) => {
    const tx = rawDb.transaction([STORES.LEDGER_ENTRIES], 'readonly');
    const req = tx.objectStore(STORES.LEDGER_ENTRIES).count();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  assert.equal(ledgerCount, 0);
  rawDb.close();

  // A later open with writes working completes migration exactly once.
  const migrated = await openDatabase({ factory });
  const migratedLedger = await listLedgerEntriesForAccount(migrated, 'primary');
  assert.equal(migratedLedger.length, 3);
  assert.equal(migratedLedger[2].type, 'adjustment');
  assert.equal(migratedLedger[2].amountCents, -500);
  assert.equal(calculateLedgerBalanceCents(migratedLedger), 100_750);
  assert.equal((await getAccount(migrated, 'primary')).accountType, 'Prop');
  assert.equal((await reconcileAccountLedger(migrated, 'primary')).isConsistent, true);
});
