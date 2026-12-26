import test from 'node:test';
import assert from 'node:assert/strict';

import { ValidationError } from '../src/calculations/errors.js';
import { calculateAccountRisk } from '../src/calculations/risk-engine.js';
import { getAccount } from '../src/db/accounts.js';
import { getDailyStat } from '../src/db/daily-stats.js';
import { openDatabase } from '../src/db/idb.js';
import { STORES } from '../src/db/schema.js';
import {
  DuplicateTradeError,
  getTrade,
  listTradesForAccount,
  registerTrade,
} from '../src/db/trades.js';
import { summarizeJournal } from '../src/journal/trade-stats.js';
import { createFakeIndexedDB } from './helpers/fake-indexeddb.js';
import { seedLegacyPrimaryAccount } from './helpers/legacy-fixture.js';

const INITIAL_NOW = new Date('2026-12-22T09:00:00.000Z');
const TRADE_NOW = new Date('2026-12-22T10:00:00.000Z');
const TRADE_DATE = '2026-12-22';

let keyCounter = 0;

function nextKey() {
  keyCounter += 1;
  return `test-registration-key-${keyCounter}`;
}

function tradeInput(overrides = {}, registrationKey = nextKey()) {
  return {
    symbol: 'EUR/USD',
    direction: 'buy',
    entryPrice: '1.0850',
    stopLoss: '1.0800',
    takeProfit: '1.0950',
    riskAmount: '5.00',
    realizedPnl: '12.50',
    result: 'win',
    tradeDate: TRADE_DATE,
    ...overrides,
    registrationKey,
  };
}

async function openTestDb(factory = createFakeIndexedDB()) {
  const db = await openDatabase({ factory });
  await seedLegacyPrimaryAccount(db, { now: () => INITIAL_NOW });
  return { db, factory };
}

test('trade registration: profit updates closed balance, trade, and daily stats', async () => {
  const { db } = await openTestDb();

  const result = await registerTrade(
    db,
    tradeInput({ floatingPnl: '9999.99' }),
    { now: () => TRADE_NOW },
  );

  assert.equal(result.trade.symbol, 'EUR/USD');
  assert.equal(result.trade.direction, 'buy');
  assert.equal(result.trade.result, 'win');
  assert.equal(result.trade.netPnlCents, 1250);
  assert.equal(result.trade.riskAmountCents, 500);
  assert.equal(result.trade.accountId, 'primary');
  assert.equal(result.trade.tradeDate, TRADE_DATE);
  assert.equal(result.trade.closedAt, `${TRADE_DATE}T00:00:00.000Z`);
  assert.equal(result.trade.createdAt, TRADE_NOW.toISOString());
  assert.equal('floatingPnl' in result.trade, false);

  const account = await getAccount(db);
  assert.equal(account.initialBalanceCents, 100_000);
  assert.equal(account.closedBalanceCents, 101_250);
  assert.equal(account.updatedAt, TRADE_NOW.toISOString());
  assert.equal(calculateAccountRisk(account).riskCents, 506);

  const trades = await listTradesForAccount(db);
  assert.equal(trades.length, 1);
  assert.deepEqual(trades[0], result.trade);
  assert.deepEqual(await getTrade(db, result.trade.id), result.trade);

  const daily = await getDailyStat(db, 'primary', TRADE_DATE);
  assert.equal(daily.realizedPnlCents, 1250);
  assert.equal(daily.tradeCount, 1);
});

test('trade registration: loss, breakeven, and win update dynamic risk and journal stats', async () => {
  const { db } = await openTestDb();

  const initialAccount = await getAccount(db);
  assert.equal(calculateAccountRisk(initialAccount).riskCents, 500);

  const loss = await registerTrade(
    db,
    tradeInput({
      realizedPnl: '-20.00',
      result: 'loss',
    }),
    { now: () => TRADE_NOW },
  );
  assert.equal(loss.trade.netPnlCents, -2000);

  const afterLoss = await getAccount(db);
  assert.equal(afterLoss.closedBalanceCents, 98_000);
  assert.equal(afterLoss.initialBalanceCents, 100_000);
  assert.equal(calculateAccountRisk(afterLoss).riskCents, 490);

  await registerTrade(
    db,
    tradeInput({
      realizedPnl: '0.00',
      result: 'breakeven',
    }),
    { now: () => new Date('2026-12-22T10:05:00.000Z') },
  );

  const afterBreakeven = await getAccount(db);
  assert.equal(afterBreakeven.closedBalanceCents, 98_000);
  assert.equal(calculateAccountRisk(afterBreakeven).riskCents, 490);

  await registerTrade(
    db,
    tradeInput({
      realizedPnl: '30.00',
      result: 'win',
    }),
    { now: () => new Date('2026-12-22T10:10:00.000Z') },
  );

  const finalAccount = await getAccount(db);
  assert.equal(finalAccount.closedBalanceCents, 101_000);
  assert.equal(calculateAccountRisk(finalAccount).riskCents, 505);

  const trades = await listTradesForAccount(db);
  assert.deepEqual(
    trades.map((trade) => trade.result),
    ['loss', 'breakeven', 'win'],
  );

  const summary = summarizeJournal(trades);
  assert.equal(summary.totalTrades, 3);
  assert.equal(summary.wins, 1);
  assert.equal(summary.losses, 1);
  assert.equal(summary.breakeven, 1);
  assert.equal(summary.netPnlCents, 1000);
  assert.equal(summary.winRatePercent, 33.3);
  assert.equal(summary.currentLossStreak, 0);

  const daily = await getDailyStat(db, 'primary', TRADE_DATE);
  assert.equal(daily.realizedPnlCents, 1000);
  assert.equal(daily.tradeCount, 3);
});

