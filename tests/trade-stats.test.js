import test from 'node:test';
import assert from 'node:assert/strict';

import { ValidationError } from '../src/calculations/errors.js';
import { summarizeTrades } from '../src/journal/trade-stats.js';

test('trade stats: empty journal starts at zero with no streak', () => {
  assert.deepEqual(summarizeTrades([]), {
    totalTrades: 0,
    wins: 0,
    losses: 0,
    netPnlCents: 0,
    currentStreak: { result: null, count: 0 },
  });
});

test('trade stats: totals realized P/L and tracks consecutive losses', () => {
  const trades = [
    { result: 'win', netPnlCents: 500 },
    { result: 'win', netPnlCents: 300 },
    { result: 'loss', netPnlCents: -200 },
    { result: 'loss', netPnlCents: -100 },
    { result: 'loss', netPnlCents: -50 },
  ];

  assert.deepEqual(summarizeTrades(trades), {
    totalTrades: 5,
    wins: 2,
    losses: 3,
    netPnlCents: 450,
    currentStreak: { result: 'loss', count: 3 },
  });
});

test('trade stats: a win after losses resets the loss streak', () => {
  const trades = [
    { result: 'loss', netPnlCents: -200 },
    { result: 'loss', netPnlCents: -100 },
    { result: 'win', netPnlCents: 250 },
  ];

  assert.deepEqual(summarizeTrades(trades), {
    totalTrades: 3,
    wins: 1,
    losses: 2,
    netPnlCents: -50,
    currentStreak: { result: 'win', count: 1 },
  });
});

test('trade stats: tracks a single loss streak entry', () => {
  const summary = summarizeTrades([
    { result: 'win', netPnlCents: 100 },
    { result: 'loss', netPnlCents: -100 },
  ]);

  assert.deepEqual(summary.currentStreak, { result: 'loss', count: 1 });
});

test('trade stats: rejects invalid trade collections and entries', () => {
  assert.throws(() => summarizeTrades(null), ValidationError);
  assert.throws(() => summarizeTrades('trades'), ValidationError);
  assert.throws(() => summarizeTrades([null]), ValidationError);
  assert.throws(
    () => summarizeTrades([{ result: 'break-even', netPnlCents: 0 }]),
    ValidationError,
  );
  assert.throws(
    () => summarizeTrades([{ result: 'win', netPnlCents: 1.5 }]),
    ValidationError,
  );
  assert.throws(
    () => summarizeTrades([{ result: 'loss', netPnlCents: '25' }]),
    ValidationError,
  );
});
