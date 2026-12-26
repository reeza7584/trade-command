import test from 'node:test';
import assert from 'node:assert/strict';

import { ValidationError } from '../src/calculations/errors.js';
import {
  calculateAccountDrawdown,
  calculateAccountRisk,
} from '../src/calculations/risk-engine.js';
import {
  createAccount,
  ensureActiveAccount,
  getAccount,
  getActiveAccountId,
  listAccounts,
  setActiveAccount,
  updateAccount,
} from '../src/db/accounts.js';
import { getDailyStat } from '../src/db/daily-stats.js';
import { openDatabase } from '../src/db/idb.js';
import {
  listLedgerEntriesForAccount,
  reconcileAccountLedger,
} from '../src/db/ledger.js';
import { STORES } from '../src/db/schema.js';
import {
  listTradesForAccount,
  registerTrade,
} from '../src/db/trades.js';
import { summarizeJournal } from '../src/journal/trade-stats.js';
import { createFakeIndexedDB } from './helpers/fake-indexeddb.js';
import {
  INITIAL_NOW,
  TRADE_NOW,
  createAccountInput,
  openTestDb,
  tradeInput,
} from './helpers/milestone21.js';

const SECOND_NOW = new Date('2026-12-22T11:00:00.000Z');

test('accounts: creates multiple independent accounts with validated settings and active selection', async () => {
  const { db, factory } = await openTestDb();

  const initialAccounts = await listAccounts(db);
  assert.equal(initialAccounts.length, 1);
  assert.equal(initialAccounts[0].id, 'primary');
  assert.equal(initialAccounts[0].name, 'Zora FX');
  assert.equal(initialAccounts[0].accountType, 'Prop');
  assert.equal(await getActiveAccountId(db), 'primary');

  const account = await createAccount(db, createAccountInput(), {
    now: () => SECOND_NOW,
  });

  assert.notEqual(account.id, 'primary');
  assert.equal(account.name, 'Personal Alpha');
  assert.equal(account.accountType, 'Personal');
  assert.equal(account.type, 'Personal');
  assert.equal(account.currency, 'EUR');
  assert.equal(account.initialBalanceCents, 250_000);
  assert.equal(account.closedBalanceCents, 250_000);
  assert.equal(account.peakBalanceCents, 250_000);
  assert.equal(account.riskBps, 150);
  assert.equal(account.riskLimitCents, 2_500);
  assert.equal(account.drawdownLimitCents, 50_000);
  assert.equal(account.createdAt, SECOND_NOW.toISOString());
  assert.equal(account.updatedAt, SECOND_NOW.toISOString());

  assert.equal(await getActiveAccountId(db), account.id);
  const accounts = await listAccounts(db);
  assert.equal(accounts.length, 2);
  assert.deepEqual(
    accounts.map((item) => item.name),
    ['Zora FX', 'Personal Alpha'],
  );
  assert.equal((await getAccount(db, 'primary')).name, 'Zora FX');

  const ledger = await listLedgerEntriesForAccount(db, account.id);
  assert.equal(ledger.length, 1);
  assert.equal(ledger[0].type, 'initial_balance');
  assert.equal(ledger[0].amountCents, 250_000);
  assert.equal(ledger[0].balanceAfterCents, 250_000);

  await assert.rejects(
    () =>
      createAccount(db, createAccountInput({ name: '  personal alpha  ' }), {
        now: () => SECOND_NOW,
      }),
    (error) =>
      error instanceof ValidationError && error.field === 'name',
  );
  await assert.rejects(
    () => createAccount(db, createAccountInput({ accountType: 'Broker' })),
    (error) =>
      error instanceof ValidationError && error.field === 'accountType',
  );
  await assert.rejects(
    () => createAccount(db, createAccountInput({ currency: 'US' })),
    (error) =>
      error instanceof ValidationError && error.field === 'currency',
  );
  await assert.rejects(
    () => createAccount(db, createAccountInput({ initialBalance: '-10.00' })),
    (error) =>
      error instanceof ValidationError && error.field === 'initialBalance',
  );
  await assert.rejects(
    () => createAccount(db, createAccountInput({ riskPercent: '0' })),
    (error) =>
      error instanceof ValidationError && error.field === 'riskPercent',
  );

  db.close();
  const reopened = await openDatabase({ factory });
  const active = await ensureActiveAccount(reopened, {
    now: () => new Date('2026-12-23T08:00:00.000Z'),
  });
  assert.equal(active.id, account.id);
  assert.equal(active.name, 'Personal Alpha');
});

