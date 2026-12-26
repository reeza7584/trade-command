import test from 'node:test';
import assert from 'node:assert/strict';

import { calculatePositionPlan } from '../src/calculations/position-engine.js';
import { fa, setLanguage } from '../src/i18n/index.js';
import {
  EXCESSIVE_FIELDS,
  RISK_VISUAL_STATES,
  deriveRiskVisual,
  isExcessiveField,
} from '../src/ui/risk-visual.js';
import {
  accountFixture,
  eurusdSpec,
  xauusdSpec,
} from './helpers/milestone3.js';

function plan(overrides = {}, accountOverrides = {}) {
  return calculatePositionPlan({
    account: accountFixture(accountOverrides),
    instrument: eurusdSpec(),
    direction: 'buy',
    ...overrides,
  });
}

function warningCodes(result) {
  return result.warnings.map((warning) => warning.code);
}

function xauPlan(overrides = {}, accountOverrides = {}) {
  return calculatePositionPlan({
    account: accountFixture(accountOverrides),
    instrument: xauusdSpec(),
    direction: 'buy',
    entryPrice: '3600',
    ...overrides,
  });
}

test('risk visual: minimum volume risk exceeding budget shows TRADE NOT ALLOWED, not within budget', () => {
  // $1,000 account at 0.5% = $5 budget. XAUUSD 0.01 lots over a $6 stop
  // distance risks $6.00 (0.60%), which exceeds the permitted $5.00 (0.50%).
  const result = xauPlan({ stopLoss: '3594' });
  assert.equal(result.status, 'ok');
  assert.equal(result.values.positionSize, '0.00');
  assert.equal(result.values.riskAmountCents, 0);
  assert.ok(warningCodes(result).includes('VOLUME_BELOW_MINIMUM'));
  assert.equal(result.calculatedVolumeBelowMinimum, true);
  assert.equal(result.minimumVolumeRisk.minVolume, '0.01');
  assert.equal(result.minimumVolumeRisk.minPotentialLossCents, 600);
  assert.equal(result.minimumVolumeRisk.minRiskPercent, '0.60');
  assert.equal(result.minimumVolumeRisk.permittedCents, 500);
  assert.equal(result.minimumVolumeRisk.permittedRiskPercent, '0.50');
  assert.equal(result.minimumVolumeRisk.exceedsBudget, true);

  assert.ok(RISK_VISUAL_STATES.includes('notAllowed'));
  const visual = deriveRiskVisual(result, { currency: 'USD' });
  assert.equal(visual.state, 'notAllowed');
  assert.equal(visual.label, 'TRADE NOT ALLOWED');
  assert.notEqual(visual.state, 'withinBudget');
  assert.notEqual(visual.label, 'WITHIN BUDGET');
  assert.match(
    visual.message,
    /Minimum tradable position exceeds the permitted risk\./,
  );
  assert.match(
    visual.message,
    /stop distance is too large for the configured risk budget\./,
  );
  assert.equal(visual.minimumPositionSize, '0.01');
  assert.equal(visual.minimumLossCents, 600);
  assert.equal(visual.minimumRiskPercent, '0.60');
  assert.equal(visual.permittedCents, 500);
  assert.equal(visual.permittedRiskPercent, '0.50');
  assert.equal(visual.permittedCents, result.riskBudget.effectiveCents);
  assert.equal(visual.isExcessive, false);
  assert.equal(visual.highlightExcessive, false);
});

test('risk visual: minimum volume risk exactly equal to budget stays within budget', () => {
  // $6 stop distance is not used; $5 stop distance at 0.01 lots risks
  // exactly the $5.00 budget (0.50%).
  const result = xauPlan({ stopLoss: '3595' });
  assert.equal(result.status, 'ok');
  assert.equal(result.values.positionSize, '0.01');
  assert.equal(result.values.riskAmountCents, 500);
  assert.equal(result.values.riskPercent, '0.50');
  assert.equal(result.minimumVolumeRisk.minPotentialLossCents, 500);
  assert.equal(result.minimumVolumeRisk.minRiskPercent, '0.50');
  assert.equal(result.minimumVolumeRisk.exceedsBudget, false);
  assert.equal(result.calculatedVolumeBelowMinimum, false);

  const visual = deriveRiskVisual(result, { currency: 'USD' });
  assert.equal(visual.state, 'withinBudget');
  assert.equal(visual.label, 'WITHIN BUDGET');
  assert.equal(visual.lossCents, 500);
  assert.equal(visual.budgetCents, 500);
  assert.equal(visual.isExcessive, false);
});

