import test from 'node:test';
import assert from 'node:assert/strict';

import { ValidationError } from '../src/calculations/errors.js';
import { calculateAccountRisk } from '../src/calculations/risk-engine.js';
import { createAccount, getAccount } from '../src/db/accounts.js';
import { getDailyStat } from '../src/db/daily-stats.js';
import {
  calculateLedgerBalanceCents,
  listLedgerEntriesForAccount,
  reconcileAccountLedger,
  recordBalanceEvent,
} from '../src/db/ledger.js';
import { STORES } from '../src/db/schema.js';
import {
  TradeNotFoundError,
  deleteTrade,
  editTrade,
  getTrade,
  listTradesForAccount,
  registerTrade,
} from '../src/db/trades.js';
import { summarizeJournal } from '../src/journal/trade-stats.js';
import {
  TRADE_NOW,
  createAccountInput,
  openTestDb,
  tradeInput,
} from './helpers/milestone21.js';

const SECOND_TRADE_AT = new Date('2026-12-22T10:30:00.000Z');
const THIRD_TRADE_AT = new Date('2026-12-22T10:45:00.000Z');
const EDIT_AT = new Date('2026-12-22T13:00:00.000Z');
const REPEAT_EDIT_AT = new Date('2026-12-22T13:05:00.000Z');
const DELETE_AT = new Date('2026-12-22T14:00:00.000Z');

test('trade editing: updates balance, ledger, daily stats, journal stats, and risk atomically while preserving identity', async () => {
  const { db } = await openTestDb();

  const first = await registerTrade(
    db,
    tradeInput({ realizedPnl: '12.50', result: 'win' }),
    { now: () => TRADE_NOW },
  );
  const second = await registerTrade(
    db,
    tradeInput({
      tradeDate: '2026-12-23',
      realizedPnl: '-20.00',
      result: 'loss',
    }),
    { now: () => SECOND_TRADE_AT },
  );

  const beforeAccount = await getAccount(db, 'primary');
  assert.equal(beforeAccount.closedBalanceCents, 99_250);
  const beforeLedger = await listLedgerEntriesForAccount(db, 'primary');
  assert.equal(beforeLedger.length, 3);

  const edited = await editTrade(
    db,
    first.trade.id,
    tradeInput(
      {
        symbol: 'GBP/USD',
        entryPrice: '1.2500',
        stopLoss: '1.2400',
        takeProfit: '1.2700',
        realizedPnl: '25.00',
        result: 'win',
      },
      'ignored-edit-key',
    ),
    { now: () => EDIT_AT, accountId: 'primary' },
  );

  assert.equal(edited.trade.id, first.trade.id);
  assert.equal(edited.trade.accountId, 'primary');
  assert.equal(edited.trade.registrationKey, first.trade.registrationKey);
  assert.equal(edited.trade.createdAt, first.trade.createdAt);
  assert.equal(edited.trade.updatedAt, EDIT_AT.toISOString());
  assert.equal(edited.trade.symbol, 'GBP/USD');
  assert.equal(edited.trade.netPnlCents, 2_500);
  assert.equal(edited.trade.tradeDate, '2026-12-22');
  assert.equal(edited.trade.closedAt, first.trade.closedAt);
  assert.deepEqual(await getTrade(db, first.trade.id), edited.trade);

  const account = await getAccount(db, 'primary');
  assert.equal(account.closedBalanceCents, 100_500);
  assert.equal(account.initialBalanceCents, 100_000);
  assert.equal(account.peakBalanceCents, 101_250);
  assert.equal(account.updatedAt, EDIT_AT.toISOString());
  assert.equal(calculateAccountRisk(account).riskCents, 503);

  const dailyFirst = await getDailyStat(db, 'primary', '2026-12-22');
  assert.equal(dailyFirst.tradeCount, 1);
  assert.equal(dailyFirst.realizedPnlCents, 2_500);
  assert.equal(dailyFirst.updatedAt, EDIT_AT.toISOString());

  const dailySecond = await getDailyStat(db, 'primary', '2026-12-23');
  assert.equal(dailySecond.tradeCount, 1);
  assert.equal(dailySecond.realizedPnlCents, -2_000);

  const ledger = await listLedgerEntriesForAccount(db, 'primary');
  assert.equal(ledger.length, 4);
  assert.equal(ledger[3].type, 'trade_pnl');
  assert.equal(ledger[3].operation, 'edit');
  assert.equal(ledger[3].tradeId, first.trade.id);
  assert.equal(ledger[3].tradeDate, '2026-12-22');
  assert.equal(ledger[3].amountCents, 1_250);
  assert.equal(ledger[3].balanceAfterCents, 100_500);
  assert.equal(ledger[3].reason, 'Trade edit adjustment');
  assert.equal(calculateLedgerBalanceCents(ledger), 100_500);
  assert.equal((await reconcileAccountLedger(db, 'primary')).isConsistent, true);

  const trades = await listTradesForAccount(db, 'primary');
  assert.equal(trades.length, 2);
  assert.equal(trades[0].id, first.trade.id);
  assert.equal(trades[1].id, second.trade.id);
  const summary = summarizeJournal(trades);
  assert.equal(summary.totalTrades, 2);
  assert.equal(summary.wins, 1);
  assert.equal(summary.losses, 1);
  assert.equal(summary.breakeven, 0);
  assert.equal(summary.netPnlCents, 500);
  assert.equal(summary.winRatePercent, 50);
  assert.equal(summary.currentLossStreak, 1);

  // Repeating the exact same edit is idempotent: no double counting and no new ledger entry.
  const repeated = await editTrade(
    db,
    first.trade.id,
    tradeInput(
      {
        symbol: 'GBP/USD',
        entryPrice: '1.2500',
        stopLoss: '1.2400',
        takeProfit: '1.2700',
        realizedPnl: '25.00',
        result: 'win',
      },
      'another-ignored-key',
    ),
    { now: () => REPEAT_EDIT_AT, accountId: 'primary' },
  );
  assert.equal(repeated.ledgerEntry, undefined);
  assert.equal(repeated.trade.id, first.trade.id);
  assert.equal(repeated.trade.registrationKey, first.trade.registrationKey);
  assert.equal(repeated.trade.updatedAt, REPEAT_EDIT_AT.toISOString());
  assert.equal((await getAccount(db, 'primary')).closedBalanceCents, 100_500);
  assert.equal((await listLedgerEntriesForAccount(db, 'primary')).length, 4);
  assert.equal(
    (await getDailyStat(db, 'primary', '2026-12-22')).realizedPnlCents,
    2_500,
  );
  assert.equal(
    summarizeJournal(await listTradesForAccount(db, 'primary')).netPnlCents,
    500,
  );
  assert.equal(
    (await reconcileAccountLedger(db, 'primary')).isConsistent,
    true,
  );
});

