import test from 'node:test';
import assert from 'node:assert/strict';

import { ValidationError } from '../src/calculations/errors.js';
import {
  parseMoneyToCents,
  parsePercentToBps,
} from '../src/calculations/money.js';

test('money parser: converts decimal strings to exact integer cents', () => {
  const cases = [
    ['1000', 100_000],
    ['1000.5', 100_050],
    ['1000.50', 100_050],
    [' 0.01 ', 1],
    ['0', 0],
    ['00012.30', 1_230],
    ['4.90', 490],
    ['7.5', 750],
  ];

  for (const [input, expected] of cases) {
    assert.equal(parseMoneyToCents(input), expected, `input "${input}"`);
  }
});

test('money parser: supports signed values only with allowNegative', () => {
  assert.equal(
    parseMoneyToCents('-25.5', { allowNegative: true }),
    -2_550,
  );
  assert.equal(parseMoneyToCents('-0.00', { allowNegative: true }), 0);
  assert.throws(() => parseMoneyToCents('-25.5'), ValidationError);
  assert.throws(() => parseMoneyToCents('-0.01'), ValidationError);
});

test('money parser: rejects malformed, unsafe and non-string amounts', () => {
  const invalid = [
    '',
    '   ',
    '1,000.50',
    '.50',
    '1.',
    '1.234',
    '1e3',
    'abc',
    '12 34',
    '--1',
    '+1',
    '90071992547409.92',
  ];

  for (const input of invalid) {
    assert.throws(
      () => parseMoneyToCents(input),
      (error) => error instanceof ValidationError && error.field === 'amount',
      `input "${input}"`,
    );
  }

  for (const input of [1000, 12.5, null, undefined, {}]) {
    assert.throws(() => parseMoneyToCents(input), ValidationError);
  }
});

test('percent parser: converts percentages to exact basis points', () => {
  const cases = [
    ['0.5', 50],
    ['0.50', 50],
    ['1', 100],
    ['0.01', 1],
    ['0.25', 25],
    ['10', 1_000],
    ['100', 10_000],
    ['100.00', 10_000],
    [' 0.25 ', 25],
    ['001.5', 150],
  ];

  for (const [input, expected] of cases) {
    assert.equal(parsePercentToBps(input), expected, `input "${input}"`);
  }
});

test('percent parser: rejects values outside 0.01%–100% and too much precision', () => {
  const invalid = [
    '',
    '  ',
    '0',
    '0.00',
    '-0.5',
    '0.125',
    '100.01',
    '101',
    'abc',
    '1e0',
    '0.5%',
  ];

  for (const input of invalid) {
    assert.throws(
      () => parsePercentToBps(input),
      (error) =>
        error instanceof ValidationError && error.field === 'riskPercent',
      `input "${input}"`,
    );
  }

  for (const input of [0.5, 50, null, undefined, {}]) {
    assert.throws(() => parsePercentToBps(input), ValidationError);
  }
});