test('risk visual: minimum volume risk below budget stays within budget', () => {
  // $4 stop distance at 0.01 lots risks $4.00 (0.40%), below the $5 budget.
  const result = xauPlan({ stopLoss: '3596' });
  assert.equal(result.status, 'ok');
  assert.equal(result.values.positionSize, '0.01');
  assert.equal(result.values.riskAmountCents, 400);
  assert.equal(result.values.riskPercent, '0.40');
  assert.equal(result.minimumVolumeRisk.minPotentialLossCents, 400);
  assert.equal(result.minimumVolumeRisk.minRiskPercent, '0.40');
  assert.equal(result.minimumVolumeRisk.exceedsBudget, false);
  assert.equal(result.calculatedVolumeBelowMinimum, false);

  const visual = deriveRiskVisual(result, { currency: 'USD' });
  assert.equal(visual.state, 'withinBudget');
  assert.equal(visual.label, 'WITHIN BUDGET');
  assert.equal(visual.lossCents, 400);
  assert.equal(visual.budgetCents, 500);
  assert.equal(visual.isExcessive, false);
});

test('risk visual: manually entered excessive volume shows actual loss and risk percentage', () => {
  // The minimum position is within budget here, but the manually entered
  // 0.02 lots risks $10.00 (1.00%), double the $5.00 budget.
  const result = xauPlan({ stopLoss: '3595', positionSize: '0.02' });
  assert.equal(result.status, 'ok');
  assert.equal(result.values.positionSize, '0.02');
  assert.equal(result.values.potentialLossCents, 1_000);
  assert.equal(result.values.riskPercent, '1.00');
  assert.ok(warningCodes(result).includes('RISK_EXCEEDS_BUDGET'));

  const visual = deriveRiskVisual(result, { currency: 'USD' });
  assert.equal(visual.state, 'exceedsBudget');
  assert.equal(visual.label, 'EXCEEDS ACCOUNT RISK BUDGET');
  assert.equal(visual.isExcessive, true);
  assert.equal(visual.highlightExcessive, true);
  assert.equal(visual.actualExceeds, true);
  assert.equal(visual.lossCents, 1_000);
  assert.equal(visual.riskPercent, '1.00');
  assert.equal(visual.excessCents, 500);
  assert.equal(visual.budgetCents, 500);
  assert.match(visual.message, /\$10\.00/);
  assert.match(visual.message, /1\.00%/);
});

test('risk visual: automatically calculated zero volume is never a green safe status', () => {
  const result = xauPlan({ stopLoss: '3594' });
  assert.equal(result.status, 'ok');
  assert.equal(result.values.positionSize, '0.00');
  assert.equal(result.values.potentialLossCents, 0);
  assert.ok(warningCodes(result).includes('VOLUME_BELOW_MINIMUM'));

  const visual = deriveRiskVisual(result, { currency: 'USD' });
  assert.notEqual(visual.state, 'withinBudget');
  assert.notEqual(visual.label, 'WITHIN BUDGET');
  assert.equal(visual.state, 'notAllowed');
  assert.equal(visual.label, 'TRADE NOT ALLOWED');
  assert.equal(visual.minimumLossCents, 600);
  assert.equal(visual.minimumRiskPercent, '0.60');
});

test('risk visual: minimum-volume not-allowed state localizes to Persian', () => {
  const result = xauPlan({ stopLoss: '3594' });
  try {
    setLanguage('fa', { persist: false });
    const visual = deriveRiskVisual(result, { currency: 'USD' });
    assert.equal(visual.state, 'notAllowed');
    assert.equal(visual.label, fa['calculator.riskState.notAllowed']);
    assert.equal(visual.message, fa['calculator.riskState.notAllowedMessage']);
    assert.match(visual.label, /[\u0600-\u06FF]/);
    assert.match(visual.message, /[\u0600-\u06FF]/);
  } finally {
    setLanguage('en', { persist: false });
  }
});

test('risk visual: normal plan within the account risk budget stays calm', () => {
  const result = plan({
    entryPrice: '1.0850',
    stopLoss: '1.0800',
    takeProfit: '1.0950',
  });
  assert.equal(result.status, 'ok');
  assert.equal(result.values.potentialLossCents, 500);
  assert.equal(result.riskBudget.effectiveCents, 500);

  const visual = deriveRiskVisual(result, { currency: 'USD' });
  assert.equal(visual.state, 'withinBudget');
  assert.equal(visual.label, 'WITHIN BUDGET');
  assert.equal(visual.isExcessive, false);
  assert.equal(visual.highlightExcessive, false);
  assert.equal(visual.lossCents, 500);
  assert.equal(visual.budgetCents, 500);
  assert.equal(visual.riskPercent, '0.50');
});

