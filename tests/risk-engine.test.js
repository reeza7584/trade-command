import test from 'node:test';
import assert from 'node:assert/strict';

import { ValidationError } from '../src/calculations/errors.js';
import {
  calculateAccountRisk,
  calculateRisk,
} from '../src/calculations/risk-engine.js';
import { validateNewAccountInput } from '../src/domain/account.js';

const BASE_ACCOUNT = Object.freeze({
  closedBalanceCents: 100_000,
  riskBps: 50,
});

function riskAt(balanceCents, riskBps = 50) {
  return calculateRisk({ balanceCents, riskBps });
}

test('risk engine: 1000 USD at 0.5% equals 5 USD (500 cents)', () => {
  assert.deepEqual(riskAt(100_000, 50), {
    balanceCents: 100_000,
    riskBps: 50,
    riskCents: 500,
  });
});

test('risk engine: required dynamic examples use the supplied balance', () => {
  const cases = [
    { balanceCents: 100_000, expectedCents: 500 }, // 1000 USD at 0.5% = 5.00 USD
    { balanceCents: 98_000, expectedCents: 490 }, // 980 USD at 0.5% = 4.90 USD
    { balanceCents: 150_000, expectedCents: 750 }, // 1500 USD at 0.5% = 7.50 USD
  ];

  for (const { balanceCents, expectedCents } of cases) {
    const result = calculateAccountRisk({
      ...BASE_ACCOUNT,
      closedBalanceCents: balanceCents,
    });
    assert.equal(
      result.riskCents,
      expectedCents,
      `balance ${balanceCents} cents`,
    );
  }
});

test('risk engine: ignores initial balance when closed balance has changed', () => {
  const account = {
    ...BASE_ACCOUNT,
    initialBalanceCents: 100_000,
    closedBalanceCents: 98_000,
  };

  const result = calculateAccountRisk(account);

  assert.equal(result.balanceCents, 98_000);
  assert.equal(result.riskCents, 490);
  assert.notEqual(result.riskCents, 500);
});

test('risk engine: recalculates after each closed-trade balance change', () => {
  const balances = [100_000, 98_000, 150_000, 75_500, 100_000];
  const expected = [500, 490, 750, 378, 500];

  balances.forEach((closedBalanceCents, index) => {
    const result = calculateAccountRisk({
      ...BASE_ACCOUNT,
      closedBalanceCents,
    });
    assert.equal(result.riskCents, expected[index]);
  });
});

test('risk engine: user-created account input yields 0.50% risk on its initial balance', () => {
  const account = validateNewAccountInput({
    name: 'First Account',
    accountType: 'Prop',
    currency: 'USD',
    initialBalance: '1000.00',
    riskPercent: '0.5',
  });

  assert.equal(account.name, 'First Account');
  assert.equal(account.accountType, 'Prop');
  assert.equal(account.currency, 'USD');
  assert.equal(account.initialBalanceCents, 100_000);
  assert.equal(account.closedBalanceCents, 100_000);
  assert.equal(account.riskBps, 50);
  assert.equal(calculateAccountRisk(account).riskCents, 500);
});

test('risk engine: zero closed balance is valid and produces zero risk', () => {
  assert.equal(riskAt(0, 50).riskCents, 0);
});

test('risk engine: maximum risk percentage returns the full balance', () => {
  assert.equal(riskAt(123_456, 10_000).riskCents, 123_456);
});

test('risk engine: minimum risk percentage (0.01%) is exact', () => {
  assert.equal(riskAt(100_000, 1).riskCents, 10);
});

test('risk engine: rounds fractional cents half-up with integer math', () => {
  assert.equal(riskAt(99, 50).riskCents, 0); // 0.495 cents
  assert.equal(riskAt(100, 50).riskCents, 1); // 0.5 cents -> rounds up
  assert.equal(riskAt(101, 50).riskCents, 1); // 0.505 cents
  assert.equal(riskAt(10_001, 50).riskCents, 50); // 50.005 cents
  assert.equal(riskAt(10_100, 50).riskCents, 51); // 50.5 cents -> rounds up
});

test('risk engine: handles large safe-integer balances without overflow', () => {
  const result = riskAt(Number.MAX_SAFE_INTEGER, 50);

  assert.equal(result.riskCents, 45_035_996_273_705);
  assert.ok(Number.isSafeInteger(result.riskCents));
});

test('risk engine: does not mutate or depend on extra input fields', () => {
  const input = Object.freeze({
    balanceCents: 98_000,
    riskBps: 50,
    initialBalanceCents: 100_000,
    ignored: 'value',
  });

  assert.deepEqual(calculateRisk(input), {
    balanceCents: 98_000,
    riskBps: 50,
    riskCents: 490,
  });
});

test('risk engine: rejects invalid inputs with field-specific validation errors', () => {
  const cases = [
    { input: undefined, field: 'input' },
    { input: null, field: 'input' },
    { input: [], field: 'input' },
    { input: 'not-an-object', field: 'input' },
    { input: {}, field: 'balanceCents' },
    { input: { balanceCents: undefined, riskBps: 50 }, field: 'balanceCents' },
    { input: { balanceCents: null, riskBps: 50 }, field: 'balanceCents' },
    { input: { balanceCents: '100000', riskBps: 50 }, field: 'balanceCents' },
    { input: { balanceCents: -1, riskBps: 50 }, field: 'balanceCents' },
    { input: { balanceCents: 1000.5, riskBps: 50 }, field: 'balanceCents' },
    { input: { balanceCents: Number.NaN, riskBps: 50 }, field: 'balanceCents' },
    {
      input: { balanceCents: Number.POSITIVE_INFINITY, riskBps: 50 },
      field: 'balanceCents',
    },
    {
      input: { balanceCents: Number.MAX_SAFE_INTEGER + 1, riskBps: 50 },
      field: 'balanceCents',
    },
    { input: { balanceCents: 100_000 }, field: 'riskBps' },
    { input: { balanceCents: 100_000, riskBps: 0 }, field: 'riskBps' },
    { input: { balanceCents: 100_000, riskBps: -10 }, field: 'riskBps' },
    { input: { balanceCents: 100_000, riskBps: 50.5 }, field: 'riskBps' },
    { input: { balanceCents: 100_000, riskBps: '50' }, field: 'riskBps' },
    { input: { balanceCents: 100_000, riskBps: Number.NaN }, field: 'riskBps' },
    { input: { balanceCents: 100_000, riskBps: 10_001 }, field: 'riskBps' },
    {
      input: { balanceCents: 100_000, riskBps: Number.POSITIVE_INFINITY },
      field: 'riskBps',
    },
  ];

  for (const { input, field } of cases) {
    assert.throws(
      () => calculateRisk(input),
      (error) => {
        assert.ok(error instanceof ValidationError);
        assert.equal(error.name, 'ValidationError');
        assert.equal(error.code, 'VALIDATION_ERROR');
        assert.equal(error.field, field);
        assert.ok(error.message.length > 0);
        return true;
      },
    );
  }
});

test('risk engine: rejects invalid account records and never falls back to initial balance', () => {
  const invalidAccounts = [
    undefined,
    null,
    [],
    {},
    { initialBalanceCents: 100_000, riskBps: 50 },
    { closedBalanceCents: 100_000, riskBps: 0 },
  ];

  for (const account of invalidAccounts) {
    assert.throws(() => calculateAccountRisk(account), ValidationError);
  }
});
