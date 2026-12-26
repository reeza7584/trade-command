import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  DAILY_LOSS_LIMIT,
  DAILY_TRADE_LOCK_CODE,
  DAILY_TRADE_LOCK_MESSAGE,
  DailyTradeLockError,
  countDailyLosses,
  getDailyLossState,
  isLosingTrade,
  isRegistrationBlockedByDailyLock,
} from '../src/domain/daily-loss.js';
import {
  createAccount,
  getAccount,
  setActiveAccount,
} from '../src/db/accounts.js';
import {
  createBackupFromDatabase,
  restoreBackupToDatabase,
} from '../src/db/backup.js';
import { getDailyStat } from '../src/db/daily-stats.js';
import { openDatabase } from '../src/db/idb.js';
import {
  listLedgerEntriesForAccount,
  reconcileAccountLedger,
} from '../src/db/ledger.js';
import { STORES } from '../src/db/schema.js';
import {
  DuplicateTradeError,
  deleteTrade,
  editTrade,
  listTradesForAccount,
  registerTrade,
} from '../src/db/trades.js';
import { loadDashboardData } from '../src/app/app.js';
import { setLanguage, t, translateRuntimeMessage } from '../src/i18n/index.js';
import { updateDailyLossBanner } from '../src/ui/daily-loss-view.js';
import {
  createAccountInput,
  openTestDb,
  tradeInput,
} from './helpers/milestone21.js';

function localDay(dayNumber, hour = 10, minute = 0) {
  return new Date(2026, 11, dayNumber, hour, minute, 0, 0);
}

function localDateKey(dayNumber) {
  return `2026-12-${String(dayNumber).padStart(2, '0')}`;
}

function lossInput(tradeDate = localDateKey(22)) {
  return tradeInput({ realizedPnl: '-5.00', result: 'loss', tradeDate });
}

function winInput(tradeDate = localDateKey(22)) {
  return tradeInput({ realizedPnl: '10.00', result: 'win', tradeDate });
}

function breakevenInput(tradeDate = localDateKey(22)) {
  return tradeInput({ realizedPnl: '0.00', result: 'breakeven', tradeDate });
}

async function registerLoss(
  db,
  { day = 22, hour = 10, minute = 0, tradeDate = localDateKey(day), accountId = 'primary' } = {},
) {
  return registerTrade(db, lossInput(tradeDate), {
    now: () => localDay(day, hour, minute),
    accountId,
  });
}

async function registerWin(
  db,
  { day = 22, hour = 10, minute = 0, tradeDate = localDateKey(day), accountId = 'primary' } = {},
) {
  return registerTrade(db, winInput(tradeDate), {
    now: () => localDay(day, hour, minute),
    accountId,
  });
}

async function dailyStateFor(db, accountId, dayNumber) {
  const trades = await listTradesForAccount(db, accountId);
  return getDailyLossState(trades, localDateKey(dayNumber));
}

function bannerRefs() {
  const make = () => ({
    textContent: '',
    hidden: false,
    dataset: {},
    attrs: {},
    setAttribute(name, value) {
      this.attrs[name] = String(value);
    },
  });
  return {
    root: make(),
    icon: make(),
    kicker: make(),
    count: make(),
    title: make(),
    message: make(),
    note: make(),
  };
}

