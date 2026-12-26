import test from 'node:test';
import assert from 'node:assert/strict';

import { ValidationError } from '../src/calculations/errors.js';
import {
  summarizeJournal,
  summarizeTrades,
} from '../src/journal/trade-stats.js';

test('journal stats: empty journal starts at zero with no loss streak', () => {
  assert.deepEqual(summarizeJournal([]), {
    totalTrades: 0,
    wins: 0,
    losses: 0,
    breakeven: 0,
    winRatePercent: 0,
    netPnlCents: 0,
    currentStreak: { result: null, count: 0 },
    currentLossStreak: 0,
  });
});

test('journal stats: totals wins, losses, breakeven, win rate, P/L, and loss streak', () => {
  const trades = [
    { result: 'win', netPnlCents: 500 },
    { result: 'loss', netPnlCents: -200 },
    { result: 'breakeven', netPnlCents: 0 },
    { result: 'loss', netPnlCents: -150 },
    { result: 'loss', netPnlCents: -50 },
  ];

  assert.deepEqual(summarizeJournal(trades), {
    totalTrades: 5,
    wins: 1,
    losses: 3,
    breakeven: 1,
    winRatePercent: 20,
    netPnlCents: 100,
    currentStreak: { result: 'loss', count: 2 },
    currentLossStreak: 2,
  });
});

test('journal stats: win rate rounds to one decimal place', () => {
  const summary = summarizeJournal([
    { result: 'win', netPnlCents: 100 },
    { result: 'loss', netPnlCents: -100 },
    { result: 'loss', netPnlCents: -100 },
  ]);

  assert.equal(summary.winRatePercent, 33.3);
});

test('journal stats: a win, loss reset, or breakeven resets the loss streak', () => {
  assert.equal(
    summarizeJournal([
      { result: 'loss', netPnlCents: -100 },
      { result: 'loss', netPnlCents: -100 },
      { result: 'win', netPnlCents: 300 },
    ]).currentLossStreak,
    0,
  );

  assert.equal(
    summarizeJournal([
      { result: 'loss', netPnlCents: -100 },
      { result: 'breakeven', netPnlCents: 0 },
    ]).currentLossStreak,
    0,
  );
});

test('trade summary accepts breakeven while keeping the Milestone 1 shape', () => {
  assert.deepEqual(
    summarizeTrades([
      { result: 'win', netPnlCents: 100 },
      { result: 'breakeven', netPnlCents: 0 },
      { result: 'loss', netPnlCents: -40 },
    ]),
    {
      totalTrades: 3,
      wins: 1,
      losses: 1,
      netPnlCents: 60,
      currentStreak: { result: 'loss', count: 1 },
    },
  );
});

test('journal stats: rejects invalid trade collections and entries', () => {
  for (const invalid of [null, 'trades', {}, [null], [[]]]) {
    assert.throws(() => summarizeJournal(invalid), ValidationError);
  }

  assert.throws(
    () => summarizeJournal([{ result: 'scratch', netPnlCents: 0 }]),
    ValidationError,
  );
  assert.throws(
    () => summarizeJournal([{ result: 'breakeven', netPnlCents: 0.5 }]),
    ValidationError,
  );
  assert.throws(
    () => summarizeJournal([{ result: 'loss', netPnlCents: '25' }]),
    ValidationError,
  );
});