test('trade editing and deletion: moving dates, reversing P/L, deleting daily stats, and refreshing journal stats', async () => {
  const { db } = await openTestDb();

  const tradeA = await registerTrade(
    db,
    tradeInput({ realizedPnl: '10.00', result: 'win' }),
    { now: () => TRADE_NOW },
  );
  const tradeB = await registerTrade(
    db,
    tradeInput({ realizedPnl: '-5.00', result: 'loss' }),
    { now: () => SECOND_TRADE_AT },
  );
  const tradeC = await registerTrade(
    db,
    tradeInput({
      tradeDate: '2026-12-23',
      realizedPnl: '20.00',
      result: 'win',
    }),
    { now: () => THIRD_TRADE_AT },
  );

  assert.equal((await getAccount(db, 'primary')).closedBalanceCents, 102_500);
  assert.deepEqual(
    {
      count: (await getDailyStat(db, 'primary', '2026-12-22')).tradeCount,
      pnl: (await getDailyStat(db, 'primary', '2026-12-22')).realizedPnlCents,
    },
    { count: 2, pnl: 500 },
  );

  // Move trade A to a new date and change its P/L.
  await editTrade(
    db,
    tradeA.trade.id,
    tradeInput({
      tradeDate: '2026-12-24',
      realizedPnl: '15.00',
      result: 'win',
    }),
    { now: () => EDIT_AT, accountId: 'primary' },
  );

  assert.equal((await getAccount(db, 'primary')).closedBalanceCents, 103_000);
  const oldDate = await getDailyStat(db, 'primary', '2026-12-22');
  assert.equal(oldDate.tradeCount, 1);
  assert.equal(oldDate.realizedPnlCents, -500);
  const movedDate = await getDailyStat(db, 'primary', '2026-12-24');
  assert.equal(movedDate.tradeCount, 1);
  assert.equal(movedDate.realizedPnlCents, 1_500);
  const unchangedDate = await getDailyStat(db, 'primary', '2026-12-23');
  assert.equal(unchangedDate.tradeCount, 1);
  assert.equal(unchangedDate.realizedPnlCents, 2_000);
  assert.equal(
    (await listLedgerEntriesForAccount(db, 'primary')).at(-1).amountCents,
    500,
  );

  // Delete the only remaining trade on 2026-12-22: its daily stat is removed.
  const deletedB = await deleteTrade(db, tradeB.trade.id, {
    now: () => DELETE_AT,
    accountId: 'primary',
  });
  assert.equal(deletedB.deletedTrade.id, tradeB.trade.id);
  assert.equal(deletedB.dailyStat, undefined);
  assert.equal(deletedB.ledgerEntry.operation, 'delete');
  assert.equal(deletedB.ledgerEntry.amountCents, 500);
  assert.equal(deletedB.ledgerEntry.tradeId, tradeB.trade.id);
  assert.equal(await getTrade(db, tradeB.trade.id), undefined);
  assert.equal(await getDailyStat(db, 'primary', '2026-12-22'), undefined);
  assert.equal((await getAccount(db, 'primary')).closedBalanceCents, 103_500);

  let trades = await listTradesForAccount(db, 'primary');
  assert.equal(trades.length, 2);
  let summary = summarizeJournal(trades);
  assert.equal(summary.totalTrades, 2);
  assert.equal(summary.wins, 2);
  assert.equal(summary.losses, 0);
  assert.equal(summary.netPnlCents, 3_500);
  assert.equal(summary.winRatePercent, 100);
  assert.equal(summary.currentLossStreak, 0);

  // Delete the moved trade and then the remaining trade: all stats return to empty.
  const deletedA = await deleteTrade(db, tradeA.trade.id, {
    now: () => new Date('2026-12-22T14:05:00.000Z'),
    accountId: 'primary',
  });
  assert.equal(deletedA.ledgerEntry.amountCents, -1_500);
  assert.equal(await getDailyStat(db, 'primary', '2026-12-24'), undefined);
  assert.equal((await getAccount(db, 'primary')).closedBalanceCents, 102_000);

  const deletedC = await deleteTrade(db, tradeC.trade.id, {
    now: () => new Date('2026-12-22T14:10:00.000Z'),
    accountId: 'primary',
  });
  assert.equal(deletedC.ledgerEntry.amountCents, -2_000);
  assert.equal(await getDailyStat(db, 'primary', '2026-12-23'), undefined);
  assert.equal((await getAccount(db, 'primary')).closedBalanceCents, 100_000);
  assert.equal((await listTradesForAccount(db, 'primary')).length, 0);

  trades = await listTradesForAccount(db, 'primary');
  summary = summarizeJournal(trades);
  assert.deepEqual(summary, {
    totalTrades: 0,
    wins: 0,
    losses: 0,
    breakeven: 0,
    winRatePercent: 0,
    netPnlCents: 0,
    currentStreak: { result: null, count: 0 },
    currentLossStreak: 0,
  });

  const ledger = await listLedgerEntriesForAccount(db, 'primary');
  assert.equal(ledger.length, 8);
  assert.equal(calculateLedgerBalanceCents(ledger), 100_000);
  assert.equal(ledger.at(-1).balanceAfterCents, 100_000);
  assert.equal(
    (await reconcileAccountLedger(db, 'primary')).isConsistent,
    true,
  );
});