test('daily-loss domain rules: only negative stored P/L on the same date counts', () => {
  assert.equal(DAILY_LOSS_LIMIT, 2);
  assert.equal(isLosingTrade({ netPnlCents: -1 }), true);
  assert.equal(isLosingTrade({ netPnlCents: 0 }), false);
  assert.equal(isLosingTrade({ netPnlCents: 100 }), false);
  assert.equal(isLosingTrade(null), false);
  assert.equal(isLosingTrade({ netPnlCents: '25' }), false);

  const dateKey = '2026-12-22';
  const trades = [
    { tradeDate: dateKey, netPnlCents: -500, result: 'loss' },
    { tradeDate: dateKey, netPnlCents: 1_200, result: 'win' },
    { tradeDate: dateKey, netPnlCents: 0, result: 'breakeven' },
    { tradeDate: '2026-12-21', netPnlCents: -300, result: 'loss' },
    // The count follows negative realized P/L, not a mislabeled result field.
    { tradeDate: dateKey, netPnlCents: -1, result: 'win' },
    { tradeDate: dateKey, netPnlCents: 100, result: 'loss' },
    // Legacy records without tradeDate fall back to their closedAt date.
    { closedAt: `${dateKey}T00:00:00.000Z`, netPnlCents: -50 },
    null,
  ];

  assert.equal(countDailyLosses(trades, dateKey), 3);
  assert.equal(countDailyLosses(trades, '2026-12-21'), 1);
  assert.equal(countDailyLosses(trades, '2026-12-20'), 0);
  assert.equal(countDailyLosses(null, dateKey), 0);
  assert.equal(countDailyLosses(trades, ''), 0);

  const zero = getDailyLossState([], dateKey);
  assert.deepEqual(zero, {
    dateKey,
    lossCount: 0,
    limit: 2,
    locked: false,
    remaining: 2,
  });

  const one = getDailyLossState(
    [{ tradeDate: dateKey, netPnlCents: -500, result: 'loss' }],
    dateKey,
  );
  assert.equal(one.lossCount, 1);
  assert.equal(one.locked, false);
  assert.equal(one.remaining, 1);

  // Non-consecutive losses separated by win and breakeven still lock the day.
  const twoNonConsecutive = getDailyLossState(
    [
      { tradeDate: dateKey, netPnlCents: -500, result: 'loss' },
      { tradeDate: dateKey, netPnlCents: 1_000, result: 'win' },
      { tradeDate: dateKey, netPnlCents: 0, result: 'breakeven' },
      { tradeDate: dateKey, netPnlCents: -200, result: 'loss' },
      { tradeDate: dateKey, netPnlCents: 900, result: 'win' },
    ],
    dateKey,
  );
  assert.equal(twoNonConsecutive.lossCount, 2);
  assert.equal(twoNonConsecutive.locked, true);
  assert.equal(twoNonConsecutive.remaining, 0);

  const breakevenOnly = getDailyLossState(
    [
      { tradeDate: dateKey, netPnlCents: 0, result: 'breakeven' },
      { tradeDate: dateKey, netPnlCents: 0, result: 'breakeven' },
    ],
    dateKey,
  );
  assert.equal(breakevenOnly.lossCount, 0);
  assert.equal(breakevenOnly.locked, false);
});

test('daily-loss domain rules: lock error and historical-date exception helper', () => {
  const dateKey = '2026-12-22';
  const error = new DailyTradeLockError({ dateKey, lossCount: 2 });
  assert.ok(error instanceof Error);
  assert.equal(error.name, 'DailyTradeLockError');
  assert.equal(error.code, DAILY_TRADE_LOCK_CODE);
  assert.equal(error.code, 'DAILY_TRADE_LOCK');
  assert.equal(error.message, DAILY_TRADE_LOCK_MESSAGE);
  assert.equal(error.dateKey, dateKey);
  assert.equal(error.lossCount, 2);
  assert.equal(error.limit, 2);

  const locked = getDailyLossState(
    [
      { tradeDate: dateKey, netPnlCents: -100 },
      { tradeDate: dateKey, netPnlCents: -200 },
    ],
    dateKey,
  );
  const unlocked = getDailyLossState([], dateKey);

  assert.equal(isRegistrationBlockedByDailyLock(unlocked, dateKey, dateKey), false);
  assert.equal(isRegistrationBlockedByDailyLock(locked, dateKey, dateKey), true);
  assert.equal(isRegistrationBlockedByDailyLock(locked, '2026-12-23', dateKey), true);
  assert.equal(isRegistrationBlockedByDailyLock(locked, '2026-12-21', dateKey), false);
  assert.equal(isRegistrationBlockedByDailyLock(locked, '', dateKey), true);
  assert.equal(isRegistrationBlockedByDailyLock(locked, null, dateKey), true);
  assert.equal(isRegistrationBlockedByDailyLock(locked, '2026-12-21', ''), true);
});

