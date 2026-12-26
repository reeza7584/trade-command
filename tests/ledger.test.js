import test from 'node:test';
import assert from 'node:assert/strict';

import { ValidationError } from '../src/calculations/errors.js';
import { createAccount, getAccount } from '../src/db/accounts.js';
import { getDailyStat } from '../src/db/daily-stats.js';
import {
  calculateLedgerBalanceCents,
  listLedgerEntriesForAccount,
  reconcileAccountLedger,
  recordBalanceEvent,
} from '../src/db/ledger.js';
import { STORES } from '../src/db/schema.js';
import { listTradesForAccount, registerTrade } from '../src/db/trades.js';
import { summarizeJournal } from '../src/journal/trade-stats.js';
import {
  INITIAL_NOW,
  TRADE_NOW,
  createAccountInput,
  openTestDb,
  tradeInput,
} from './helpers/milestone21.js';

const DEPOSIT_AT = new Date('2026-12-22T12:00:00.000Z');
const WITHDRAWAL_AT = new Date('2026-12-22T12:05:00.000Z');
const ADJUSTMENT_AT = new Date('2026-12-22T12:10:00.000Z');
const ADJUSTMENT_TWO_AT = new Date('2026-12-22T12:15:00.000Z');

test('ledger: deposits, withdrawals, and reasoned adjustments reconcile with closed balance and never affect trade stats', async () => {
  const { db } = await openTestDb();

  const deposit = await recordBalanceEvent(
    db,
    'primary',
    { type: 'deposit', amount: '500.00', reason: 'Account top-up' },
    { now: () => DEPOSIT_AT },
  );
  assert.equal(deposit.entry.type, 'deposit');
  assert.equal(deposit.entry.amountCents, 50_000);
  assert.equal(deposit.entry.balanceAfterCents, 150_000);
  assert.equal(deposit.entry.reason, 'Account top-up');
  assert.equal(deposit.account.closedBalanceCents, 150_000);
  assert.equal(deposit.account.peakBalanceCents, 150_000);

  const withdrawal = await recordBalanceEvent(
    db,
    'primary',
    { type: 'withdrawal', amount: '200.00' },
    { now: () => WITHDRAWAL_AT },
  );
  assert.equal(withdrawal.entry.type, 'withdrawal');
  assert.equal(withdrawal.entry.amountCents, -20_000);
  assert.equal(withdrawal.entry.balanceAfterCents, 130_000);
  assert.equal('reason' in withdrawal.entry, false);

  const negativeAdjustment = await recordBalanceEvent(
    db,
    'primary',
    { type: 'adjustment', amount: '-50.00', reason: 'Correct fee entry' },
    { now: () => ADJUSTMENT_AT },
  );
  assert.equal(negativeAdjustment.entry.amountCents, -5_000);
  assert.equal(negativeAdjustment.entry.balanceAfterCents, 125_000);
  assert.equal(negativeAdjustment.entry.reason, 'Correct fee entry');

  const positiveAdjustment = await recordBalanceEvent(
    db,
    'primary',
    { type: 'adjustment', amountCents: 2_500, reason: 'Bank correction' },
    { now: () => ADJUSTMENT_TWO_AT },
  );
  assert.equal(positiveAdjustment.entry.amountCents, 2_500);
  assert.equal(positiveAdjustment.entry.balanceAfterCents, 127_500);

  const account = await getAccount(db, 'primary');
  assert.equal(account.initialBalanceCents, 100_000);
  assert.equal(account.closedBalanceCents, 127_500);
  assert.equal(account.peakBalanceCents, 150_000);

  const ledger = await listLedgerEntriesForAccount(db, 'primary');
  assert.deepEqual(
    ledger.map((entry) => ({
      type: entry.type,
      amountCents: entry.amountCents,
      balanceAfterCents: entry.balanceAfterCents,
    })),
    [
      {
        type: 'initial_balance',
        amountCents: 100_000,
        balanceAfterCents: 100_000,
      },
      { type: 'deposit', amountCents: 50_000, balanceAfterCents: 150_000 },
      {
        type: 'withdrawal',
        amountCents: -20_000,
        balanceAfterCents: 130_000,
      },
      {
        type: 'adjustment',
        amountCents: -5_000,
        balanceAfterCents: 125_000,
      },
      {
        type: 'adjustment',
        amountCents: 2_500,
        balanceAfterCents: 127_500,
      },
    ],
  );
  assert.equal(calculateLedgerBalanceCents(ledger), 127_500);

  const reconciliation = await reconcileAccountLedger(db, 'primary');
  assert.equal(reconciliation.isConsistent, true);
  assert.equal(reconciliation.ledgerBalanceCents, 127_500);
  assert.equal(reconciliation.accountBalanceCents, 127_500);
  assert.equal(reconciliation.entries.length, 5);

  // Balance events are not trades: journal stats, trades and daily stats stay empty.
  const trades = await listTradesForAccount(db, 'primary');
  assert.equal(trades.length, 0);
  const summary = summarizeJournal(trades);
  assert.equal(summary.totalTrades, 0);
  assert.equal(summary.wins, 0);
  assert.equal(summary.losses, 0);
  assert.equal(summary.netPnlCents, 0);
  assert.equal(summary.winRatePercent, 0);
  assert.equal(await getDailyStat(db, 'primary', '2026-12-22'), undefined);

  // A later trade only changes closed balance by its realized P/L; floating P/L is excluded.
  const afterEventsAt = new Date('2026-12-22T12:30:00.000Z');
  await registerTrade(
    db,
    tradeInput({ realizedPnl: '12.50', result: 'win', floatingPnl: '999.99' }),
    { now: () => afterEventsAt },
  );
  const afterTrade = await getAccount(db, 'primary');
  assert.equal(afterTrade.closedBalanceCents, 128_750);
  const afterLedger = await listLedgerEntriesForAccount(db, 'primary');
  assert.equal(afterLedger.length, 6);
  assert.equal(afterLedger[5].type, 'trade_pnl');
  assert.equal(afterLedger[5].amountCents, 1_250);
  assert.equal(afterLedger[5].balanceAfterCents, 128_750);
  assert.equal(calculateLedgerBalanceCents(afterLedger), 128_750);
  assert.equal(
    (await reconcileAccountLedger(db, 'primary')).isConsistent,
    true,
  );
});