test('accounts: switching active account persists and never mixes trades, stats, or ledger', async () => {
  const { db, factory } = await openTestDb();

  await registerTrade(
    db,
    tradeInput({ realizedPnl: '12.50', result: 'win' }),
    { now: () => TRADE_NOW },
  );
  const second = await createAccount(db, createAccountInput(), {
    now: () => SECOND_NOW,
  });
  await registerTrade(
    db,
    tradeInput({ realizedPnl: '-20.00', result: 'loss' }),
    { now: () => new Date('2026-12-22T11:05:00.000Z'), accountId: second.id },
  );

  const primary = await getAccount(db, 'primary');
  const secondAfter = await getAccount(db, second.id);
  assert.equal(primary.closedBalanceCents, 101_250);
  assert.equal(secondAfter.closedBalanceCents, 248_000);

  const primaryTrades = await listTradesForAccount(db, 'primary');
  const secondTrades = await listTradesForAccount(db, second.id);
  assert.equal(primaryTrades.length, 1);
  assert.equal(secondTrades.length, 1);
  assert.equal(primaryTrades[0].accountId, 'primary');
  assert.equal(primaryTrades[0].netPnlCents, 1_250);
  assert.equal(secondTrades[0].accountId, second.id);
  assert.equal(secondTrades[0].netPnlCents, -2_000);
  assert.equal(
    summarizeJournal(primaryTrades).wins,
    1,
  );
  assert.equal(summarizeJournal(secondTrades).losses, 1);
  assert.equal(summarizeJournal(secondTrades).wins, 0);

  const primaryDaily = await getDailyStat(db, 'primary', '2026-12-22');
  const secondDaily = await getDailyStat(db, second.id, '2026-12-22');
  assert.equal(primaryDaily.tradeCount, 1);
  assert.equal(primaryDaily.realizedPnlCents, 1_250);
  assert.equal(secondDaily.tradeCount, 1);
  assert.equal(secondDaily.realizedPnlCents, -2_000);

  const primaryLedger = await listLedgerEntriesForAccount(db, 'primary');
  const secondLedger = await listLedgerEntriesForAccount(db, second.id);
  assert.deepEqual(
    primaryLedger.map((entry) => entry.type),
    ['initial_balance', 'trade_pnl'],
  );
  assert.deepEqual(
    secondLedger.map((entry) => entry.type),
    ['initial_balance', 'trade_pnl'],
  );
  assert.equal(primaryLedger[1].amountCents, 1_250);
  assert.equal(secondLedger[1].amountCents, -2_000);

  assert.equal(await getActiveAccountId(db), second.id);
  const switched = await setActiveAccount(db, 'primary', {
    now: () => new Date('2026-12-22T12:00:00.000Z'),
  });
  assert.equal(switched.id, 'primary');
  assert.equal(await getActiveAccountId(db), 'primary');
  assert.equal(
    (await ensureActiveAccount(db)).id,
    'primary',
  );

  await setActiveAccount(db, second.id);
  db.close();

  const reopened = await openDatabase({ factory });
  const persisted = await ensureActiveAccount(reopened);
  assert.equal(persisted.id, second.id);
  assert.equal((await listTradesForAccount(reopened, persisted.id)).length, 1);
  assert.equal((await listTradesForAccount(reopened, 'primary')).length, 1);
  assert.equal((await getAccount(reopened, 'primary')).closedBalanceCents, 101_250);
  assert.equal((await getAccount(reopened, second.id)).closedBalanceCents, 248_000);
});