test('daily-loss UI text: exact English and Persian warning strings and banner states', () => {
  const dateKey = localDateKey(22);
  const refs = bannerRefs();

  try {
    setLanguage('en', { persist: false });

    updateDailyLossBanner(refs, getDailyLossState([], dateKey));
    assert.equal(refs.root.dataset.state, 'clear');
    assert.equal(refs.title.textContent, 'Daily losses: 0 / 2 — Trading allowed.');
    assert.equal(refs.count.textContent, '0 / 2');
    assert.equal(refs.note.hidden, true);

    updateDailyLossBanner(
      refs,
      getDailyLossState([{ tradeDate: dateKey, netPnlCents: -500 }], dateKey),
    );
    assert.equal(refs.root.dataset.state, 'warning');
    assert.equal(refs.title.textContent, 'Daily losses: 1 / 2 — Trading allowed.');
    assert.equal(refs.count.textContent, '1 / 2');
    assert.equal(refs.note.hidden, true);

    updateDailyLossBanner(
      refs,
      getDailyLossState(
        [
          { tradeDate: dateKey, netPnlCents: -500 },
          { tradeDate: dateKey, netPnlCents: -200 },
        ],
        dateKey,
      ),
    );
    assert.equal(refs.root.dataset.state, 'locked');
    assert.equal(refs.title.textContent, 'DAILY TRADING LOCK ACTIVE');
    assert.equal(
      refs.message.textContent,
      'You have reached two losing trades today. New trade registration is disabled until the next calendar day.',
    );
    assert.equal(refs.count.textContent, '2 / 2');
    assert.equal(refs.note.hidden, false);

    updateDailyLossBanner(refs, getDailyLossState([
      { tradeDate: dateKey, netPnlCents: -100 },
      { tradeDate: dateKey, netPnlCents: -100 },
    ], dateKey), { editing: true });
    assert.equal(
      refs.note.textContent,
      'Editing an existing trade remains allowed while the lock is active.',
    );

    updateDailyLossBanner(refs, getDailyLossState([
      { tradeDate: dateKey, netPnlCents: -100 },
      { tradeDate: dateKey, netPnlCents: -100 },
    ], dateKey), { historical: true });
    assert.equal(
      refs.note.textContent,
      'A date before today is selected. Recording earlier completed trades remains allowed.',
    );

    assert.equal(
      t('dailyLoss.counterAllowed', { losses: 1, limit: 2 }),
      'Daily losses: 1 / 2 — Trading allowed.',
    );
    assert.equal(t('dailyLoss.lockTitle'), 'DAILY TRADING LOCK ACTIVE');
    assert.equal(
      t('dailyLoss.lockBody'),
      'You have reached two losing trades today. New trade registration is disabled until the next calendar day.',
    );

    setLanguage('fa', { persist: false });
    assert.equal(t('dailyLoss.lockTitle'), 'محدودیت روزانه معاملات فعال شد');
    assert.equal(
      t('dailyLoss.lockBody'),
      'امروز دو معامله زیان‌ده ثبت کرده‌اید. ثبت معامله جدید تا شروع روز بعد غیرفعال است.',
    );
    assert.match(
      translateRuntimeMessage(DAILY_TRADE_LOCK_MESSAGE),
      /^محدودیت روزانه معاملات فعال شد:/,
    );
    assert.match(
      translateRuntimeMessage(DAILY_TRADE_LOCK_MESSAGE),
      /ثبت معامله جدید تا شروع روز بعد غیرفعال است\.$/,
    );

    updateDailyLossBanner(refs, getDailyLossState([
      { tradeDate: dateKey, netPnlCents: -100 },
      { tradeDate: dateKey, netPnlCents: -100 },
    ], dateKey));
    assert.equal(refs.title.textContent, 'محدودیت روزانه معاملات فعال شد');
    assert.equal(
      refs.message.textContent,
      'امروز دو معامله زیان‌ده ثبت کرده‌اید. ثبت معامله جدید تا شروع روز بعد غیرفعال است.',
    );
  } finally {
    setLanguage('en', { persist: false });
  }
});