test('risk visual: calculated loss above the effective budget is marked excessive in red state', () => {
  const result = plan({
    entryPrice: '1.0850',
    stopLoss: '1.0800',
    takeProfit: '1.0950',
    positionSize: '0.05',
  });
  assert.equal(result.status, 'ok');
  assert.ok(warningCodes(result).includes('RISK_EXCEEDS_BUDGET'));
  assert.equal(result.values.potentialLossCents, 2_500);
  assert.equal(result.values.riskPercent, '2.50');
  assert.equal(result.riskBudget.effectiveCents, 500);

  const visual = deriveRiskVisual(result, { currency: 'USD' });
  assert.equal(visual.state, 'exceedsBudget');
  assert.equal(visual.label, 'EXCEEDS ACCOUNT RISK BUDGET');
  assert.equal(visual.isExcessive, true);
  assert.equal(visual.highlightExcessive, true);
  assert.equal(visual.actualExceeds, true);
  assert.equal(visual.lossCents, 2_500);
  assert.equal(visual.riskPercent, '2.50');
  assert.equal(visual.excessCents, 2_000);
  assert.equal(visual.budgetCents, 500);
  assert.match(visual.message, /\$25\.00/);
  assert.match(visual.message, /\$5\.00/);
  assert.match(visual.message, /\$20\.00/);
});

test('risk visual: account switching immediately recalculates the budget state', () => {
  const inputs = {
    entryPrice: '1.0850',
    stopLoss: '1.0800',
    takeProfit: '1.0950',
    positionSize: '0.05',
  };

  // 0.5% of $1,000 = $5 budget; $25 potential loss exceeds it.
  const defaultAccount = deriveRiskVisual(plan(inputs), { currency: 'USD' });
  assert.equal(defaultAccount.state, 'exceedsBudget');

  // 0.25% of $1,000 = $2.50 budget; same $25 loss still exceeds.
  const conservative = deriveRiskVisual(
    plan(inputs, { riskBps: 25 }),
    { currency: 'USD' },
  );
  assert.equal(conservative.state, 'exceedsBudget');
  assert.equal(conservative.budgetCents, 250);
  assert.equal(conservative.excessCents, 2_250);

  // 3% of $1,000 = $30 budget; the same $25 loss is now within budget.
  const permissive = deriveRiskVisual(
    plan(inputs, { riskBps: 300 }),
    { currency: 'USD' },
  );
  assert.equal(permissive.state, 'withinBudget');
  assert.equal(permissive.budgetCents, 3_000);
  assert.equal(permissive.isExcessive, false);
  assert.equal(permissive.highlightExcessive, false);
});

test('risk visual: warnings update when calculator inputs change', () => {
  const inputs = {
    entryPrice: '1.0850',
    stopLoss: '1.0800',
    takeProfit: '1.0950',
  };

  const excessiveResult = plan({ ...inputs, positionSize: '0.05' });
  const excessive = deriveRiskVisual(excessiveResult, { currency: 'USD' });
  assert.equal(excessive.state, 'exceedsBudget');
  assert.ok(warningCodes(excessiveResult).includes('RISK_EXCEEDS_BUDGET'));

  const reducedResult = plan({ ...inputs, positionSize: '0.01' });
  const reduced = deriveRiskVisual(reducedResult, { currency: 'USD' });
  assert.equal(reduced.state, 'withinBudget');
  assert.ok(!warningCodes(reducedResult).includes('RISK_EXCEEDS_BUDGET'));

  const zeroStopResult = plan({ ...inputs, positionSize: '0.05', stopLoss: '1.0900' });
  const invalid = deriveRiskVisual(zeroStopResult, { currency: 'USD' });
  assert.equal(zeroStopResult.status, 'invalid');
  assert.equal(invalid.state, 'unavailable');
});

