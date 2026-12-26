import test from 'node:test';
import assert from 'node:assert/strict';

import { calculatePositionPlan } from '../src/calculations/position-engine.js';
import {
  accountFixture,
  btcusdSpec,
  eurProfitSpec,
  eurusdSpec,
  nas100Spec,
  xauusdSpec,
} from './helpers/milestone3.js';

function plan(overrides = {}) {
  return calculatePositionPlan({
    account: accountFixture(),
    instrument: eurusdSpec(),
    direction: 'buy',
    ...overrides,
  });
}

function warningCodes(result) {
  return result.warnings.map((warning) => warning.code);
}

test('position engine: long scenario A sizes from account risk budget and computes R:R', () => {
  const result = plan({
    entryPrice: '1.0850',
    stopLoss: '1.0800',
    takeProfit: '1.0950',
  });

  assert.equal(result.status, 'ok');
  assert.deepEqual(result.errors, []);
  assert.equal(result.values.entryPrice, '1.0850');
  assert.equal(result.values.stopLoss, '1.0800');
  assert.equal(result.values.takeProfit, '1.0950');
  assert.equal(result.values.positionSize, '0.01');
  assert.equal(result.values.riskAmountCents, 500);
  assert.equal(result.values.potentialLossCents, 500);
  assert.equal(result.values.potentialProfitCents, 1_000);
  assert.equal(result.values.riskPercent, '0.50');
  assert.equal(result.values.riskReward, '2.00');
  assert.equal(result.values.stopDistance, '0.0050');
  assert.equal(result.values.targetDistance, '0.0100');
  assert.equal(result.sources.stopLoss, 'input');
  assert.equal(result.sources.takeProfit, 'input');
  assert.equal(result.sources.positionSize, 'calculated');
  assert.equal(result.sources.riskAmount, 'calculated');
  assert.equal(result.riskBudget.effectiveCents, 500);
  assert.equal(result.riskBudget.accountPermittedCents, 500);
  assert.equal(result.riskBudget.limitedBy, 'baseRisk');
  assert.equal(result.riskBudget.limitApplied, false);
});

test('position engine: short scenario A mirrors stop, target, risk and profit', () => {
  const result = plan({
    direction: 'sell',
    entryPrice: '1.0850',
    stopLoss: '1.0900',
    takeProfit: '1.0750',
  });

  assert.equal(result.status, 'ok');
  assert.equal(result.values.positionSize, '0.01');
  assert.equal(result.values.stopLoss, '1.0900');
  assert.equal(result.values.takeProfit, '1.0750');
  assert.equal(result.values.stopDistance, '0.0050');
  assert.equal(result.values.targetDistance, '0.0100');
  assert.equal(result.values.riskAmountCents, 500);
  assert.equal(result.values.potentialProfitCents, 1_000);
  assert.equal(result.values.riskReward, '2.00');
});

test('position engine: scenario B solves stop loss from entry, volume and risk budget', () => {
  const long = plan({
    entryPrice: '1.0850',
    positionSize: '0.10',
    riskAmount: '5.00',
  });

  assert.equal(long.status, 'ok');
  assert.equal(long.values.stopLoss, '1.0845');
  assert.equal(long.values.stopDistance, '0.0005');
  assert.equal(long.values.positionSize, '0.10');
  assert.equal(long.values.riskAmountCents, 500);
  assert.equal(long.sources.stopLoss, 'calculated');
  assert.equal(long.sources.positionSize, 'input');
  assert.equal(long.values.takeProfit, null);
  assert.ok(long.suggestions.some((item) => item.field === 'takeProfit'));

  const short = plan({
    direction: 'sell',
    entryPrice: '1.0850',
    positionSize: '0.10',
    riskAmount: '5.00',
  });

  assert.equal(short.status, 'ok');
  assert.equal(short.values.stopLoss, '1.0855');
  assert.equal(short.values.stopDistance, '0.0005');
  assert.equal(short.values.riskAmountCents, 500);
});