test('daily-loss registration guard: zero, one, two losses, wins, breakevens, and atomic rejection', async () => {
  const { db } = await openTestDb();

  // Zero losses: unlimited registrations are allowed.
  await registerWin(db, { hour: 9 });
  await registerTrade(db, breakevenInput(), { now: () => localDay(22, 9, 10) });
  let state = await dailyStateFor(db, 'primary', 22);
  assert.equal(state.lossCount, 0);
  assert.equal(state.locked, false);
  assert.equal(state.remaining, 2);

  // One loss: still allowed, and following wins do not reset or reduce it.
  await registerLoss(db, { hour: 10 });
  state = await dailyStateFor(db, 'primary', 22);
  assert.equal(state.lossCount, 1);
  assert.equal(state.locked, false);
  assert.equal(state.remaining, 1);

  await registerWin(db, { hour: 11 });
  await registerTrade(db, breakevenInput(), { now: () => localDay(22, 11, 10) });
  state = await dailyStateFor(db, 'primary', 22);
  assert.equal(state.lossCount, 1);
  assert.equal(state.locked, false);

  // Second loss locks the account for the rest of this local day.
  await registerLoss(db, { hour: 12 });
  state = await dailyStateFor(db, 'primary', 22);
  assert.equal(state.lossCount, 2);
  assert.equal(state.locked, true);
  assert.equal(state.remaining, 0);

  const beforeAccount = await getAccount(db, 'primary');
  const beforeTrades = await listTradesForAccount(db, 'primary');
  const beforeLedger = await listLedgerEntriesForAccount(db, 'primary');
  const beforeDaily = await getDailyStat(db, 'primary', localDateKey(22));

  await assert.rejects(
    () => registerTrade(db, winInput(), { now: () => localDay(22, 13) }),
    (error) => {
      assert.ok(error instanceof DailyTradeLockError);
      assert.equal(error.name, 'DailyTradeLockError');
      assert.equal(error.code, 'DAILY_TRADE_LOCK');
      assert.equal(error.dateKey, localDateKey(22));
      assert.equal(error.lossCount, 2);
      assert.equal(error.limit, 2);
      assert.equal(error.message, DAILY_TRADE_LOCK_MESSAGE);
      return true;
    },
  );

  // Rejected registration leaves every persisted record untouched.
  assert.deepEqual(await getAccount(db, 'primary'), beforeAccount);
  assert.deepEqual(await listTradesForAccount(db, 'primary'), beforeTrades);
  assert.deepEqual(
    await listLedgerEntriesForAccount(db, 'primary'),
    beforeLedger,
  );
  assert.deepEqual(
    await getDailyStat(db, 'primary', localDateKey(22)),
    beforeDaily,
  );
  assert.equal(
    (await reconcileAccountLedger(db, 'primary')).isConsistent,
    true,
  );

  // Duplicate submissions keep returning the duplicate error while locked.
  const existing = beforeTrades[0];
  const duplicateInput = {
    ...tradeInput({
      symbol: existing.symbol,
      direction: existing.direction,
      entryPrice: existing.entryPrice,
      stopLoss: existing.stopLoss,
      takeProfit: existing.takeProfit,
      riskAmount: '5.00',
      realizedPnl: '10.00',
      result: 'win',
      tradeDate: existing.tradeDate,
    }),
    registrationKey: existing.registrationKey,
  };
  await assert.rejects(
    () => registerTrade(db, duplicateInput, { now: () => localDay(22, 14) }),
    (error) => error instanceof DuplicateTradeError,
  );
});