test('trade deletion: breakeven trades change counts without changing balance or ledger', async () => {
  const { db } = await openTestDb();
  const trade = await registerTrade(
    db,
    tradeInput({ realizedPnl: '0.00', result: 'breakeven' }),
    { now: () => TRADE_NOW },
  );
  assert.equal((await getDailyStat(db, 'primary', '2026-12-22')).tradeCount, 1);
  assert.equal((await listLedgerEntriesForAccount(db, 'primary')).length, 2);

  const deleted = await deleteTrade(db, trade.trade.id, {
    now: () => DELETE_AT,
    accountId: 'primary',
  });
  assert.equal(deleted.ledgerEntry, undefined);
  assert.equal(deleted.dailyStat, undefined);
  assert.equal(await getDailyStat(db, 'primary', '2026-12-22'), undefined);
  assert.equal((await getAccount(db, 'primary')).closedBalanceCents, 100_000);
  assert.equal((await listLedgerEntriesForAccount(db, 'primary')).length, 2);
  assert.equal((await listTradesForAccount(db, 'primary')).length, 0);
  assert.equal(
    summarizeJournal(await listTradesForAccount(db, 'primary')).totalTrades,
    0,
  );
  assert.equal(
    (await reconcileAccountLedger(db, 'primary')).isConsistent,
    true,
  );
});