test('position engine: scenario C computes profit and permitted stop from risk budget', () => {
  const result = plan({
    entryPrice: '1.0850',
    positionSize: '0.10',
    takeProfit: '1.0950',
  });

  assert.equal(result.status, 'ok');
  assert.equal(result.values.potentialProfitCents, 10_000);
  assert.equal(result.values.targetDistance, '0.0100');
  assert.equal(result.values.stopLoss, '1.0845');
  assert.equal(result.values.stopDistance, '0.0005');
  assert.equal(result.values.riskAmountCents, 500);
  assert.equal(result.values.riskReward, '20.00');
});

test('position engine: scenario D computes risk, profit and R:R for a fully specified trade', () => {
  const result = plan({
    entryPrice: '1.0850',
    stopLoss: '1.0800',
    takeProfit: '1.0950',
    positionSize: '0.05',
  });

  assert.equal(result.status, 'ok');
  assert.equal(result.values.riskAmountCents, 2_500);
  assert.equal(result.values.potentialProfitCents, 5_000);
  assert.equal(result.values.riskReward, '2.00');
  assert.equal(result.values.riskPercent, '2.50');
  assert.ok(warningCodes(result).includes('RISK_EXCEEDS_BUDGET'));
});

test('position engine: scenario E sizes from account risk when entry, SL and TP are known', () => {
  const result = plan({
    entryPrice: '1.0850',
    stopLoss: '1.0800',
    takeProfit: '1.0950',
  });

  assert.equal(result.status, 'ok');
  assert.equal(result.values.positionSize, '0.01');
  assert.equal(result.values.riskAmountCents, 500);
  assert.equal(result.values.potentialProfitCents, 1_000);
  assert.equal(result.values.riskReward, '2.00');
});

test('position engine: scenario F solves take profit from entry, volume and desired profit', () => {
  const result = plan({
    entryPrice: '1.0850',
    positionSize: '0.10',
    desiredProfit: '100.00',
  });

  assert.equal(result.status, 'ok');
  assert.equal(result.values.takeProfit, '1.0950');
  assert.equal(result.values.targetDistance, '0.0100');
  assert.equal(result.values.potentialProfitCents, 10_000);
  assert.equal(result.values.stopLoss, '1.0845');
  assert.equal(result.values.riskAmountCents, 500);
  assert.equal(result.sources.takeProfit, 'calculated');
});

test('position engine: scenario G solves take profit from R:R', () => {
  const result = plan({
    entryPrice: '1.0850',
    positionSize: '0.05',
    stopLoss: '1.0800',
    riskReward: '2',
  });

  assert.equal(result.status, 'ok');
  assert.equal(result.values.takeProfit, '1.0950');
  assert.equal(result.values.riskReward, '2.00');
  assert.equal(result.values.riskAmountCents, 2_500);
  assert.equal(result.values.potentialProfitCents, 5_000);
  assert.ok(warningCodes(result).includes('RISK_EXCEEDS_BUDGET'));
});

test('position engine: scenario H solves stop loss from R:R', () => {
  const result = plan({
    entryPrice: '1.0850',
    positionSize: '0.05',
    takeProfit: '1.0950',
    riskReward: '2',
  });

  assert.equal(result.status, 'ok');
  assert.equal(result.values.stopLoss, '1.0800');
  assert.equal(result.values.riskReward, '2.00');
  assert.equal(result.values.riskAmountCents, 2_500);
  assert.equal(result.values.potentialProfitCents, 5_000);
  assert.ok(warningCodes(result).includes('RISK_EXCEEDS_BUDGET'));
});

test('position engine: rounds position size down to volume step and reports actual risk', () => {
  const result = plan({
    entryPrice: '1.0850',
    stopLoss: '1.0820',
    takeProfit: '1.0950',
  });

  assert.equal(result.status, 'ok');
  assert.equal(result.values.positionSize, '0.01');
  assert.equal(result.values.riskAmountCents, 300);
  assert.ok(result.values.riskAmountCents <= result.riskBudget.effectiveCents);
  assert.ok(warningCodes(result).includes('VOLUME_ROUNDED'));
  assert.equal(result.values.potentialProfitCents, 1_000);
});

