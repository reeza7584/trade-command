import test from 'node:test';
import assert from 'node:assert/strict';

import { ValidationError } from '../src/calculations/errors.js';
import {
  createRegistrationKey,
  createTradeId,
  tradeDateToClosedAt,
  validateTradeInput,
} from '../src/domain/trade.js';

function validBuyInput(overrides = {}) {
  return {
    symbol: 'eur/usd',
    direction: 'buy',
    entryPrice: '1.0850',
    stopLoss: '1.0800',
    takeProfit: '1.0950',
    riskAmount: '5.00',
    realizedPnl: '12.50',
    result: 'win',
    tradeDate: '2026-12-20',
    ...overrides,
  };
}

function assertValidationField(fn, expectedField) {
  assert.throws(fn, (error) => {
    assert.ok(error instanceof ValidationError);
    assert.equal(error.name, 'ValidationError');
    assert.equal(error.code, 'VALIDATION_ERROR');
    assert.equal(error.field, expectedField);
    assert.ok(error.message.length > 0);
    return true;
  });
}

test('trade validation: normalizes a valid completed buy trade', () => {
  assert.deepEqual(validateTradeInput(validBuyInput()), {
    symbol: 'EUR/USD',
    direction: 'buy',
    entryPrice: '1.0850',
    stopLoss: '1.0800',
    takeProfit: '1.0950',
    riskAmountCents: 500,
    netPnlCents: 1250,
    result: 'win',
    tradeDate: '2026-12-20',
  });
});

test('trade validation: accepts losing sell and zero-P/L breakeven trades', () => {
  const sellLoss = validateTradeInput(
    validBuyInput({
      direction: 'sell',
      entryPrice: '1.2000',
      stopLoss: '1.2050',
      takeProfit: '1.1900',
      realizedPnl: '-25.50',
      result: 'loss',
    }),
  );
  assert.equal(sellLoss.direction, 'sell');
  assert.equal(sellLoss.netPnlCents, -2550);

  const breakeven = validateTradeInput(
    validBuyInput({
      realizedPnl: '0.00',
      result: 'breakeven',
    }),
  );
  assert.equal(breakeven.netPnlCents, 0);
  assert.equal(breakeven.result, 'breakeven');
});

test('trade validation: rejects missing or non-object input', () => {
  for (const input of [undefined, null, [], 'trade', 42]) {
    assertValidationField(() => validateTradeInput(input), 'trade');
  }
});

test('trade validation: requires every field', () => {
  const cases = [
    ['symbol', { symbol: '' }],
    ['direction', { direction: '' }],
    ['entryPrice', { entryPrice: '' }],
    ['stopLoss', { stopLoss: '   ' }],
    ['takeProfit', { takeProfit: undefined }],
    ['riskAmount', { riskAmount: '' }],
    ['realizedPnl', { realizedPnl: '' }],
    ['result', { result: '' }],
    ['tradeDate', { tradeDate: '' }],
  ];

  for (const [field, override] of cases) {
    assertValidationField(
      () => validateTradeInput(validBuyInput(override)),
      field,
    );
  }
});

test('trade validation: rejects malformed symbols, directions, and results', () => {
  assertValidationField(
    () => validateTradeInput(validBuyInput({ symbol: 'EUR USD' })),
    'symbol',
  );
  assertValidationField(
    () => validateTradeInput(validBuyInput({ symbol: 'X'.repeat(25) })),
    'symbol',
  );
  assertValidationField(
    () => validateTradeInput(validBuyInput({ direction: 'long' })),
    'direction',
  );
  assertValidationField(
    () => validateTradeInput(validBuyInput({ result: 'break-even' })),
    'result',
  );
});