test('trade registration: duplicate registration key is rejected without double-counting', async () => {
  const { db } = await openTestDb();
  const key = nextKey();
  const input = tradeInput({ realizedPnl: '-20.00', result: 'loss' }, key);

  await registerTrade(db, input, { now: () => TRADE_NOW });

  await assert.rejects(
    () => registerTrade(db, input, { now: () => TRADE_NOW }),
    (error) => {
      assert.ok(error instanceof DuplicateTradeError);
      assert.equal(error.name, 'DuplicateTradeError');
      assert.equal(error.code, 'DUPLICATE_TRADE');
      return true;
    },
  );

  const account = await getAccount(db);
  assert.equal(account.closedBalanceCents, 98_000);
  assert.equal((await listTradesForAccount(db)).length, 1);

  const daily = await getDailyStat(db, 'primary', TRADE_DATE);
  assert.equal(daily.realizedPnlCents, -2000);
  assert.equal(daily.tradeCount, 1);
});

for (const failingStore of [STORES.ACCOUNTS, STORES.DAILY_STATS]) {
  test(`trade registration: failure writing ${failingStore} rolls back the entire transaction`, async () => {
    const { db, factory } = await openTestDb();
    const key = nextKey();
    const input = tradeInput({ realizedPnl: '-20.00', result: 'loss' }, key);

    factory.setFailWrite(({ store, operation }) =>
      store === failingStore && operation === 'put'
        ? new Error(`Simulated ${failingStore} write failure`)
        : null,
    );

    await assert.rejects(
      () => registerTrade(db, input, { now: () => TRADE_NOW }),
      /Simulated .* write failure/,
    );

    const accountAfterFailure = await getAccount(db);
    assert.equal(accountAfterFailure.closedBalanceCents, 100_000);
    assert.equal(accountAfterFailure.updatedAt, INITIAL_NOW.toISOString());
    assert.deepEqual(await listTradesForAccount(db), []);
    assert.equal(await getDailyStat(db, 'primary', TRADE_DATE), undefined);

    factory.setFailWrite(null);
    const result = await registerTrade(db, input, { now: () => TRADE_NOW });
    assert.equal(result.account.closedBalanceCents, 98_000);
    assert.equal((await listTradesForAccount(db)).length, 1);
  });
}

test('trade registration: rejects losses that would make closed balance negative', async () => {
  const { db } = await openTestDb();

  await assert.rejects(
    () =>
      registerTrade(
        db,
        tradeInput({ realizedPnl: '-1000.01', result: 'loss' }),
        { now: () => TRADE_NOW },
      ),
    (error) => {
      assert.ok(error instanceof ValidationError);
      assert.equal(error.field, 'realizedPnl');
      return true;
    },
  );

  const account = await getAccount(db);
  assert.equal(account.closedBalanceCents, 100_000);
  assert.deepEqual(await listTradesForAccount(db), []);
  assert.equal(await getDailyStat(db, 'primary', TRADE_DATE), undefined);

  const zeroBalance = await registerTrade(
    db,
    tradeInput({ realizedPnl: '-1000.00', result: 'loss' }),
    { now: () => TRADE_NOW },
  );
  assert.equal(zeroBalance.account.closedBalanceCents, 0);
  assert.equal(calculateAccountRisk(zeroBalance.account).riskCents, 0);
});

test('trade registration: journal and dynamic risk remain consistent after reload', async () => {
  const factory = createFakeIndexedDB();
  const { db } = await openTestDb(factory);

  await registerTrade(
    db,
    tradeInput({ realizedPnl: '-20.00', result: 'loss' }),
    { now: () => TRADE_NOW },
  );
  await registerTrade(
    db,
    tradeInput({ realizedPnl: '5.00', result: 'win' }),
    { now: () => new Date('2026-12-22T10:05:00.000Z') },
  );

  db.close();

  const reopened = await openDatabase({ factory });
  const account = await getAccount(reopened, 'primary');
  assert.equal(account.closedBalanceCents, 98_500);
  assert.equal(account.initialBalanceCents, 100_000);
  assert.equal(calculateAccountRisk(account).riskCents, 493);

  const trades = await listTradesForAccount(reopened, account.id);
  assert.equal(trades.length, 2);
  assert.equal(trades[0].result, 'loss');
  assert.equal(trades[1].result, 'win');

  const summary = summarizeJournal(trades);
  assert.equal(summary.totalTrades, 2);
  assert.equal(summary.wins, 1);
  assert.equal(summary.losses, 1);
  assert.equal(summary.netPnlCents, -1500);
  assert.equal(summary.winRatePercent, 50);
  assert.equal(summary.currentLossStreak, 0);

  const daily = await getDailyStat(reopened, account.id, TRADE_DATE);
  assert.equal(daily.realizedPnlCents, -1500);
  assert.equal(daily.tradeCount, 2);
});