test('position engine: respects minimum volume and warns when below minimum', () => {
  const belowMinimumCalculated = plan({
    account: accountFixture({
      closedBalanceCents: 10_000,
      initialBalanceCents: 10_000,
      peakBalanceCents: 10_000,
    }),
    entryPrice: '1.0850',
    stopLoss: '1.0800',
    takeProfit: '1.0950',
  });

  assert.equal(belowMinimumCalculated.status, 'ok');
  assert.equal(belowMinimumCalculated.values.positionSize, '0.00');
  assert.equal(belowMinimumCalculated.values.riskAmountCents, 0);
  assert.ok(
    warningCodes(belowMinimumCalculated).includes('VOLUME_BELOW_MINIMUM'),
  );

  const belowMinimumEntered = plan({
    entryPrice: '1.0850',
    stopLoss: '1.0800',
    positionSize: '0.02',
    instrument: eurusdSpec({ minVolume: '0.05' }),
  });

  assert.equal(belowMinimumEntered.status, 'ok');
  assert.ok(warningCodes(belowMinimumEntered).includes('VOLUME_BELOW_MINIMUM'));
});

test('position engine: respects maximum volume and warns when above maximum', () => {
  const aboveMaximumEntered = plan({
    entryPrice: '1.0850',
    stopLoss: '1.0800',
    positionSize: '101',
  });

  assert.equal(aboveMaximumEntered.status, 'ok');
  assert.ok(warningCodes(aboveMaximumEntered).includes('VOLUME_ABOVE_MAXIMUM'));

  const capped = plan({
    account: accountFixture({
      closedBalanceCents: 10_000_000,
      initialBalanceCents: 10_000_000,
      peakBalanceCents: 10_000_000,
    }),
    instrument: eurusdSpec({ maxVolume: '0.5' }),
    entryPrice: '1.0850',
    stopLoss: '1.0800',
  });

  assert.equal(capped.status, 'ok');
  assert.equal(capped.values.positionSize, '0.50');
  assert.equal(capped.values.riskAmountCents, 25_000);
  assert.ok(warningCodes(capped).includes('VOLUME_CAPPED_AT_MAXIMUM'));
});

test('position engine: reports missing, unverified and incomplete specifications without inventing results', () => {
  const missingSpec = plan({
    instrument: null,
    entryPrice: '1.0850',
    stopLoss: '1.0800',
  });
  assert.equal(missingSpec.status, 'unverified');
  assert.equal(missingSpec.warnings[0].code, 'MISSING_SPEC');
  assert.match(missingSpec.warnings[0].message, /Specification required \/ calculation unverified/);
  assert.equal(missingSpec.values.positionSize, null);
  assert.equal(missingSpec.values.riskAmountCents, null);
  assert.equal(missingSpec.riskBudget.effectiveCents, 500);

  const unverified = plan({
    instrument: eurusdSpec({ verificationStatus: 'unverified' }),
    entryPrice: '1.0850',
    stopLoss: '1.0800',
  });
  assert.equal(unverified.status, 'unverified');
  assert.equal(unverified.warnings[0].code, 'UNVERIFIED_SPEC');
  assert.equal(unverified.values.positionSize, null);

  const incomplete = plan({
    instrument: eurusdSpec({ tickValue: '' }),
    entryPrice: '1.0850',
    stopLoss: '1.0800',
  });
  assert.equal(incomplete.status, 'unverified');
  assert.equal(incomplete.warnings[0].code, 'INCOMPLETE_SPEC');
  assert.ok(incomplete.warnings[0].missingSpecFields.includes('tickValue'));
});

test('position engine: requires explicit currency conversion when profit currency differs from account currency', () => {
  const missingConversion = plan({
    instrument: eurProfitSpec({
      conversionCurrency: '',
      conversionRate: '',
    }),
    entryPrice: '100.00',
    stopLoss: '99.00',
    positionSize: '1',
  });
  assert.equal(missingConversion.status, 'unverified');
  assert.equal(missingConversion.warnings[0].code, 'MISSING_CONVERSION');

  const wrongCurrency = plan({
    instrument: eurProfitSpec({
      conversionCurrency: 'GBP',
      conversionRate: '0.85',
    }),
    entryPrice: '100.00',
    stopLoss: '99.00',
    positionSize: '1',
  });
  assert.equal(wrongCurrency.status, 'unverified');
  assert.equal(wrongCurrency.warnings[0].code, 'MISSING_CONVERSION');

  const converted = plan({
    account: accountFixture({
      currency: 'USD',
      riskLimitCents: 100_000,
    }),
    instrument: eurProfitSpec(),
    entryPrice: '100.00',
    stopLoss: '99.00',
    takeProfit: '102.00',
    positionSize: '1',
  });
  assert.equal(converted.status, 'ok');
  assert.equal(converted.values.riskAmountCents, 11_000);
  assert.equal(converted.values.potentialProfitCents, 22_000);
  assert.equal(converted.spec.conversionRate, '1.10');

  const sameCurrency = plan({
    account: accountFixture({
      currency: 'EUR',
      riskLimitCents: 100_000,
    }),
    instrument: eurProfitSpec({
      conversionCurrency: '',
      conversionRate: '',
    }),
    entryPrice: '100.00',
    stopLoss: '99.00',
    positionSize: '1',
  });
  assert.equal(sameCurrency.status, 'ok');
  assert.equal(sameCurrency.values.riskAmountCents, 10_000);
});