test('daily-loss registration guard: non-consecutive losses lock while independent accounts stay separate', async () => {
  const { db } = await openTestDb();

  const second = await createAccount(
    db,
    createAccountInput({ name: 'Second Account', currency: 'EUR' }),
    { now: () => localDay(22, 8) },
  );

  // Primary: loss, win, breakeven, loss => locked.
  await registerLoss(db, { hour: 9 });
  await registerWin(db, { hour: 10 });
  await registerTrade(db, breakevenInput(), { now: () => localDay(22, 10, 30) });
  await registerLoss(db, { hour: 11 });
  assert.equal((await dailyStateFor(db, 'primary', 22)).locked, true);
  await assert.rejects(
    () => registerWin(db, { hour: 12 }),
    (error) => error.code === 'DAILY_TRADE_LOCK',
  );

  // Second account on the same day is unaffected: one loss and a win are allowed.
  await registerLoss(db, { hour: 9, accountId: second.id });
  await registerWin(db, { hour: 10, accountId: second.id });
  const secondState = await dailyStateFor(db, second.id, 22);
  assert.equal(secondState.lossCount, 1);
  assert.equal(secondState.locked, false);

  // The active-account model derives the guard independently per account.
  await setActiveAccount(db, 'primary', { now: () => localDay(22, 13) });
  let model = await loadDashboardData(db, localDay(22, 13));
  assert.equal(model.account.id, 'primary');
  assert.equal(model.dailyLoss.lossCount, 2);
  assert.equal(model.dailyLoss.locked, true);

  await setActiveAccount(db, second.id, { now: () => localDay(22, 13, 5) });
  model = await loadDashboardData(db, localDay(22, 13, 5));
  assert.equal(model.account.id, second.id);
  assert.equal(model.dailyLoss.lossCount, 1);
  assert.equal(model.dailyLoss.locked, false);

  // A second loss on the second account locks only that account.
  await registerLoss(db, { hour: 11, accountId: second.id });
  assert.equal((await dailyStateFor(db, second.id, 22)).locked, true);
  await assert.rejects(
    () => registerWin(db, { hour: 12, accountId: second.id }),
    (error) => error.code === 'DAILY_TRADE_LOCK',
  );
  assert.equal((await dailyStateFor(db, 'primary', 22)).lossCount, 2);
});

test('daily-loss persistence: lock survives reload and backup restore, and unlocks next local day', async () => {
  const { db, factory } = await openTestDb();
  await registerLoss(db, { hour: 9 });
  await registerLoss(db, { hour: 10 });
  assert.equal((await dailyStateFor(db, 'primary', 22)).locked, true);

  db.close();
  const reopened = await openDatabase({ factory });
  assert.equal((await dailyStateFor(reopened, 'primary', 22)).locked, true);
  await assert.rejects(
    () => registerTrade(reopened, winInput(), { now: () => localDay(22, 15) }),
    (error) => error instanceof DailyTradeLockError,
  );

  // Full backup restore keeps the derived lock without any separate counter.
  const backup = await createBackupFromDatabase(reopened, {
    now: () => localDay(22, 16),
    language: 'en',
  });
  const target = await openTestDb();
  await restoreBackupToDatabase(target.db, backup.document, {
    now: () => localDay(22, 17),
  });
  assert.equal((await dailyStateFor(target.db, 'primary', 22)).locked, true);
  await assert.rejects(
    () => registerTrade(target.db, winInput(), { now: () => localDay(22, 18) }),
    (error) => error instanceof DailyTradeLockError,
  );

  // The next local calendar day starts from zero and accepts new registrations.
  await registerLoss(target.db, { day: 23, hour: 8 });
  const nextDayState = await dailyStateFor(target.db, 'primary', 23);
  assert.equal(nextDayState.lossCount, 1);
  assert.equal(nextDayState.locked, false);

  const modelOnNextDay = await loadDashboardData(
    target.db,
    localDay(23, 9),
    { accountId: 'primary' },
  );
  assert.equal(modelOnNextDay.todayKey, localDateKey(23));
  assert.equal(modelOnNextDay.dailyLoss.lossCount, 1);
  assert.equal(modelOnNextDay.dailyLoss.locked, false);

  // Yesterday's state remains derived as full for that historical day.
  assert.equal((await dailyStateFor(target.db, 'primary', 22)).lossCount, 2);
  assert.equal((await dailyStateFor(target.db, 'primary', 22)).locked, true);

  // On the new, unlocked day a backdated entry into yesterday is allowed.
  await registerWin(target.db, { day: 23, hour: 10, tradeDate: localDateKey(22) });
  assert.equal((await dailyStateFor(target.db, 'primary', 23)).lossCount, 1);
});