test('ledger: balance events are account-scoped and isolated from other accounts', async () => {
  const { db } = await openTestDb();
  const second = await createAccount(db, createAccountInput(), {
    now: () => new Date('2026-12-22T11:00:00.000Z'),
  });

  await recordBalanceEvent(
    db,
    'primary',
    { type: 'deposit', amount: '100.00' },
    { now: () => DEPOSIT_AT },
  );
  await recordBalanceEvent(
    db,
    second.id,
    { type: 'withdrawal', amount: '250.00', reason: 'Owner payout' },
    { now: () => WITHDRAWAL_AT },
  );

  const primary = await getAccount(db, 'primary');
  const secondAfter = await getAccount(db, second.id);
  assert.equal(primary.closedBalanceCents, 110_000);
  assert.equal(secondAfter.closedBalanceCents, 225_000);

  const primaryLedger = await listLedgerEntriesForAccount(db, 'primary');
  const secondLedger = await listLedgerEntriesForAccount(db, second.id);
  assert.equal(primaryLedger.length, 2);
  assert.equal(secondLedger.length, 2);
  assert.equal(primaryLedger[1].type, 'deposit');
  assert.equal(secondLedger[1].type, 'withdrawal');
  assert.equal(secondLedger[1].reason, 'Owner payout');
  assert.equal(secondLedger[1].amountCents, -25_000);
  assert.equal(
    secondLedger.every((entry) => entry.accountId === second.id),
    true,
  );
  assert.equal(
    primaryLedger.every((entry) => entry.accountId === 'primary'),
    true,
  );
  assert.equal((await reconcileAccountLedger(db, 'primary')).isConsistent, true);
  assert.equal((await reconcileAccountLedger(db, second.id)).isConsistent, true);
});