test('trade validation: rejects invalid numeric prices, risk, and P/L', () => {
  const cases = [
    ['entryPrice', 'abc'],
    ['entryPrice', '0'],
    ['entryPrice', '-1.0850'],
    ['entryPrice', '1.2.3'],
    ['entryPrice', '1e3'],
    ['entryPrice', '1.12345678901'],
    ['stopLoss', '0.000'],
    ['takeProfit', '1,0950'],
    ['riskAmount', 'abc'],
    ['riskAmount', '0'],
    ['riskAmount', '-5.00'],
    ['riskAmount', '5.001'],
    ['riskAmount', '1,000'],
    ['realizedPnl', 'abc'],
    ['realizedPnl', '12.345'],
    ['realizedPnl', '1e2'],
  ];

  for (const [field, value] of cases) {
    assertValidationField(
      () => validateTradeInput(validBuyInput({ [field]: value })),
      field,
    );
  }

  assertValidationField(
    () => validateTradeInput(validBuyInput({ riskAmount: 5 })),
    'riskAmount',
  );
  assertValidationField(
    () => validateTradeInput(validBuyInput({ realizedPnl: 12.5 })),
    'realizedPnl',
  );
  assertValidationField(
    () => validateTradeInput(validBuyInput({ entryPrice: 1.085 })),
    'entryPrice',
  );
});

test('trade validation: rejects result inconsistent with realized P/L', () => {
  const cases = [
    { result: 'win', realizedPnl: '0.00' },
    { result: 'win', realizedPnl: '-1.00' },
    { result: 'loss', realizedPnl: '0.00' },
    { result: 'loss', realizedPnl: '1.00' },
    { result: 'breakeven', realizedPnl: '0.01' },
    { result: 'breakeven', realizedPnl: '-0.01' },
  ];

  for (const override of cases) {
    assertValidationField(
      () => validateTradeInput(validBuyInput(override)),
      'result',
    );
  }
});

test('trade validation: enforces stop-loss and take-profit sides of entry', () => {
  const cases = [
    [{ direction: 'buy', stopLoss: '1.0850' }, 'stopLoss'],
    [{ direction: 'buy', stopLoss: '1.0900' }, 'stopLoss'],
    [{ direction: 'buy', takeProfit: '1.0850' }, 'takeProfit'],
    [{ direction: 'buy', takeProfit: '1.0800' }, 'takeProfit'],
    [
      {
        direction: 'sell',
        entryPrice: '1.0850',
        stopLoss: '1.0900',
        takeProfit: '1.0800',
      },
      null,
    ],
    [
      {
        direction: 'sell',
        entryPrice: '1.0850',
        stopLoss: '1.0800',
        takeProfit: '1.0800',
      },
      'stopLoss',
    ],
    [
      {
        direction: 'sell',
        entryPrice: '1.0850',
        stopLoss: '1.0850',
        takeProfit: '1.0800',
      },
      'stopLoss',
    ],
    [
      {
        direction: 'sell',
        entryPrice: '1.0850',
        stopLoss: '1.0900',
        takeProfit: '1.0900',
      },
      'takeProfit',
    ],
    [
      {
        direction: 'sell',
        entryPrice: '1.0850',
        stopLoss: '1.0900',
        takeProfit: '1.0850',
      },
      'takeProfit',
    ],
  ];

  for (const [override, expectedField] of cases) {
    if (expectedField === null) {
      assert.doesNotThrow(() =>
        validateTradeInput(validBuyInput(override)),
      );
    } else {
      assertValidationField(
        () => validateTradeInput(validBuyInput(override)),
        expectedField,
      );
    }
  }
});

test('trade validation: rejects impossible or malformed calendar dates', () => {
  for (const tradeDate of [
    '2026-02-30',
    '2026-13-01',
    '2026-00-10',
    '2026-1-1',
    '20-12-2026',
    '2026/12/20',
    'not-a-date',
  ]) {
    assertValidationField(
      () => validateTradeInput(validBuyInput({ tradeDate })),
      'tradeDate',
    );
  }
});

test('trade validation: utilities produce sortable ids, keys, and closedAt', () => {
  const first = createTradeId(new Date('2026-12-20T10:00:00.000Z'));
  const second = createTradeId(new Date('2026-12-20T10:00:01.000Z'));
  assert.ok(first.startsWith('trade-'));
  assert.ok(first < second);
  assert.notEqual(createRegistrationKey(), createRegistrationKey());
  assert.equal(tradeDateToClosedAt('2026-12-20'), '2026-12-20T00:00:00.000Z');
});