test('accounts: risk percentage, risk cap, and drawdown limits are account-specific and safely editable', async () => {
  const { db } = await openTestDb();

  const zora = await getAccount(db, 'primary');
  assert.equal(calculateAccountRisk(zora).riskCents, 500);
  assert.equal(calculateAccountRisk(zora).limitApplied, false);
  assert.equal(calculateAccountDrawdown(zora).drawdownLimitCents, 0);

  const second = await createAccount(
    db,
    createAccountInput({
      name: 'Capped Personal',
      initialBalance: '2000.00',
      riskPercent: '1.00',
      riskLimit: '15.00',
      drawdownLimit: '300.00',
    }),
    { now: () => SECOND_NOW },
  );

  const initialRisk = calculateAccountRisk(second);
  assert.equal(initialRisk.balanceCents, 200_000);
  assert.equal(initialRisk.riskBps, 100);
  assert.equal(initialRisk.riskCents, 1_500);
  assert.equal(initialRisk.limitApplied, true);

  await registerTrade(
    db,
    tradeInput({ realizedPnl: '-500.00', result: 'loss' }),
    { now: () => new Date('2026-12-22T11:10:00.000Z'), accountId: second.id },
  );

  const afterLoss = await getAccount(db, second.id);
  assert.equal(afterLoss.closedBalanceCents, 150_000);
  const drawdown = calculateAccountDrawdown(afterLoss);
  assert.equal(drawdown.peakBalanceCents, 200_000);
  assert.equal(drawdown.drawdownCents, 50_000);
  assert.equal(drawdown.drawdownLimitCents, 30_000);
  assert.equal(drawdown.remainingCents, 0);
  assert.equal(drawdown.limitReached, true);
  assert.equal(drawdown.limitBreached, true);

  const uncappedRisk = calculateAccountRisk(
    await updateAccount(
      db,
      second.id,
      { riskPercent: '2.00', riskLimit: '' },
      { now: () => new Date('2026-12-22T11:15:00.000Z') },
    ),
  );
  assert.equal(uncappedRisk.balanceCents, 150_000);
  assert.equal(uncappedRisk.riskBps, 200);
  assert.equal(uncappedRisk.riskCents, 3_000);
  assert.equal(uncappedRisk.limitApplied, false);

  const updated = await updateAccount(
    db,
    second.id,
    {
      name: 'Renamed Personal',
      accountType: 'Other',
      currency: 'GBP',
      riskPercent: '0.50',
      riskLimit: '10.00',
      drawdownLimit: '100.00',
    },
    { now: () => new Date('2026-12-22T11:20:00.000Z') },
  );
  assert.equal(updated.name, 'Renamed Personal');
  assert.equal(updated.accountType, 'Other');
  assert.equal(updated.type, 'Other');
  assert.equal(updated.currency, 'GBP');
  assert.equal(updated.riskBps, 50);
  assert.equal(updated.riskLimitCents, 1_000);
  assert.equal(updated.drawdownLimitCents, 10_000);
  assert.equal(updated.initialBalanceCents, 200_000);
  assert.equal(updated.closedBalanceCents, 150_000);

  await assert.rejects(
    () =>
      updateAccount(db, second.id, { initialBalance: '9999.00' }),
    (error) =>
      error instanceof ValidationError && error.field === 'initialBalance',
  );
  const unchanged = await getAccount(db, second.id);
  assert.equal(unchanged.initialBalanceCents, 200_000);
  assert.equal(unchanged.closedBalanceCents, 150_000);

  const zoraAfter = await getAccount(db, 'primary');
  assert.equal(zoraAfter.riskBps, 50);
  assert.equal(zoraAfter.closedBalanceCents, 100_000);
  assert.equal(calculateAccountRisk(zoraAfter).riskCents, 500);
});

test('accounts: account creation rolls back completely if ledger or account write fails', async () => {
  const { db, factory } = await openTestDb();

  for (const failing of [
    { store: STORES.ACCOUNTS, operation: 'add' },
    { store: STORES.LEDGER_ENTRIES, operation: 'add' },
  ]) {
    factory.setFailWrite(({ store, operation }) =>
      store === failing.store && operation === failing.operation
        ? new Error(`Simulated ${store} ${operation} failure`)
        : null,
    );

    await assert.rejects(
      () =>
        createAccount(db, createAccountInput({ name: `Failed ${failing.store}` }), {
          now: () => SECOND_NOW,
        }),
      /Simulated/,
    );

    assert.equal((await listAccounts(db)).length, 1);
    assert.equal(await getActiveAccountId(db), 'primary');
    assert.deepEqual(
      await listLedgerEntriesForAccount(db, 'primary'),
      [
        {
          id: 'ledger-initial-primary',
          accountId: 'primary',
          type: 'initial_balance',
          amountCents: 100_000,
          balanceAfterCents: 100_000,
          occurredAt: INITIAL_NOW.toISOString(),
          createdAt: INITIAL_NOW.toISOString(),
        },
      ],
    );
  }

  factory.setFailWrite(null);
  const created = await createAccount(db, createAccountInput(), {
    now: () => SECOND_NOW,
  });
  assert.equal(created.name, 'Personal Alpha');
  const reconciliation = await reconcileAccountLedger(db, created.id);
  assert.equal(reconciliation.isConsistent, true);
  assert.equal(reconciliation.ledgerBalanceCents, 250_000);
});

test('accounts: ensureActiveAccount never seeds an account when another account exists', async () => {
  const { db, factory } = await openTestDb();
  const second = await createAccount(
    db,
    createAccountInput({ name: 'Only Other' }),
    { now: () => SECOND_NOW, activate: true },
  );

  // Simulate a database that contains only the custom account by deleting the
  // legacy fixture directly (test-only setup for the no-seeding rule).
  await new Promise((resolve, reject) => {
    const tx = db.transaction(
      [STORES.ACCOUNTS, STORES.LEDGER_ENTRIES],
      'readwrite',
    );
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error);
    tx.objectStore(STORES.ACCOUNTS).delete('primary');
    tx.objectStore(STORES.LEDGER_ENTRIES).delete('ledger-initial-primary');
  });

  await setActiveAccount(db, second.id);
  const active = await ensureActiveAccount(db, { now: () => SECOND_NOW });
  assert.equal(active.id, second.id);
  assert.equal((await listAccounts(db)).length, 1);
  assert.equal((await listAccounts(db))[0].name, 'Only Other');

  db.close();
  const reopened = await openDatabase({ factory });
  const activeAfterReopen = await ensureActiveAccount(reopened);
  assert.equal(activeAfterReopen.id, second.id);
  assert.equal((await listAccounts(reopened)).length, 1);
});