test('daily-loss historical entries: backdated trades remain recordable while locked; same-day/future are blocked', async () => {
  const { db } = await openTestDb();
  await registerLoss(db, { day: 23, hour: 9 });
  await registerLoss(db, { day: 23, hour: 10 });
  assert.equal((await dailyStateFor(db, 'primary', 23)).locked, true);

  // A trade dated before the locked local day is a historical record.
  const historical = await registerTrade(
    db,
    tradeInput({
      realizedPnl: '-7.00',
      result: 'loss',
      tradeDate: localDateKey(22),
    }),
    { now: () => localDay(23, 11) },
  );
  assert.equal(historical.trade.tradeDate, localDateKey(22));
  assert.equal(historical.account.closedBalanceCents, 98_300);
  const state22 = await dailyStateFor(db, 'primary', 22);
  assert.equal(state22.lossCount, 1);
  assert.equal(state22.locked, false);
  const state23 = await dailyStateFor(db, 'primary', 23);
  assert.equal(state23.lossCount, 2);
  assert.equal(state23.locked, true);

  await assert.rejects(
    () =>
      registerTrade(db, winInput(localDateKey(23)), {
        now: () => localDay(23, 12),
      }),
    (error) => error instanceof DailyTradeLockError,
  );
  await assert.rejects(
    () =>
      registerTrade(db, winInput(localDateKey(24)), {
        now: () => localDay(23, 12, 5),
      }),
    (error) => error instanceof DailyTradeLockError,
  );

  // The rejected attempts added no trades; only the historical one exists.
  assert.equal((await listTradesForAccount(db, 'primary')).length, 3);

  // Editing the historical loss into today's day is an edit, so it is allowed
  // and immediately recalculates today's lock state.
  await editTrade(
    db,
    historical.trade.id,
    lossInput(localDateKey(23)),
    { now: () => localDay(23, 13), accountId: 'primary' },
  );
  const afterMove = await dailyStateFor(db, 'primary', 23);
  assert.equal(afterMove.lossCount, 3);
  assert.equal(afterMove.locked, true);
  assert.equal((await dailyStateFor(db, 'primary', 22)).lossCount, 0);
});