test('trade edit/delete isolation: another account cannot view, edit, or delete a trade', async () => {
  const { db } = await openTestDb();
  const primaryTrade = await registerTrade(
    db,
    tradeInput({ realizedPnl: '12.50', result: 'win' }),
    { now: () => TRADE_NOW, accountId: 'primary' },
  );

  const second = await createAccount(db, createAccountInput(), {
    now: () => new Date('2026-12-22T11:00:00.000Z'),
  });
  const secondTrade = await registerTrade(
    db,
    tradeInput({ realizedPnl: '-20.00', result: 'loss' }),
    { now: () => new Date('2026-12-22T11:05:00.000Z'), accountId: second.id },
  );

  const secondBefore = await getAccount(db, second.id);
  const primaryBefore = await getAccount(db, 'primary');
  const secondLedgerBefore = await listLedgerEntriesForAccount(db, second.id);
  const primaryLedgerBefore = await listLedgerEntriesForAccount(db, 'primary');

  await assert.rejects(
    () =>
      editTrade(
        db,
        secondTrade.trade.id,
        tradeInput({ realizedPnl: '99.00', result: 'win' }),
        { now: () => EDIT_AT, accountId: 'primary' },
      ),
    (error) => error instanceof TradeNotFoundError,
  );
  await assert.rejects(
    () =>
      deleteTrade(db, secondTrade.trade.id, {
        now: () => DELETE_AT,
        accountId: 'primary',
      }),
    (error) => error instanceof TradeNotFoundError,
  );
  await assert.rejects(
    () =>
      editTrade(
        db,
        primaryTrade.trade.id,
        tradeInput({ realizedPnl: '99.00', result: 'win' }),
        { now: () => EDIT_AT, accountId: second.id },
      ),
    (error) => error instanceof TradeNotFoundError,
  );
  await assert.rejects(
    () =>
      deleteTrade(db, primaryTrade.trade.id, {
        now: () => DELETE_AT,
        accountId: second.id,
      }),
    (error) => error instanceof TradeNotFoundError,
  );
  await assert.rejects(
    () => editTrade(db, 'missing-trade', tradeInput(), { accountId: 'primary' }),
    (error) => error instanceof TradeNotFoundError,
  );

  assert.deepEqual(await getAccount(db, second.id), secondBefore);
  assert.deepEqual(await getAccount(db, 'primary'), primaryBefore);
  assert.deepEqual(await getTrade(db, secondTrade.trade.id), secondTrade.trade);
  assert.deepEqual(await getTrade(db, primaryTrade.trade.id), primaryTrade.trade);
  assert.deepEqual(
    await listLedgerEntriesForAccount(db, second.id),
    secondLedgerBefore,
  );
  assert.deepEqual(
    await listLedgerEntriesForAccount(db, 'primary'),
    primaryLedgerBefore,
  );
  assert.equal(
    (await getDailyStat(db, second.id, '2026-12-22')).realizedPnlCents,
    -2_000,
  );
  assert.equal(
    (await getDailyStat(db, 'primary', '2026-12-22')).realizedPnlCents,
    1_250,
  );
});

test('trade edit/delete validation: rejects invalid edits and deletions that would make the balance negative', async () => {
  const { db } = await openTestDb();
  const trade = await registerTrade(
    db,
    tradeInput({ realizedPnl: '12.50', result: 'win' }),
    { now: () => TRADE_NOW },
  );
  const beforeAccount = await getAccount(db, 'primary');
  const beforeLedger = await listLedgerEntriesForAccount(db, 'primary');
  const beforeDaily = await getDailyStat(db, 'primary', '2026-12-22');

  await assert.rejects(
    () =>
      editTrade(
        db,
        trade.trade.id,
        tradeInput({ realizedPnl: '-10.00', result: 'win' }),
        { now: () => EDIT_AT, accountId: 'primary' },
      ),
    (error) => error instanceof ValidationError && error.field === 'result',
  );
  await assert.rejects(
    () =>
      editTrade(
        db,
        trade.trade.id,
        tradeInput({ realizedPnl: '-2000.00', result: 'loss' }),
        { now: () => EDIT_AT, accountId: 'primary' },
      ),
    (error) =>
      error instanceof ValidationError && error.field === 'realizedPnl',
  );
  assert.deepEqual(await getAccount(db, 'primary'), beforeAccount);
  assert.deepEqual(await getTrade(db, trade.trade.id), trade.trade);
  assert.deepEqual(
    await listLedgerEntriesForAccount(db, 'primary'),
    beforeLedger,
  );
  assert.deepEqual(
    await getDailyStat(db, 'primary', '2026-12-22'),
    beforeDaily,
  );

  // Withdraw most of the balance; deleting the winning trade would then make
  // the closed balance negative, so it must be rejected atomically.
  await recordBalanceEvent(
    db,
    'primary',
    { type: 'withdrawal', amount: '1000.01' },
    { now: () => new Date('2026-12-22T12:00:00.000Z') },
  );
  const lowBalanceAccount = await getAccount(db, 'primary');
  assert.equal(lowBalanceAccount.closedBalanceCents, 1_249);
  const ledgerBeforeDelete = await listLedgerEntriesForAccount(db, 'primary');

  await assert.rejects(
    () =>
      deleteTrade(db, trade.trade.id, {
        now: () => DELETE_AT,
        accountId: 'primary',
      }),
    (error) => error instanceof ValidationError && error.field === 'trade',
  );

  assert.deepEqual(await getAccount(db, 'primary'), lowBalanceAccount);
  assert.deepEqual(await getTrade(db, trade.trade.id), trade.trade);
  assert.deepEqual(
    await listLedgerEntriesForAccount(db, 'primary'),
    ledgerBeforeDelete,
  );
  assert.deepEqual(
    await getDailyStat(db, 'primary', '2026-12-22'),
    beforeDaily,
  );
});