test('position engine: rejects invalid prices, sides, volumes and conflicting inputs', () => {
  const zeroStop = plan({
    entryPrice: '1.0850',
    stopLoss: '1.0850',
  });
  assert.equal(zeroStop.status, 'invalid');
  assert.equal(zeroStop.errors[0].field, 'stopLoss');

  const wrongBuyStop = plan({
    entryPrice: '1.0850',
    stopLoss: '1.0900',
  });
  assert.equal(wrongBuyStop.status, 'invalid');
  assert.equal(wrongBuyStop.errors[0].field, 'stopLoss');

  const wrongBuyTarget = plan({
    entryPrice: '1.0850',
    takeProfit: '1.0800',
  });
  assert.equal(wrongBuyTarget.status, 'invalid');
  assert.equal(wrongBuyTarget.errors[0].field, 'takeProfit');

  const wrongSellStop = plan({
    direction: 'sell',
    entryPrice: '1.0850',
    stopLoss: '1.0800',
  });
  assert.equal(wrongSellStop.status, 'invalid');
  assert.equal(wrongSellStop.errors[0].field, 'stopLoss');

  const wrongSellTarget = plan({
    direction: 'sell',
    entryPrice: '1.0850',
    takeProfit: '1.0900',
  });
  assert.equal(wrongSellTarget.status, 'invalid');
  assert.equal(wrongSellTarget.errors[0].field, 'takeProfit');

  const negativeVolume = plan({
    entryPrice: '1.0850',
    stopLoss: '1.0800',
    positionSize: '-0.10',
  });
  assert.equal(negativeVolume.status, 'invalid');
  assert.equal(negativeVolume.errors[0].field, 'positionSize');

  const badPrice = plan({
    entryPrice: 'abc',
    stopLoss: '1.0800',
  });
  assert.equal(badPrice.status, 'invalid');
  assert.equal(badPrice.errors[0].field, 'entryPrice');

  const misalignedVolume = plan({
    entryPrice: '1.0850',
    stopLoss: '1.0800',
    positionSize: '0.015',
  });
  assert.equal(misalignedVolume.status, 'invalid');
  assert.equal(misalignedVolume.errors[0].field, 'positionSize');

  const tooPrecisePrice = plan({
    entryPrice: '1.08501',
    stopLoss: '1.0800',
  });
  assert.equal(tooPrecisePrice.status, 'invalid');
  assert.equal(tooPrecisePrice.errors[0].field, 'entryPrice');

  const riskMismatch = plan({
    entryPrice: '1.0850',
    stopLoss: '1.0800',
    riskAmount: '5.00',
    riskPercent: '1.00',
  });
  assert.equal(riskMismatch.status, 'invalid');
  assert.equal(riskMismatch.errors[0].field, 'riskAmount');

  const stopDistanceMismatch = plan({
    entryPrice: '1.0850',
    stopLoss: '1.0800',
    desiredStopDistance: '0.0040',
  });
  assert.equal(stopDistanceMismatch.status, 'invalid');
  assert.equal(stopDistanceMismatch.errors[0].field, 'desiredStopDistance');

  const profitMismatch = plan({
    entryPrice: '1.0850',
    positionSize: '0.10',
    takeProfit: '1.0950',
    desiredProfit: '90.00',
  });
  assert.equal(profitMismatch.status, 'invalid');
  assert.equal(profitMismatch.errors[0].field, 'desiredProfit');

  const rrMismatch = plan({
    entryPrice: '1.0850',
    stopLoss: '1.0800',
    takeProfit: '1.0950',
    riskReward: '3',
  });
  assert.equal(rrMismatch.status, 'invalid');
  assert.equal(rrMismatch.errors[0].field, 'riskReward');

  const invalidDirection = plan({
    direction: 'sideways',
    entryPrice: '1.0850',
    stopLoss: '1.0800',
  });
  assert.equal(invalidDirection.status, 'invalid');
  assert.equal(invalidDirection.errors[0].field, 'direction');

  const zeroRisk = plan({
    entryPrice: '1.0850',
    stopLoss: '1.0800',
    riskAmount: '0',
  });
  assert.equal(zeroRisk.status, 'invalid');
  assert.equal(zeroRisk.errors[0].field, 'riskAmount');

  const impossibleStop = plan({
    account: accountFixture({
      closedBalanceCents: 100_000_000,
      initialBalanceCents: 100_000_000,
      peakBalanceCents: 100_000_000,
    }),
    entryPrice: '0.0010',
    positionSize: '0.01',
  });
  assert.equal(impossibleStop.status, 'invalid');
  assert.equal(impossibleStop.errors[0].field, 'stopLoss');
});

