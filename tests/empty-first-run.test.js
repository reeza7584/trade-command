import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { loadDashboardData } from '../src/app/app.js';
import {
  createAccount,
  ensureActiveAccount,
  getAccount,
  getActiveAccountId,
  listAccounts,
} from '../src/db/accounts.js';
import { listLedgerEntriesForAccount } from '../src/db/ledger.js';
import { listTradesForAccount } from '../src/db/trades.js';
import { openDatabase } from '../src/db/idb.js';
import { STORES } from '../src/db/schema.js';
import { createFakeIndexedDB } from './helpers/fake-indexeddb.js';
import {
  INITIAL_NOW,
  createAccountInput,
  openEmptyTestDb,
} from './helpers/milestone21.js';
import { seedLegacyPrimaryAccount } from './helpers/legacy-fixture.js';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));

function countStore(db, storeName) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([storeName], 'readonly');
    const request = transaction.objectStore(storeName).count();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function collectSourceFiles(dir = resolve(ROOT, 'src')) {
  const files = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = resolve(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectSourceFiles(fullPath));
    } else if (entry.name.endsWith('.js')) {
      files.push(fullPath);
    }
  }
  return files;
}

test('fresh install: database starts with zero accounts, trades, ledger entries, and no seeded data', async () => {
  const { db, factory } = await openEmptyTestDb();

  assert.deepEqual(await listAccounts(db), []);
  assert.equal(await getAccount(db), undefined);
  assert.equal(await getActiveAccountId(db), null);
  assert.equal(await ensureActiveAccount(db), null);
  assert.deepEqual(await listAccounts(db), []);
  assert.deepEqual(await listLedgerEntriesForAccount(db, 'primary'), []);
  assert.deepEqual(await listTradesForAccount(db, 'primary'), []);

  for (const storeName of [
    STORES.ACCOUNTS,
    STORES.TRADES,
    STORES.INSTRUMENTS,
    STORES.DAILY_STATS,
    STORES.LEDGER_ENTRIES,
  ]) {
    assert.equal(await countStore(db, storeName), 0, `${storeName} should be empty`);
  }
  // appState only holds app metadata (schema version); no active account is set.
  assert.equal(await countStore(db, STORES.APP_STATE), 1);
  assert.equal(await getActiveAccountId(db), null);

  db.close();
  const reopened = await openDatabase({ factory });
  assert.deepEqual(await listAccounts(reopened), []);
  assert.equal(await ensureActiveAccount(reopened), null);
  assert.equal(await countStore(reopened, STORES.ACCOUNTS), 0);
});

test('fresh install: dashboard data model is empty-safe and does not create an account', async () => {
  const { db } = await openEmptyTestDb();
  const now = new Date('2026-12-25T10:00:00.000Z');
  const model = await loadDashboardData(db, now);

  assert.equal(model.account, null);
  assert.deepEqual(model.accounts, []);
  assert.deepEqual(model.trades, []);
  assert.deepEqual(model.ledgerEntries, []);
  assert.deepEqual(model.instruments, []);
  assert.equal(model.risk, null);
  assert.equal(model.drawdown, null);
  assert.equal(model.summary.totalTrades, 0);
  assert.equal(model.dailyLoss.locked, false);
  assert.equal(model.dailyLoss.lossCount, 0);

  // Loading the empty model must never seed data.
  assert.deepEqual(await listAccounts(db), []);
  assert.equal(await countStore(db, STORES.LEDGER_ENTRIES), 0);
});

test('first account creation: creates the only account, activates it, and survives reopen', async () => {
  const { db, factory } = await openEmptyTestDb();

  const created = await createAccount(db, createAccountInput(), {
    now: () => INITIAL_NOW,
  });

  assert.notEqual(created.id, 'primary');
  assert.equal(created.name, 'Personal Alpha');
  assert.equal(created.accountType, 'Personal');
  assert.notEqual(created.name, 'Zora FX');
  assert.notEqual(created.type, 'Two-Step Classic');

  const accounts = await listAccounts(db);
  assert.equal(accounts.length, 1);
  assert.deepEqual(accounts, [created]);
  assert.equal(await getActiveAccountId(db), created.id);
  assert.equal((await ensureActiveAccount(db)).id, created.id);
  assert.equal((await getAccount(db, created.id)).name, 'Personal Alpha');

  db.close();
  const reopened = await openDatabase({ factory });
  const active = await ensureActiveAccount(reopened);
  assert.equal(active.id, created.id);
  assert.equal((await listAccounts(reopened)).length, 1);

  const model = await loadDashboardData(reopened, INITIAL_NOW);
  assert.equal(model.account.id, created.id);
  assert.equal(model.accounts.length, 1);
  // 1.50% of 2,500.00 is 37.50, capped by the account's 25.00 risk limit.
  assert.equal(model.risk.riskCents, 2_500);
  assert.equal(model.ledgerEntries.length, 1);
  assert.equal(model.ledgerEntries[0].type, 'initial_balance');
});

test('existing databases with accounts remain untouched and never show the empty welcome model', async () => {
  const { db } = await openEmptyTestDb();
  const seeded = await seedLegacyPrimaryAccount(db, {
    now: () => INITIAL_NOW,
  });

  const active = await ensureActiveAccount(db);
  assert.equal(active.id, 'primary');
  assert.equal(active.name, seeded.name);
  assert.equal(active.initialBalanceCents, seeded.initialBalanceCents);
  assert.equal((await listAccounts(db)).length, 1);

  const model = await loadDashboardData(db, INITIAL_NOW);
  assert.equal(model.account.id, 'primary');
  assert.equal(model.account.name, seeded.name);
  assert.equal(model.accounts.length, 1);

  // Reading the model must not overwrite or add records.
  assert.equal((await listAccounts(db)).length, 1);
  assert.equal(await countStore(db, STORES.ACCOUNTS), 1);
});

test('welcome screen: index.html provides a hidden first-run welcome view with a create action', () => {
  const html = readFileSync(resolve(ROOT, 'index.html'), 'utf8');
  const welcomeSection = html.match(
    /<section id="welcome-view"[\s\S]*?<\/section>/,
  );
  assert.ok(welcomeSection, 'welcome-view section should exist');
  assert.match(welcomeSection[0], /\bhidden\b/);
  assert.match(welcomeSection[0], /id="welcome-create-button"/);
  assert.match(welcomeSection[0], /Create your first account/);
  assert.match(welcomeSection[0], /TRADE COMMAND starts completely empty/);

  const sw = readFileSync(resolve(ROOT, 'sw.js'), 'utf8');
  assert.ok(sw.includes("'./src/ui/welcome-view.js'"));
  assert.ok(sw.includes("'./styles/welcome.css'"));
});

test('production source contains no preconfigured account names, broker examples, or first-run seeding helpers', () => {
  const files = collectSourceFiles();
  assert.ok(files.length > 0);
  for (const file of files) {
    const source = readFileSync(file, 'utf8');
    const relative = file.slice(ROOT.length + 1).replaceAll('\\', '/');
    assert.doesNotMatch(source, /Zora FX/i, `${relative} should not contain Zora FX`);
    assert.doesNotMatch(
      source,
      /Two-Step Classic/i,
      `${relative} should not contain Two-Step Classic`,
    );
    assert.doesNotMatch(
      source,
      /ensureInitialAccount|createInitialAccount|DEFAULT_ACCOUNT_SETTINGS/,
      `${relative} should not contain first-run seeding helpers`,
    );
  }
});