test('trade edit/delete rollback: injected write failures restore trades, balance, stats, and ledger', async () => {
  const { db, factory } = await openTestDb();
  const trade = await registerTrade(
    db,
    tradeInput({ realizedPnl: '12.50', result: 'win' }),
    { now: () => TRADE_NOW },
  );

  const snapshot = async () => ({
    trade: await getTrade(db, trade.trade.id),
    account: await getAccount(db, 'primary'),
    ledger: await listLedgerEntriesForAccount(db, 'primary'),
    daily: await getDailyStat(db, 'primary', '2026-12-22'),
    trades: await listTradesForAccount(db, 'primary'),
  });
  const baseline = await snapshot();

  const editInput = tradeInput({ realizedPnl: '30.00', result: 'win' });
  const editFailures = [
    { store: STORES.TRADES, operation: 'put' },
    { store: STORES.DAILY_STATS, operation: 'put' },
    { store: STORES.LEDGER_ENTRIES, operation: 'add' },
    { store: STORES.ACCOUNTS, operation: 'put' },
  ];

  for (const failure of editFailures) {
    factory.setFailWrite(({ store, operation }) =>
      store === failure.store && operation === failure.operation
        ? new Error(`Simulated ${store} ${operation} failure`)
        : null,
    );
    await assert.rejects(
      () =>
        editTrade(db, trade.trade.id, editInput, {
          now: () => EDIT_AT,
          accountId: 'primary',
        }),
      new RegExp(`Simulated ${failure.store} ${failure.operation} failure`),
    );
    assert.deepEqual(await snapshot(), baseline);
  }

  const deleteFailures = [
    { store: STORES.TRADES, operation: 'delete' },
    { store: STORES.DAILY_STATS, operation: 'delete' },
    { store: STORES.LEDGER_ENTRIES, operation: 'add' },
    { store: STORES.ACCOUNTS, operation: 'put' },
  ];

  for (const failure of deleteFailures) {
    factory.setFailWrite(({ store, operation }) =>
      store === failure.store && operation === failure.operation
        ? new Error(`Simulated ${store} ${operation} failure`)
        : null,
    );
    await assert.rejects(
      () =>
        deleteTrade(db, trade.trade.id, {
          now: () => DELETE_AT,
          accountId: 'primary',
        }),
      new RegExp(`Simulated ${failure.store} ${failure.operation} failure`),
    );
    assert.deepEqual(await snapshot(), baseline);
  }

  factory.setFailWrite(null);

  await editTrade(db, trade.trade.id, editInput, {
    now: () => EDIT_AT,
    accountId: 'primary',
  });
  assert.equal((await getAccount(db, 'primary')).closedBalanceCents, 103_000);
  assert.equal(
    (await reconcileAccountLedger(db, 'primary')).isConsistent,
    true,
  );

  await deleteTrade(db, trade.trade.id, {
    now: () => DELETE_AT,
    accountId: 'primary',
  });
  assert.equal((await getAccount(db, 'primary')).closedBalanceCents, 100_000);
  assert.equal((await listTradesForAccount(db, 'primary')).length, 0);
  assert.equal(await getDailyStat(db, 'primary', '2026-12-22'), undefined);
  assert.equal(
    (await reconcileAccountLedger(db, 'primary')).isConsistent,
    true,
  );
});