test('ledger: validates events, requires adjustment reasons, and rejects negative balances atomically', async () => {
  const { db } = await openTestDb();

  const cases = [
    [
      { type: 'adjustment', amount: '10.00' },
      'reason',
    ],
    [
      { type: 'adjustment', amount: '10.00', reason: '   ' },
      'reason',
    ],
    [
      { type: 'adjustment', amount: '0.00', reason: 'Nothing' },
      'amount',
    ],
    [
      { type: 'deposit', amount: '0.00' },
      'amount',
    ],
    [
      { type: 'deposit', amount: '-10.00' },
      'amount',
    ],
    [
      { type: 'withdrawal', amount: '0.00' },
      'amount',
    ],
    [
      { type: 'withdrawal', amount: '1000.01' },
      'amount',
    ],
    [
      { type: 'adjustment', amount: '-1000.01', reason: 'Too much' },
      'amount',
    ],
    [
      { type: 'deposit', amount: '10.123' },
      'amount',
    ],
    [
      { type: 'transfer', amount: '10.00' },
      'type',
    ],
  ];

  for (const [input, field] of cases) {
    await assert.rejects(
      () => recordBalanceEvent(db, 'primary', input, { now: () => DEPOSIT_AT }),
      (error) => error instanceof ValidationError && error.field === field,
      `Expected ${JSON.stringify(input)} to fail on ${field}`,
    );
  }

  const unchanged = await getAccount(db, 'primary');
  assert.equal(unchanged.closedBalanceCents, 100_000);
  assert.equal((await listLedgerEntriesForAccount(db, 'primary')).length, 1);

  await assert.rejects(
    () =>
      recordBalanceEvent(db, 'missing-account', {
        type: 'deposit',
        amount: '10.00',
      }),
    (error) => error.code === 'ACCOUNT_NOT_FOUND',
  );
});

test('ledger: a failed account update rolls back the appended ledger entry', async () => {
  const { db, factory } = await openTestDb();
  factory.setFailWrite(({ store, operation }) =>
    store === STORES.ACCOUNTS && operation === 'put'
      ? new Error('Simulated account write failure')
      : null,
  );

  await assert.rejects(
    () =>
      recordBalanceEvent(
        db,
        'primary',
        { type: 'deposit', amount: '75.00', reason: 'Should roll back' },
        { now: () => DEPOSIT_AT },
      ),
    /Simulated account write failure/,
  );

  assert.equal((await getAccount(db, 'primary')).closedBalanceCents, 100_000);
  const ledger = await listLedgerEntriesForAccount(db, 'primary');
  assert.equal(ledger.length, 1);
  assert.equal(ledger[0].type, 'initial_balance');
  assert.equal((await reconcileAccountLedger(db, 'primary')).isConsistent, true);

  factory.setFailWrite(({ store, operation }) =>
    store === STORES.LEDGER_ENTRIES && operation === 'add'
      ? new Error('Simulated ledger write failure')
      : null,
  );
  await assert.rejects(
    () =>
      recordBalanceEvent(
        db,
        'primary',
        { type: 'deposit', amount: '75.00' },
        { now: () => DEPOSIT_AT },
      ),
    /Simulated ledger write failure/,
  );
  assert.equal((await getAccount(db, 'primary')).closedBalanceCents, 100_000);
  assert.equal((await listLedgerEntriesForAccount(db, 'primary')).length, 1);
});

test('ledger: reconciliation detects a tampered balance and can repair it from the ledger', async () => {
  const { db } = await openTestDb();
  await recordBalanceEvent(
    db,
    'primary',
    { type: 'deposit', amount: '100.00' },
    { now: () => DEPOSIT_AT },
  );

  // Simulate an external/tampered account balance without a ledger entry.
  await new Promise((resolve, reject) => {
    const tx = db.transaction([STORES.ACCOUNTS], 'readwrite');
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error);
    const store = tx.objectStore(STORES.ACCOUNTS);
    const request = store.get('primary');
    request.onsuccess = () => {
      store.put({ ...request.result, closedBalanceCents: 999_999 });
    };
  });

  const detected = await reconcileAccountLedger(db, 'primary');
  assert.equal(detected.isConsistent, false);
  assert.equal(detected.accountBalanceCents, 999_999);
  assert.equal(detected.ledgerBalanceCents, 110_000);
  assert.equal(detected.repaired, false);
  assert.equal((await getAccount(db, 'primary')).closedBalanceCents, 999_999);

  const repaired = await reconcileAccountLedger(db, 'primary', {
    repair: true,
    now: () => new Date('2026-12-22T13:00:00.000Z'),
  });
  assert.equal(repaired.isConsistent, true);
  assert.equal(repaired.repaired, true);
  assert.equal(repaired.accountBalanceCents, 110_000);
  assert.equal((await getAccount(db, 'primary')).closedBalanceCents, 110_000);
  assert.equal(
    (await getAccount(db, 'primary')).updatedAt,
    '2026-12-22T13:00:00.000Z',
  );
  assert.equal((await listLedgerEntriesForAccount(db, 'primary')).length, 2);
  assert.equal(
    (await reconcileAccountLedger(db, 'primary')).isConsistent,
    true,
  );
});