test('daily-loss recalculation: editing, deleting, and changing dates while locked', async () => {
  const { db } = await openTestDb();
  const lossA = await registerLoss(db, { hour: 9 });
  const winB = await registerWin(db, { hour: 10 });
  const lossC = await registerLoss(db, { hour: 11 });
  assert.equal((await dailyStateFor(db, 'primary', 22)).locked, true);

  // Editing a winning trade is allowed while locked and does not change count.
  await editTrade(
    db,
    winB.trade.id,
    tradeInput({
      symbol: 'GBP/USD',
      entryPrice: '1.2500',
      stopLoss: '1.2400',
      takeProfit: '1.2700',
      realizedPnl: '10.00',
      result: 'win',
      tradeDate: localDateKey(22),
    }),
    { now: () => localDay(22, 12), accountId: 'primary' },
  );
  assert.equal((await dailyStateFor(db, 'primary', 22)).locked, true);
  await assert.rejects(
    () => registerLoss(db, { hour: 13 }),
    (error) => error.code === 'DAILY_TRADE_LOCK',
  );

  // Editing a losing trade to a winner drops the count and unlocks the day.
  await editTrade(
    db,
    lossA.trade.id,
    winInput(localDateKey(22)),
    { now: () => localDay(22, 12, 10), accountId: 'primary' },
  );
  let state = await dailyStateFor(db, 'primary', 22);
  assert.equal(state.lossCount, 1);
  assert.equal(state.locked, false);

  const replacementLoss = await registerLoss(db, { hour: 13 });
  state = await dailyStateFor(db, 'primary', 22);
  assert.equal(state.lossCount, 2);
  assert.equal(state.locked, true);

  // Deleting a losing trade is allowed while locked and unlocks the day.
  await deleteTrade(db, replacementLoss.trade.id, {
    now: () => localDay(22, 14),
    accountId: 'primary',
  });
  state = await dailyStateFor(db, 'primary', 22);
  assert.equal(state.lossCount, 1);
  assert.equal(state.locked, false);

  // Re-registering another loss is allowed after the delete, then locks again.
  const secondReplacement = await registerLoss(db, { hour: 15 });
  assert.equal((await dailyStateFor(db, 'primary', 22)).locked, true);

  // Deleting a winning trade while locked is allowed and keeps the lock.
  await deleteTrade(db, winB.trade.id, {
    now: () => localDay(22, 15, 10),
    accountId: 'primary',
  });
  assert.equal((await dailyStateFor(db, 'primary', 22)).locked, true);

  // Changing a loss's date to another day recalculates today's count and unlocks.
  await editTrade(
    db,
    lossC.trade.id,
    lossInput(localDateKey(21)),
    { now: () => localDay(22, 16), accountId: 'primary' },
  );
  state = await dailyStateFor(db, 'primary', 22);
  assert.equal(state.lossCount, 1);
  assert.equal(state.locked, false);
  assert.equal((await dailyStateFor(db, 'primary', 21)).lossCount, 1);

  const allowedAfterDateMove = await registerLoss(db, { hour: 17 });
  assert.equal((await dailyStateFor(db, 'primary', 22)).locked, true);

  // Moving the loss back into today is an allowed edit and relocks immediately.
  await deleteTrade(db, allowedAfterDateMove.trade.id, {
    now: () => localDay(22, 17, 10),
    accountId: 'primary',
  });
  assert.equal((await dailyStateFor(db, 'primary', 22)).locked, false);
  await editTrade(
    db,
    lossC.trade.id,
    lossInput(localDateKey(22)),
    { now: () => localDay(22, 18), accountId: 'primary' },
  );
  state = await dailyStateFor(db, 'primary', 22);
  assert.equal(state.lossCount, 2);
  assert.equal(state.locked, true);
  assert.equal((await dailyStateFor(db, 'primary', 21)).lossCount, 0);
  await assert.rejects(
    () => registerWin(db, { hour: 19 }),
    (error) => error instanceof DailyTradeLockError,
  );
  assert.equal(
    (await reconcileAccountLedger(db, 'primary')).isConsistent,
    true,
  );
});

test('daily-loss offline assets: service worker cache is versioned and precaches guard files', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  assert.match(sw, /const CACHE_NAME = 'trade-command-shell-v11';/);
  for (const path of [
    './styles/daily-loss.css',
    './src/domain/daily-loss.js',
    './src/ui/daily-loss-view.js',
  ]) {
    assert.ok(sw.includes(`'${path}'`), `${path} should be precached`);
  }
  const schema = readFileSync(
    new URL('../src/db/schema.js', import.meta.url),
    'utf8',
  );
  assert.match(schema, /export const DB_VERSION = 3;/);
  assert.ok(!schema.includes('dailyLoss'));
  assert.ok(STORES.TRADES === 'trades');
});