test('position engine: clearly reports insufficient information and missing fields', () => {
  const entryOnly = plan({ entryPrice: '1.0850' });
  assert.equal(entryOnly.status, 'incomplete');
  assert.equal(entryOnly.values.entryPrice, '1.0850');
  assert.ok(entryOnly.missing.some((item) => item.field === 'positionSize'));
  assert.ok(entryOnly.missing.some((item) => item.field === 'stopLoss'));
  assert.match(entryOnly.missing[0].message, /position size|stop loss/i);

  const entryAndTarget = plan({
    entryPrice: '1.0850',
    takeProfit: '1.0950',
  });
  assert.equal(entryAndTarget.status, 'incomplete');
  assert.equal(entryAndTarget.values.takeProfit, '1.0950');
  assert.ok(entryAndTarget.missing.some((item) => item.field === 'positionSize'));
  assert.ok(entryAndTarget.missing.some((item) => item.field === 'stopLoss'));

  const noEntry = plan({
    stopLoss: '1.0800',
    takeProfit: '1.0950',
  });
  assert.equal(noEntry.status, 'incomplete');
  assert.equal(noEntry.missing[0].field, 'entryPrice');

  const entryAndSize = plan({
    entryPrice: '1.0850',
    positionSize: '0.01',
  });
  assert.equal(entryAndSize.status, 'ok');
  assert.equal(entryAndSize.values.stopLoss, '1.0800');
  assert.equal(entryAndSize.values.takeProfit, null);
  assert.ok(entryAndSize.suggestions.some((item) => item.field === 'takeProfit'));

  const entryAndRr = plan({
    entryPrice: '1.0850',
    riskReward: '2',
  });
  assert.equal(entryAndRr.status, 'incomplete');
  assert.ok(entryAndRr.missing.some((item) => item.field === 'positionSize'));
  assert.ok(entryAndRr.missing.some((item) => item.field === 'stopLoss'));
});

