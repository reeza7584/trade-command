import test from 'node:test';
import assert from 'node:assert/strict';

import {
  addRationals,
  compareRationals,
  createRational,
  divideRationals,
  equalRationals,
  floorToStep,
  formatRational,
  formatRationalCompact,
  multiplyRationals,
  parseDecimalString,
  subtractRationals,
} from '../src/calculations/decimal.js';

test('decimal rationals parse and perform exact arithmetic without floating point drift', () => {
  const oneTenth = parseDecimalString('0.1');
  const twoTenths = parseDecimalString('0.2');
  assert.equal(equalRationals(addRationals(oneTenth, twoTenths), parseDecimalString('0.3')), true);

  const large = parseDecimalString('12345678901234567890.123456789');
  const product = multiplyRationals(large, parseDecimalString('1000000'));
  assert.equal(formatRational(product, 9), '12345678901234567890123456.789000000');

  const quotient = divideRationals(parseDecimalString('1'), parseDecimalString('3'));
  assert.equal(formatRational(quotient, 8), '0.33333333');
  assert.equal(formatRational(quotient, 2), '0.33');
  assert.equal(formatRational(quotient, 4), '0.3333');
  assert.equal(formatRational(parseDecimalString('2.675'), 2), '2.68');
  assert.equal(
    formatRational(parseDecimalString('-2.675', 'value', { allowNegative: true }), 2),
    '-2.68',
  );
  assert.equal(
    compareRationals(parseDecimalString('0.30000000000000004'), parseDecimalString('0.3')),
    1,
  );
  assert.equal(
    equalRationals(
      subtractRationals(parseDecimalString('1.00'), parseDecimalString('0.10')),
      parseDecimalString('0.90'),
    ),
    true,
  );
});

test('decimal step flooring rounds volumes down to permitted steps', () => {
  const step = parseDecimalString('0.01');
  assert.equal(
    formatRational(floorToStep(parseDecimalString('0.019999999'), step), 2),
    '0.01',
  );
  assert.equal(
    formatRational(floorToStep(parseDecimalString('0.02'), step), 2),
    '0.02',
  );
  assert.equal(
    formatRational(floorToStep(parseDecimalString('0.001'), step), 2),
    '0.00',
  );
  assert.equal(
    formatRational(floorToStep(parseDecimalString('1.99'), parseDecimalString('0.25')), 2),
    '1.75',
  );
  assert.equal(formatRationalCompact(parseDecimalString('2'), 4, 2), '2.00');
  assert.equal(formatRationalCompact(parseDecimalString('1.5'), 4, 2), '1.50');
  assert.equal(
    formatRational(createRational(5n, 2n), 4),
    '2.5000',
  );
});