test('risk visual: additional account restrictions have their own distinct state', () => {
  // 1% of $1,000 = $10 base risk, capped by a $3 risk limit.
  const account = { riskBps: 100, riskLimitCents: 300 };

  const requestedTooHigh = plan(
    {
      entryPrice: '1.0850',
      stopLoss: '1.0830',
      riskAmount: '10.00',
    },
    account,
  );
  assert.equal(requestedTooHigh.riskBudget.limitApplied, true);
  assert.ok(warningCodes(requestedTooHigh).includes('RISK_REQUEST_EXCEEDS_BUDGET'));
  const requestedVisual = deriveRiskVisual(requestedTooHigh, { currency: 'USD' });
  assert.equal(requestedVisual.state, 'exceedsRestrictions');
  assert.equal(
    requestedVisual.label,
    'EXCEEDS ADDITIONAL ACCOUNT RESTRICTIONS',
  );
  assert.equal(requestedVisual.requestExceeds, true);
  assert.equal(requestedVisual.requestedCents, 1_000);
  assert.equal(requestedVisual.budgetCents, 300);
  assert.match(requestedVisual.message, /\$10\.00/);
  assert.match(requestedVisual.message, /\$3\.00/);

  // Explicit volume makes the actual loss exceed the restriction as well.
  const lossTooHigh = plan(
    {
      entryPrice: '1.0850',
      stopLoss: '1.0830',
      positionSize: '0.10',
    },
    account,
  );
  assert.equal(lossTooHigh.status, 'ok');
  assert.equal(lossTooHigh.values.potentialLossCents, 2_000);
  assert.ok(warningCodes(lossTooHigh).includes('RISK_EXCEEDS_BUDGET'));
  const lossVisual = deriveRiskVisual(lossTooHigh, { currency: 'USD' });
  assert.equal(lossVisual.state, 'exceedsRestrictions');
  assert.equal(lossVisual.actualExceeds, true);
  assert.equal(lossVisual.isExcessive, true);
  assert.equal(lossVisual.highlightExcessive, true);
  assert.equal(lossVisual.excessCents, 1_700);
  assert.equal(lossVisual.budgetCents, 300);
});

test('risk visual: unavailable and unverified states are distinct', () => {
  const incomplete = plan({ entryPrice: '1.0850' });
  assert.equal(incomplete.status, 'incomplete');
  const incompleteVisual = deriveRiskVisual(incomplete, { currency: 'USD' });
  assert.equal(incompleteVisual.state, 'unavailable');
  assert.equal(incompleteVisual.label, 'CALCULATION UNAVAILABLE');

  const invalid = plan({
    entryPrice: '1.0850',
    stopLoss: '1.0900',
    takeProfit: '1.0950',
  });
  assert.equal(invalid.status, 'invalid');
  const invalidVisual = deriveRiskVisual(invalid, { currency: 'USD' });
  assert.equal(invalidVisual.state, 'unavailable');

  const unverifiedResult = calculatePositionPlan({
    account: accountFixture(),
    instrument: eurusdSpec({ verificationStatus: 'unverified' }),
    direction: 'buy',
    entryPrice: '1.0850',
    stopLoss: '1.0800',
    takeProfit: '1.0950',
  });
  assert.equal(unverifiedResult.status, 'unverified');
  const unverifiedVisual = deriveRiskVisual(unverifiedResult, { currency: 'USD' });
  assert.equal(unverifiedVisual.state, 'unverified');
  assert.equal(unverifiedVisual.label, 'SPECIFICATION UNVERIFIED');

  assert.equal(deriveRiskVisual(null).state, 'unavailable');
});

test('risk visual: excessive highlighting targets loss, risk percent, risk amount and position size', () => {
  assert.deepEqual(EXCESSIVE_FIELDS, [
    'potentialLoss',
    'riskPercent',
    'riskAmount',
    'positionSize',
  ]);

  for (const field of EXCESSIVE_FIELDS) {
    assert.equal(isExcessiveField('exceedsBudget', field), true);
    assert.equal(isExcessiveField('exceedsRestrictions', field), true);
    assert.equal(isExcessiveField('withinBudget', field), false);
    assert.equal(isExcessiveField('unavailable', field), false);
    assert.equal(isExcessiveField('unverified', field), false);
  }
  assert.equal(isExcessiveField('exceedsBudget', 'takeProfit'), false);
});

test('risk visual: labels and messages localize to Persian while states stay stable', () => {
  const result = plan({
    entryPrice: '1.0850',
    stopLoss: '1.0800',
    takeProfit: '1.0950',
    positionSize: '0.05',
  });

  try {
    setLanguage('fa', { persist: false });
    const visual = deriveRiskVisual(result, { currency: 'USD' });
    assert.equal(visual.state, 'exceedsBudget');
    assert.equal(visual.label, 'فراتر از بودجه ریسک حساب');
    assert.equal(visual.isExcessive, true);
    assert.match(visual.message, /ریسک/);
    assert.match(visual.message, /٪/);

    const within = deriveRiskVisual(
      plan({
        entryPrice: '1.0850',
        stopLoss: '1.0800',
        takeProfit: '1.0950',
      }),
      { currency: 'USD' },
    );
    assert.equal(within.state, 'withinBudget');
    assert.equal(within.label, 'در محدوده بودجه');
  } finally {
    setLanguage('en', { persist: false });
  }
});