test('position engine: uses account-specific dynamic risk and account switching', () => {
  const defaultAccount = accountFixture({
    closedBalanceCents: 100_000,
    riskBps: 50,
  });
  const afterLoss = accountFixture({
    closedBalanceCents: 98_000,
    riskBps: 50,
  });

  const first = plan({
    account: defaultAccount,
    entryPrice: '1.0850',
    stopLoss: '1.0820',
    takeProfit: '1.0950',
  });
  const second = plan({
    account: afterLoss,
    entryPrice: '1.0850',
    stopLoss: '1.0820',
    takeProfit: '1.0950',
  });

  assert.equal(first.riskBudget.effectiveCents, 500);
  assert.equal(first.values.positionSize, '0.01');
  assert.equal(first.values.riskAmountCents, 300);

  assert.equal(second.riskBudget.effectiveCents, 490);
  assert.equal(second.values.positionSize, '0.01');
  assert.equal(second.values.riskAmountCents, 300);

  const cappedAccount = accountFixture({
    closedBalanceCents: 100_000,
    riskBps: 100,
    riskLimitCents: 300,
  });
  const capped = plan({
    account: cappedAccount,
    entryPrice: '1.0850',
    stopLoss: '1.0830',
  });
  assert.equal(capped.riskBudget.baseRiskCents, 1_000);
  assert.equal(capped.riskBudget.accountPermittedCents, 300);
  assert.equal(capped.riskBudget.effectiveCents, 300);
  assert.equal(capped.riskBudget.limitApplied, true);
  assert.equal(capped.riskBudget.limitedBy, 'riskLimit');
  assert.equal(capped.values.positionSize, '0.01');
  assert.equal(capped.values.riskAmountCents, 200);

  const lowerOverride = plan({
    entryPrice: '1.0850',
    stopLoss: '1.0830',
    riskAmount: '2.00',
  });
  assert.equal(lowerOverride.riskBudget.effectiveCents, 200);
  assert.equal(lowerOverride.riskBudget.source, 'riskAmount');
  assert.equal(lowerOverride.riskBudget.limitedBy, 'explicit');
  assert.equal(lowerOverride.values.positionSize, '0.01');
  assert.equal(lowerOverride.values.riskAmountCents, 200);

  const higherOverride = plan({
    entryPrice: '1.0850',
    stopLoss: '1.0830',
    riskAmount: '10.00',
  });
  assert.equal(higherOverride.riskBudget.effectiveCents, 500);
  assert.equal(higherOverride.riskBudget.requestedExceedsAccount, true);
  assert.equal(higherOverride.riskBudget.limitedBy, 'baseRisk');
  assert.ok(warningCodes(higherOverride).includes('RISK_REQUEST_EXCEEDS_BUDGET'));

  const percentOverride = plan({
    entryPrice: '1.0850',
    stopLoss: '1.0830',
    riskPercent: '0.25',
  });
  assert.equal(percentOverride.riskBudget.effectiveCents, 250);
  assert.equal(percentOverride.riskBudget.source, 'riskPercent');
  assert.equal(percentOverride.values.positionSize, '0.01');
  assert.equal(percentOverride.values.riskAmountCents, 200);
});

test('position engine: supports metals, indices and crypto with their own specifications', () => {
  const metal = calculatePositionPlan({
    account: accountFixture(),
    instrument: xauusdSpec(),
    direction: 'buy',
    entryPrice: '2000.00',
    stopLoss: '1999.50',
    takeProfit: '2001.00',
    positionSize: '0.10',
  });
  assert.equal(metal.status, 'ok');
  assert.equal(metal.values.riskAmountCents, 500);
  assert.equal(metal.values.potentialProfitCents, 1_000);
  assert.equal(metal.values.riskReward, '2.00');

  const index = calculatePositionPlan({
    account: accountFixture(),
    instrument: nas100Spec(),
    direction: 'buy',
    entryPrice: '15000.00',
    stopLoss: '14950.00',
    takeProfit: '15100.00',
    positionSize: '0.1',
  });
  assert.equal(index.status, 'ok');
  assert.equal(index.values.riskAmountCents, 1_000);
  assert.equal(index.values.potentialProfitCents, 2_000);
  assert.equal(index.values.riskReward, '2.00');
  assert.ok(warningCodes(index).includes('RISK_EXCEEDS_BUDGET'));

  const crypto = calculatePositionPlan({
    account: accountFixture(),
    instrument: btcusdSpec(),
    direction: 'sell',
    entryPrice: '50000.00',
    stopLoss: '51000.00',
    takeProfit: '48000.00',
    positionSize: '0.01',
  });
  assert.equal(crypto.status, 'ok');
  assert.equal(crypto.values.riskAmountCents, 1_000);
  assert.equal(crypto.values.potentialProfitCents, 2_000);
  assert.equal(crypto.values.riskReward, '2.00');
});

test('position engine: handles price precision rounding without exceeding risk or missing targets', () => {
  const stopRounded = calculatePositionPlan({
    account: accountFixture(),
    instrument: xauusdSpec(),
    direction: 'buy',
    entryPrice: '2000.00',
    positionSize: '0.03',
    riskAmount: '5.00',
  });
  assert.equal(stopRounded.status, 'ok');
  assert.equal(stopRounded.values.stopDistance, '1.66');
  assert.equal(stopRounded.values.stopLoss, '1998.34');
  assert.equal(stopRounded.values.riskAmountCents, 498);
  assert.ok(warningCodes(stopRounded).includes('STOP_ROUNDED'));
  assert.ok(stopRounded.values.riskAmountCents <= 500);

  const targetRounded = calculatePositionPlan({
    account: accountFixture(),
    instrument: xauusdSpec(),
    direction: 'buy',
    entryPrice: '2000.00',
    positionSize: '0.03',
    desiredProfit: '10.00',
  });
  assert.equal(targetRounded.status, 'ok');
  assert.equal(targetRounded.values.stopLoss, '1998.34');
  assert.equal(targetRounded.values.stopDistance, '1.66');
  assert.equal(targetRounded.values.riskAmountCents, 498);
  assert.equal(targetRounded.values.takeProfit, '2003.34');
  assert.equal(targetRounded.values.targetDistance, '3.34');
  assert.equal(targetRounded.values.potentialProfitCents, 1_002);
  assert.ok(warningCodes(targetRounded).includes('TARGET_ROUNDED'));
  assert.ok(warningCodes(targetRounded).includes('PROFIT_DIFFERS_FROM_DESIRED'));
});

test('position engine: supports desired stop distance input and consistent over-specified plans', () => {
  const desiredStop = plan({
    entryPrice: '1.0850',
    desiredStopDistance: '0.0050',
  });
  assert.equal(desiredStop.status, 'ok');
  assert.equal(desiredStop.values.stopLoss, '1.0800');
  assert.equal(desiredStop.values.stopDistance, '0.0050');
  assert.equal(desiredStop.sources.stopDistance, 'input');
  assert.equal(desiredStop.sources.stopLoss, 'calculated');
  assert.equal(desiredStop.values.positionSize, '0.01');
  assert.equal(desiredStop.values.riskAmountCents, 500);

  const consistent = plan({
    entryPrice: '1.0850',
    stopLoss: '1.0800',
    takeProfit: '1.0950',
    positionSize: '0.05',
    riskReward: '2',
    desiredProfit: '50.00',
  });
  assert.equal(consistent.status, 'ok');
  assert.deepEqual(consistent.errors, []);
  assert.equal(consistent.values.riskAmountCents, 2_500);
  assert.equal(consistent.values.potentialProfitCents, 5_000);
  assert.equal(consistent.sources.riskReward, 'input');
  assert.ok(warningCodes(consistent).includes('RISK_EXCEEDS_BUDGET'));
});

test('position engine: combines desired profit and R:R with an explicit volume', () => {
  const result = plan({
    entryPrice: '1.0850',
    positionSize: '0.05',
    desiredProfit: '50.00',
    riskReward: '2',
  });

  assert.equal(result.status, 'ok');
  assert.equal(result.values.takeProfit, '1.0950');
  assert.equal(result.values.stopLoss, '1.0800');
  assert.equal(result.values.potentialProfitCents, 5_000);
  assert.equal(result.values.riskAmountCents, 2_500);
  assert.equal(result.values.riskReward, '2.00');
  assert.equal(result.sources.takeProfit, 'calculated');
  assert.equal(result.sources.stopLoss, 'calculated');
  assert.ok(warningCodes(result).includes('RISK_EXCEEDS_BUDGET'));
});

test('position engine: warns when inputs do not determine a unique plan', () => {
  const ratioOnly = plan({
    entryPrice: '1.0850',
    riskReward: '2',
  });
  assert.equal(ratioOnly.status, 'incomplete');
  assert.ok(warningCodes(ratioOnly).includes('NON_UNIQUE_SOLUTION'));
  assert.ok(ratioOnly.missing.some((item) => item.field === 'positionSize'));
  assert.ok(ratioOnly.missing.some((item) => item.field === 'stopLoss'));
  assert.equal(ratioOnly.values.positionSize, null);
  assert.equal(ratioOnly.values.takeProfit, null);

  const entryOnly = plan({ entryPrice: '1.0850' });
  assert.equal(entryOnly.status, 'incomplete');
  assert.ok(warningCodes(entryOnly).includes('NON_UNIQUE_SOLUTION'));
});

