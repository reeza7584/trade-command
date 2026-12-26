import { ValidationError } from './errors.js';
import { parseMoneyToCents, parsePercentToBps } from './money.js';
import { calculateAccountRisk, calculateRisk } from './risk-engine.js';
import {
  absoluteRational,
  addRationals,
  ceilRationalToDecimalPlaces,
  compareRationals,
  countDecimalPlaces,
  createRational,
  divideRationals,
  equalRationals,
  floorRationalToDecimalPlaces,
  floorToStep,
  formatRational,
  formatRationalCompact,
  isIntegerRational,
  isZero,
  multiplyRationals,
  parseDecimalString,
  roundRationalToScaledInteger,
  subtractRationals,
} from './decimal.js';

const MAX_PRICE_DECIMALS = 12;
const MAX_RISK_REWARD_DECIMALS = 8;
const MAX_VOLUME_INPUT_DECIMALS = 10;
const CURRENCY_PATTERN = /^[A-Z]{3}$/;

function isBlank(value) {
  return (
    value === undefined ||
    value === null ||
    (typeof value === 'string' && value.trim().length === 0)
  );
}

function toInputText(value) {
  if (typeof value === 'string') {
    return value.trim();
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    const text = String(value);
    if (/e/i.test(text)) {
      return null;
    }
    return text;
  }
  return null;
}

function parseOptionalDecimal(
  value,
  field,
  label,
  { maxDecimals = MAX_PRICE_DECIMALS } = {},
) {
  if (isBlank(value)) {
    return null;
  }
  const text = toInputText(value);
  if (text === null) {
    throw new ValidationError(
      field,
      `${label} must be entered as a decimal string (for example 1.0850).`,
    );
  }
  const decimals = countDecimalPlaces(text);
  if (decimals === null) {
    throw new ValidationError(
      field,
      `${label} must be a positive decimal number.`,
    );
  }
  if (decimals > maxDecimals) {
    throw new ValidationError(
      field,
      `${label} supports at most ${maxDecimals} decimal places.`,
    );
  }
  try {
    const rational = parseDecimalString(text, field, {
      allowNegative: false,
      allowZero: false,
    });
    return { rational, text, decimals };
  } catch (error) {
    if (error instanceof ValidationError) {
      throw new ValidationError(
        field,
        `${label} must be a positive decimal number.`,
      );
    }
    throw error;
  }
}

function parseOptionalMoney(value, field, label) {
  if (isBlank(value)) {
    return null;
  }
  const text = toInputText(value);
  if (text === null) {
    throw new ValidationError(
      field,
      `${label} must be entered as a decimal string (for example 5.00).`,
    );
  }
  let cents;
  try {
    cents = parseMoneyToCents(text);
  } catch (error) {
    if (error instanceof ValidationError) {
      throw new ValidationError(field, `${label}: ${error.message}`);
    }
    throw error;
  }
  if (cents <= 0) {
    throw new ValidationError(field, `${label} must be greater than zero.`);
  }
  return {
    cents,
    rational: createRational(BigInt(cents), 100n),
    text,
  };
}

function parseOptionalPercent(value, field, label) {
  if (isBlank(value)) {
    return null;
  }
  const text = toInputText(value);
  if (text === null) {
    throw new ValidationError(
      field,
      `${label} must be entered as a decimal string (for example 0.5).`,
    );
  }
  let bps;
  try {
    bps = parsePercentToBps(text);
  } catch (error) {
    if (error instanceof ValidationError) {
      throw new ValidationError(field, `${label}: ${error.message}`);
    }
    throw error;
  }
  return { bps, text };
}

function parseSpecDecimal(value, field) {
  if (isBlank(value)) {
    throw new ValidationError(field, 'Missing specification value.');
  }
  const text = toInputText(value);
  if (text === null) {
    throw new ValidationError(field, 'Specification value must be a decimal.');
  }
  const rational = parseDecimalString(text, field, {
    allowNegative: false,
    allowZero: false,
  });
  return { rational, text };
}

function parseSpecCurrency(value, field) {
  if (typeof value !== 'string' || !CURRENCY_PATTERN.test(value.trim().toUpperCase())) {
    throw new ValidationError(field, 'Missing or invalid currency code.');
  }
  return value.trim().toUpperCase();
}

function resolveInstrument(instrument, accountCurrency) {
  if (!instrument || typeof instrument !== 'object') {
    return {
      ok: false,
      code: 'MISSING_SPEC',
      message:
        'Specification required / calculation unverified: select an instrument with a verified specification.',
      missingSpecFields: ['instrument'],
    };
  }

  const provider =
    typeof instrument.provider === 'string' && instrument.provider.trim()
      ? instrument.provider.trim()
      : '';
  const symbol =
    typeof instrument.symbol === 'string' && instrument.symbol.trim()
      ? instrument.symbol.trim().toUpperCase()
      : '';
  const label = [provider, symbol].filter(Boolean).join(' ') || 'This instrument';

  if (instrument.verificationStatus !== 'verified') {
    return {
      ok: false,
      code: 'UNVERIFIED_SPEC',
      message: `Specification required / calculation unverified: ${label} is not marked as verified.`,
      missingSpecFields: ['verificationStatus'],
    };
  }

  const missingSpecFields = [];
  const parsed = {};
  const decimalFields = [
    ['contractSize', 'contract size'],
    ['tickSize', 'tick size'],
    ['tickValue', 'tick value'],
    ['minVolume', 'minimum volume'],
    ['maxVolume', 'maximum volume'],
    ['volumeStep', 'volume step'],
  ];

  for (const [field] of decimalFields) {
    try {
      parsed[field] = parseSpecDecimal(instrument[field], field);
    } catch {
      missingSpecFields.push(field);
    }
  }

  let quoteCurrency = '';
  let profitCurrency = '';
  try {
    quoteCurrency = parseSpecCurrency(instrument.quoteCurrency, 'quoteCurrency');
  } catch {
    missingSpecFields.push('quoteCurrency');
  }
  try {
    profitCurrency = parseSpecCurrency(instrument.profitCurrency, 'profitCurrency');
  } catch {
    missingSpecFields.push('profitCurrency');
  }

  const pricePrecision = Number(instrument.pricePrecision);
  if (
    !Number.isInteger(pricePrecision) ||
    pricePrecision < 0 ||
    pricePrecision > MAX_PRICE_DECIMALS
  ) {
    missingSpecFields.push('pricePrecision');
  }

  if (missingSpecFields.length > 0) {
    return {
      ok: false,
      code: 'INCOMPLETE_SPEC',
      message: `Specification required / calculation unverified: ${label} is missing ${missingSpecFields.join(', ')}.`,
      missingSpecFields,
    };
  }

  if (
    compareRationals(parsed.minVolume.rational, parsed.maxVolume.rational) > 0
  ) {
    return {
      ok: false,
      code: 'INCOMPLETE_SPEC',
      message: `Specification required / calculation unverified: ${label} has a minimum volume above its maximum volume.`,
      missingSpecFields: ['minVolume'],
    };
  }

  let conversionRate = createRational(1n, 1n);
  let conversionRateText = '1';
  if (profitCurrency !== accountCurrency) {
    let conversionCurrency = '';
    try {
      conversionCurrency = parseSpecCurrency(
        instrument.conversionCurrency,
        'conversionCurrency',
      );
    } catch {
      return {
        ok: false,
        code: 'MISSING_CONVERSION',
        message: `Specification required / calculation unverified: add an explicit ${profitCurrency} to ${accountCurrency} conversion rate for ${label}.`,
        missingSpecFields: ['conversionCurrency', 'conversionRate'],
      };
    }
    if (conversionCurrency !== accountCurrency) {
      return {
        ok: false,
        code: 'MISSING_CONVERSION',
        message: `Specification required / calculation unverified: ${label} converts ${profitCurrency} to ${conversionCurrency}, not to the account currency ${accountCurrency}.`,
        missingSpecFields: ['conversionCurrency'],
      };
    }
    try {
      const parsedRate = parseSpecDecimal(
        instrument.conversionRate,
        'conversionRate',
      );
      conversionRate = parsedRate.rational;
      conversionRateText = parsedRate.text;
    } catch {
      return {
        ok: false,
        code: 'MISSING_CONVERSION',
        message: `Specification required / calculation unverified: add a positive conversion rate from ${profitCurrency} to ${accountCurrency} for ${label}.`,
        missingSpecFields: ['conversionRate'],
      };
    }
  }

  const valuePerPriceUnitPerLot = multiplyRationals(
    divideRationals(parsed.tickValue.rational, parsed.tickSize.rational),
    conversionRate,
  );

  return {
    ok: true,
    provider,
    symbol,
    instrumentType: instrument.instrumentType ?? 'other',
    quoteCurrency,
    profitCurrency,
    conversionCurrency:
      profitCurrency === accountCurrency
        ? accountCurrency
        : accountCurrency,
    conversionRate,
    conversionRateText,
    contractSize: parsed.contractSize.rational,
    tickSize: parsed.tickSize.rational,
    tickValue: parsed.tickValue.rational,
    minVolume: parsed.minVolume.rational,
    maxVolume: parsed.maxVolume.rational,
    maxVolumeText: parsed.maxVolume.text,
    volumeStep: parsed.volumeStep.rational,
    volumeStepText: parsed.volumeStep.text,
    volumeDecimals: Math.max(0, countDecimalPlaces(parsed.volumeStep.text) ?? 0),
    pricePrecision,
    valuePerPriceUnitPerLot,
  };
}

function resolveAccount(account) {
  if (account === null || typeof account !== 'object' || Array.isArray(account)) {
    return {
      ok: false,
      message: 'A valid selected account is required for position sizing.',
    };
  }
  if (
    typeof account.currency !== 'string' ||
    !CURRENCY_PATTERN.test(account.currency.trim().toUpperCase())
  ) {
    return {
      ok: false,
      message: 'The selected account has an invalid base currency.',
    };
  }
  try {
    const risk = calculateAccountRisk(account);
    return {
      ok: true,
      currency: account.currency.trim().toUpperCase(),
      closedBalanceCents: account.closedBalanceCents,
      riskBps: account.riskBps,
      riskLimitCents: account.riskLimitCents ?? 0,
      risk,
    };
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof Error && error.message
          ? error.message
          : 'The selected account has invalid risk settings.',
    };
  }
}

function rationalToCents(value) {
  const scaled = roundRationalToScaledInteger(value, 2, { mode: 'halfUp' });
  if (
    scaled > BigInt(Number.MAX_SAFE_INTEGER) ||
    scaled < BigInt(Number.MIN_SAFE_INTEGER)
  ) {
    throw new ValidationError(
      'result',
      'The calculated monetary result is too large to store safely.',
    );
  }
  return Number(scaled);
}

function formatMoneyForMessage(cents, currency) {
  const negative = cents < 0;
  const absolute = Math.abs(cents);
  const whole = Math.floor(absolute / 100);
  const fraction = String(absolute % 100).padStart(2, '0');
  return `${negative ? '-' : ''}${whole}.${fraction} ${currency}`;
}

function emptyValues() {
  return {
    entryPrice: null,
    stopLoss: null,
    takeProfit: null,
    positionSize: null,
    riskAmountCents: null,
    riskPercent: null,
    potentialLossCents: null,
    potentialProfitCents: null,
    riskReward: null,
    stopDistance: null,
    targetDistance: null,
    desiredProfitCents: null,
  };
}

function emptySources() {
  return {
    entryPrice: 'unavailable',
    stopLoss: 'unavailable',
    takeProfit: 'unavailable',
    positionSize: 'unavailable',
    riskAmount: 'unavailable',
    riskPercent: 'unavailable',
    potentialProfit: 'unavailable',
    riskReward: 'unavailable',
    stopDistance: 'unavailable',
    targetDistance: 'unavailable',
  };
}

/**
 * Flexible position calculation engine.
 *
 * The caller supplies the selected account, a verified instrument
 * specification, direction, and any subset of known trade variables. The
 * engine derives every variable that is mathematically determined by the
 * supplied values, rounds volume down to the permitted volume step, and reports
 * missing inputs, conflicts, warnings, and unverified specifications explicitly.
 */
export function calculatePositionPlan(input = {}) {
  const planInput =
    input !== null && typeof input === 'object' && !Array.isArray(input)
      ? input
      : {};
  const errors = [];
  const warnings = [];
  const missing = [];
  const suggestions = [];
  const values = emptyValues();
  const sources = emptySources();

  const addError = (field, message) => {
    errors.push({ field, message });
  };
  const addWarning = (code, message) => {
    warnings.push({ code, message });
  };

  const directionRaw = planInput.direction;
  let direction = null;
  if (typeof directionRaw === 'string') {
    const normalized = directionRaw.trim().toLowerCase();
    if (normalized === 'buy' || normalized === 'sell') {
      direction = normalized;
    }
  }
  if (!direction) {
    addError('direction', 'Choose Buy or Sell.');
  }

  let entryParsed = null;
  let stopParsed = null;
  let targetParsed = null;
  let sizeParsed = null;
  let riskRewardParsed = null;
  let desiredProfitParsed = null;
  let desiredStopParsed = null;
  let riskAmountParsed = null;
  let riskPercentParsed = null;

  const parseField = (callback) => {
    try {
      return callback();
    } catch (error) {
      if (error instanceof ValidationError) {
        addError(error.field, error.message);
        return null;
      }
      throw error;
    }
  };

  entryParsed = parseField(() =>
    parseOptionalDecimal(planInput.entryPrice, 'entryPrice', 'Entry price'),
  );
  stopParsed = parseField(() =>
    parseOptionalDecimal(planInput.stopLoss, 'stopLoss', 'Stop loss'),
  );
  targetParsed = parseField(() =>
    parseOptionalDecimal(planInput.takeProfit, 'takeProfit', 'Take profit'),
  );
  sizeParsed = parseField(() =>
    parseOptionalDecimal(
      planInput.positionSize,
      'positionSize',
      'Position size',
      { maxDecimals: MAX_VOLUME_INPUT_DECIMALS },
    ),
  );
  riskRewardParsed = parseField(() =>
    parseOptionalDecimal(
      planInput.riskReward,
      'riskReward',
      'Risk-to-reward ratio',
      { maxDecimals: MAX_RISK_REWARD_DECIMALS },
    ),
  );
  desiredProfitParsed = parseField(() =>
    parseOptionalMoney(planInput.desiredProfit, 'desiredProfit', 'Desired profit'),
  );
  desiredStopParsed = parseField(() =>
    parseOptionalDecimal(
      planInput.desiredStopDistance,
      'desiredStopDistance',
      'Desired stop distance',
    ),
  );
  riskAmountParsed = parseField(() =>
    parseOptionalMoney(planInput.riskAmount, 'riskAmount', 'Risk amount'),
  );
  riskPercentParsed = parseField(() =>
    parseOptionalPercent(planInput.riskPercent, 'riskPercent', 'Risk percent'),
  );

  if (riskAmountParsed && riskPercentParsed) {
    const accountForPercent = resolveAccount(planInput.account);
    if (accountForPercent.ok) {
      const percentRisk = calculateRisk({
        balanceCents: accountForPercent.closedBalanceCents,
        riskBps: riskPercentParsed.bps,
      });
      if (percentRisk.riskCents !== riskAmountParsed.cents) {
        addError(
          'riskAmount',
          'Risk amount and risk percentage refer to different amounts. Enter one, or make them consistent.',
        );
      }
    }
  }

  const accountResolution = resolveAccount(planInput.account);
  const account = accountResolution.ok ? accountResolution : null;

  if (!accountResolution.ok) {
    addError('account', accountResolution.message);
  }

  if (errors.length > 0) {
    return {
      status: 'invalid',
      direction,
      errors,
      warnings,
      missing,
      suggestions,
      riskBudget: null,
      spec: null,
      values,
      sources,
    };
  }

  const accountCurrency = account.currency;

  // Resolve the effective risk budget from the account and optional overrides.
  let requestedCents = account.risk.riskCents;
  let budgetSource = 'account';
  if (riskAmountParsed) {
    requestedCents = riskAmountParsed.cents;
    budgetSource = 'riskAmount';
  } else if (riskPercentParsed) {
    requestedCents = calculateRisk({
      balanceCents: account.closedBalanceCents,
      riskBps: riskPercentParsed.bps,
    }).riskCents;
    budgetSource = 'riskPercent';
  }

  const accountPermittedCents = account.risk.riskCents;
  const effectiveBudgetCents = Math.min(requestedCents, accountPermittedCents);
  const requestedExceedsAccount = requestedCents > accountPermittedCents;
  let limitedBy;
  if (budgetSource === 'account') {
    limitedBy = account.risk.limitApplied ? 'riskLimit' : 'baseRisk';
  } else if (requestedExceedsAccount) {
    limitedBy = account.risk.limitApplied ? 'riskLimit' : 'baseRisk';
  } else {
    limitedBy = 'explicit';
  }

  const riskBudget = {
    closedBalanceCents: account.closedBalanceCents,
    riskBps: account.riskBps,
    baseRiskCents: calculateRisk({
      balanceCents: account.closedBalanceCents,
      riskBps: account.riskBps,
    }).riskCents,
    accountPermittedCents,
    riskLimitCents: account.risk.riskLimitCents,
    limitApplied: account.risk.limitApplied,
    requestedCents,
    effectiveCents: effectiveBudgetCents,
    source: budgetSource,
    limitedBy,
    requestedExceedsAccount,
  };

  if (requestedExceedsAccount) {
    addWarning(
      'RISK_REQUEST_EXCEEDS_BUDGET',
      `Requested risk ${formatMoneyForMessage(requestedCents, accountCurrency)} exceeds the account permitted budget ${formatMoneyForMessage(accountPermittedCents, accountCurrency)}. Using ${formatMoneyForMessage(effectiveBudgetCents, accountCurrency)}.`,
    );
  }

  const specResolution = resolveInstrument(planInput.instrument, accountCurrency);
  if (!specResolution.ok) {
    return {
      status: 'unverified',
      direction,
      errors,
      warnings: [
        ...warnings,
        {
          code: specResolution.code,
          message: specResolution.message,
          missingSpecFields: specResolution.missingSpecFields,
        },
      ],
      missing,
      suggestions,
      riskBudget,
      spec: planInput.instrument ?? null,
      specIssue: {
        code: specResolution.code,
        message: specResolution.message,
        missingSpecFields: specResolution.missingSpecFields,
      },
      values,
      sources,
    };
  }

  const spec = specResolution;

  // Validate precision and volume alignment once the spec is available.
  for (const [parsed, field, label] of [
    [entryParsed, 'entryPrice', 'Entry price'],
    [stopParsed, 'stopLoss', 'Stop loss'],
    [targetParsed, 'takeProfit', 'Take profit'],
    [desiredStopParsed, 'desiredStopDistance', 'Desired stop distance'],
  ]) {
    if (parsed && parsed.decimals > spec.pricePrecision) {
      addError(
        field,
        `${label} supports at most ${spec.pricePrecision} decimal places for this instrument.`,
      );
    }
  }

  if (sizeParsed) {
    const ratio = divideRationals(sizeParsed.rational, spec.volumeStep);
    if (!isIntegerRational(ratio)) {
      addError(
        'positionSize',
        `Position size must be a multiple of the volume step (${spec.volumeStepText}).`,
      );
    }
  }

  const entry = entryParsed?.rational ?? null;
  let stopLoss = stopParsed?.rational ?? null;
  let takeProfit = targetParsed?.rational ?? null;
  let positionSize = sizeParsed?.rational ?? null;
  const riskRewardInput = riskRewardParsed?.rational ?? null;
  const desiredProfitCents = desiredProfitParsed?.cents ?? null;
  const desiredProfit = desiredProfitParsed?.rational ?? null;
  const desiredStopDistance = desiredStopParsed?.rational ?? null;

  let stopLossSource = stopParsed ? 'input' : 'unavailable';
  let takeProfitSource = targetParsed ? 'input' : 'unavailable';
  let positionSizeSource = sizeParsed ? 'input' : 'unavailable';
  let riskRewardSource = riskRewardParsed ? 'input' : 'unavailable';
  let stopDistanceSource = desiredStopParsed ? 'input' : 'unavailable';
  let targetDistanceSource = 'unavailable';

  if (direction && entry) {
    if (stopLoss) {
      const sideComparison = compareRationals(stopLoss, entry);
      if (sideComparison === 0) {
        addError(
          'stopLoss',
          'Stop loss must be different from the entry price (zero stop distance).',
        );
      } else if (direction === 'buy' && sideComparison > 0) {
        addError(
          'stopLoss',
          'For a Buy, stop loss must be below the entry price.',
        );
      } else if (direction === 'sell' && sideComparison < 0) {
        addError(
          'stopLoss',
          'For a Sell, stop loss must be above the entry price.',
        );
      }
    }

    if (takeProfit) {
      const sideComparison = compareRationals(takeProfit, entry);
      if (sideComparison === 0) {
        addError(
          'takeProfit',
          'Take profit must be different from the entry price (zero target distance).',
        );
      } else if (direction === 'buy' && sideComparison < 0) {
        addError(
          'takeProfit',
          'For a Buy, take profit must be above the entry price.',
        );
      } else if (direction === 'sell' && sideComparison > 0) {
        addError(
          'takeProfit',
          'For a Sell, take profit must be below the entry price.',
        );
      }
    }

    if (stopLoss && desiredStopDistance) {
      const actualDistance = absoluteRational(subtractRationals(entry, stopLoss));
      if (!equalRationals(actualDistance, desiredStopDistance)) {
        addError(
          'desiredStopDistance',
          'Desired stop distance does not match the distance between entry and stop loss.',
        );
      }
    }
  }

  if (errors.length > 0) {
    return {
      status: 'invalid',
      direction,
      errors,
      warnings,
      missing,
      suggestions,
      riskBudget,
      spec,
      values,
      sources,
    };
  }

  const balanceRational = createRational(
    BigInt(account.closedBalanceCents),
    100n,
  );
  const budgetRational = createRational(BigInt(effectiveBudgetCents), 100n);
  const k = spec.valuePerPriceUnitPerLot;
  const pricePrecision = spec.pricePrecision;

  let stopDistance = null;
  let targetDistance = null;
  let stopDistanceComputed = false;
  let targetDistanceComputed = false;
  let stopLossComputed = false;
  let takeProfitComputed = false;
  let rrUsedToDerive = false;
  let desiredProfitUsedToDerive = false;

  const floorDistance = (distance) => {
    const quantized = floorRationalToDecimalPlaces(distance, pricePrecision);
    const changed = !equalRationals(quantized, distance);
    return { quantized, changed };
  };

  const ceilDistance = (distance) => {
    const quantized = ceilRationalToDecimalPlaces(distance, pricePrecision);
    const changed = !equalRationals(quantized, distance);
    return { quantized, changed };
  };

  const priceFromStopDistance = (distance) =>
    direction === 'buy'
      ? subtractRationals(entry, distance)
      : addRationals(entry, distance);

  const priceFromTargetDistance = (distance) =>
    direction === 'buy'
      ? addRationals(entry, distance)
      : subtractRationals(entry, distance);

  if (!entry) {
    missing.push({ field: 'entryPrice', message: 'Enter an entry price.' });
    addWarning(
      'NON_UNIQUE_SOLUTION',
      'These inputs do not determine a unique trade plan. Add entryPrice to complete the calculation.',
    );
    return {
      status: 'incomplete',
      direction,
      errors,
      warnings,
      missing,
      suggestions,
      riskBudget,
      spec,
      values,
      sources,
    };
  }

  values.entryPrice = formatRational(entry, pricePrecision);
  sources.entryPrice = 'input';

  if (stopLoss && entry) {
    stopDistance = absoluteRational(subtractRationals(entry, stopLoss));
    stopDistanceSource = desiredStopParsed ? 'input' : 'calculated';
  } else if (desiredStopDistance) {
    stopDistance = desiredStopDistance;
    stopDistanceSource = 'input';
  }
  if (takeProfit && entry) {
    targetDistance = absoluteRational(subtractRationals(takeProfit, entry));
    targetDistanceSource = 'calculated';
  }

  // With an explicit volume, a desired profit directly fixes the target
  // distance. If a risk-to-reward ratio is also supplied, it fixes the stop
  // distance; otherwise the account risk budget fixes the stop distance later.
  if (!stopDistance && !targetDistance && positionSize && desiredProfit) {
    const rawTarget = divideRationals(
      desiredProfit,
      multiplyRationals(positionSize, k),
    );
    const roundedTarget = ceilDistance(rawTarget);
    targetDistance = roundedTarget.quantized;
    targetDistanceComputed = true;
    desiredProfitUsedToDerive = true;
    if (roundedTarget.changed) {
      addWarning(
        'TARGET_ROUNDED',
        `Take profit rounded away from entry to ${pricePrecision} decimal places to meet the desired profit.`,
      );
    }
    if (riskRewardInput) {
      const rawStop = divideRationals(targetDistance, riskRewardInput);
      const roundedStop = floorDistance(rawStop);
      stopDistance = roundedStop.quantized;
      stopDistanceComputed = true;
      rrUsedToDerive = true;
      if (roundedStop.changed) {
        addWarning(
          'STOP_ROUNDED',
          `Stop loss rounded toward entry to ${pricePrecision} decimal places to respect price precision.`,
        );
      }
    }
  }

  // Apply explicit R:R where one side of the distance pair is already known.
  if (riskRewardInput && stopDistance && !targetDistance) {
    const rawTarget = multiplyRationals(riskRewardInput, stopDistance);
    const rounded = ceilDistance(rawTarget);
    targetDistance = rounded.quantized;
    targetDistanceComputed = true;
    rrUsedToDerive = true;
    if (rounded.changed) {
      addWarning(
        'TARGET_ROUNDED',
        `Take profit rounded away from entry to ${pricePrecision} decimal places.`,
      );
    }
  } else if (riskRewardInput && targetDistance && !stopDistance) {
    const rawStop = divideRationals(targetDistance, riskRewardInput);
    const rounded = floorDistance(rawStop);
    stopDistance = rounded.quantized;
    stopDistanceComputed = true;
    rrUsedToDerive = true;
    if (rounded.changed) {
      addWarning(
        'STOP_ROUNDED',
        `Stop loss rounded toward entry to ${pricePrecision} decimal places to respect price precision.`,
      );
    }
  }

  const maxValidVolume = floorToStep(spec.maxVolume, spec.volumeStep);

  const checkVolumeConstraints = (volume, { calculated }) => {
    if (isZero(volume)) {
      addWarning(
        'VOLUME_BELOW_MINIMUM',
        `Calculated position size is below the minimum volume of ${formatRational(spec.minVolume, spec.volumeDecimals)} lots. Increase the risk budget or reduce the stop distance.`,
      );
      return;
    }
    if (compareRationals(volume, spec.minVolume) < 0) {
      addWarning(
        'VOLUME_BELOW_MINIMUM',
        `${calculated ? 'Calculated' : 'Entered'} position size ${formatRational(volume, spec.volumeDecimals)} is below the minimum volume of ${formatRational(spec.minVolume, spec.volumeDecimals)} lots.`,
      );
    }
    if (compareRationals(volume, spec.maxVolume) > 0) {
      addWarning(
        'VOLUME_ABOVE_MAXIMUM',
        `${calculated ? 'Calculated' : 'Entered'} position size ${formatRational(volume, spec.volumeDecimals)} is above the maximum volume of ${formatRational(spec.maxVolume, spec.volumeDecimals)} lots.`,
      );
    }
  };

  // Size from the effective risk budget when position size is not supplied.
  if (!positionSize && stopDistance) {
    if (isZero(stopDistance)) {
      addError(
        'stopLoss',
        'Stop distance must be greater than zero to calculate position size.',
      );
    } else {
      const exactVolume = divideRationals(
        budgetRational,
        multiplyRationals(stopDistance, k),
      );
      let roundedVolume = floorToStep(exactVolume, spec.volumeStep);
      let cappedAtMaximum = false;
      if (compareRationals(roundedVolume, maxValidVolume) > 0) {
        roundedVolume = maxValidVolume;
        cappedAtMaximum = true;
      }
      const rounded = !equalRationals(roundedVolume, exactVolume);
      positionSize = roundedVolume;
      positionSizeSource = 'calculated';
      if (cappedAtMaximum) {
        addWarning(
          'VOLUME_CAPPED_AT_MAXIMUM',
          `Position size was capped at the maximum volume of ${formatRational(spec.maxVolume, spec.volumeDecimals)} lots.`,
        );
      } else if (rounded) {
        addWarning(
          'VOLUME_ROUNDED',
          `Position size rounded down to the volume step (${spec.volumeStepText}) at ${formatRational(roundedVolume, spec.volumeDecimals)} lots.`,
        );
      }
      checkVolumeConstraints(roundedVolume, { calculated: true });
    }
  } else if (
    !positionSize &&
    targetDistance &&
    desiredProfit &&
    !isZero(targetDistance)
  ) {
    const exactVolume = divideRationals(
      desiredProfit,
      multiplyRationals(targetDistance, k),
    );
    let roundedVolume = floorToStep(exactVolume, spec.volumeStep);
    let cappedAtMaximum = false;
    if (compareRationals(roundedVolume, maxValidVolume) > 0) {
      roundedVolume = maxValidVolume;
      cappedAtMaximum = true;
    }
    const rounded = !equalRationals(roundedVolume, exactVolume);
    positionSize = roundedVolume;
    positionSizeSource = 'calculated';
    desiredProfitUsedToDerive = true;
    if (cappedAtMaximum) {
      addWarning(
        'VOLUME_CAPPED_AT_MAXIMUM',
        `Position size was capped at the maximum volume of ${formatRational(spec.maxVolume, spec.volumeDecimals)} lots.`,
      );
    } else if (rounded) {
      addWarning(
        'VOLUME_ROUNDED',
        `Position size rounded down to the volume step (${spec.volumeStepText}) at ${formatRational(roundedVolume, spec.volumeDecimals)} lots.`,
      );
    }
    checkVolumeConstraints(roundedVolume, { calculated: true });
  }

  // Solve a missing stop distance from the risk budget or R:R.
  if (!stopDistance && positionSize && !isZero(positionSize)) {
    if (riskRewardInput && targetDistance) {
      const rawStop = divideRationals(targetDistance, riskRewardInput);
      const rounded = floorDistance(rawStop);
      stopDistance = rounded.quantized;
      stopDistanceComputed = true;
      rrUsedToDerive = true;
      if (rounded.changed) {
        addWarning(
          'STOP_ROUNDED',
          `Stop loss rounded toward entry to ${pricePrecision} decimal places to respect price precision.`,
        );
      }
    } else {
      const rawStop = divideRationals(
        budgetRational,
        multiplyRationals(positionSize, k),
      );
      const rounded = floorDistance(rawStop);
      stopDistance = rounded.quantized;
      stopDistanceComputed = true;
      if (rounded.changed) {
        addWarning(
          'STOP_ROUNDED',
          `Stop loss rounded toward entry to ${pricePrecision} decimal places to keep risk within the budget.`,
        );
      }
    }
  }

  // Solve a missing target distance from desired profit or R:R.
  if (!targetDistance && stopDistance) {
    if (desiredProfit && positionSize && !isZero(positionSize)) {
      const rawTarget = divideRationals(
        desiredProfit,
        multiplyRationals(positionSize, k),
      );
      const rounded = ceilDistance(rawTarget);
      targetDistance = rounded.quantized;
      targetDistanceComputed = true;
      desiredProfitUsedToDerive = true;
      if (rounded.changed) {
        addWarning(
          'TARGET_ROUNDED',
          `Take profit rounded away from entry to ${pricePrecision} decimal places to meet the desired profit.`,
        );
      }
    } else if (riskRewardInput) {
      const rawTarget = multiplyRationals(riskRewardInput, stopDistance);
      const rounded = ceilDistance(rawTarget);
      targetDistance = rounded.quantized;
      targetDistanceComputed = true;
      rrUsedToDerive = true;
      if (rounded.changed) {
        addWarning(
          'TARGET_ROUNDED',
          `Take profit rounded away from entry to ${pricePrecision} decimal places.`,
        );
      }
    }
  }

  if (!positionSize) {
    missing.push({
      field: 'positionSize',
      message:
        'Enter a position size, or provide a stop loss / desired stop distance so it can be sized from the effective risk budget.',
    });
  }
  if (!stopDistance) {
    missing.push({
      field: 'stopLoss',
      message:
        'Enter a stop loss or desired stop distance, or provide a take profit with a risk-to-reward ratio so it can be calculated.',
    });
  }

  // Derive actual price levels from the solved distances.
  if (stopDistance) {
    if (isZero(stopDistance)) {
      addError(
        'stopLoss',
        'Stop distance is smaller than the instrument price precision.',
      );
    } else if (!stopLoss) {
      stopLoss = priceFromStopDistance(stopDistance);
      stopLossSource = 'calculated';
      stopLossComputed = true;
    }
  }

  if (targetDistance && !takeProfit) {
    takeProfit = priceFromTargetDistance(targetDistance);
    takeProfitSource = 'calculated';
    takeProfitComputed = true;
  }

  if (stopLoss && entry) {
    if (compareRationals(stopLoss, createRational(0n, 1n)) <= 0) {
      addError(
        'stopLoss',
        'Calculated stop loss must be greater than zero.',
      );
    } else if (direction === 'buy' && compareRationals(stopLoss, entry) >= 0) {
      addError('stopLoss', 'For a Buy, stop loss must be below the entry price.');
    } else if (
      direction === 'sell' &&
      compareRationals(stopLoss, entry) <= 0
    ) {
      addError('stopLoss', 'For a Sell, stop loss must be above the entry price.');
    }
  }

  if (takeProfit && entry) {
    if (compareRationals(takeProfit, createRational(0n, 1n)) <= 0) {
      addError(
        'takeProfit',
        'Calculated take profit must be greater than zero.',
      );
    } else if (
      direction === 'buy' &&
      compareRationals(takeProfit, entry) <= 0
    ) {
      addError(
        'takeProfit',
        'For a Buy, take profit must be above the entry price.',
      );
    } else if (
      direction === 'sell' &&
      compareRationals(takeProfit, entry) >= 0
    ) {
      addError(
        'takeProfit',
        'For a Sell, take profit must be below the entry price.',
      );
    }
  }

  if (errors.length > 0) {
    return {
      status: 'invalid',
      direction,
      errors,
      warnings,
      missing,
      suggestions,
      riskBudget,
      spec,
      values,
      sources,
    };
  }

  // Recompute distances from the final rounded prices so all outputs agree.
  if (stopLoss && entry) {
    stopDistance = absoluteRational(subtractRationals(entry, stopLoss));
    if (!desiredStopParsed) {
      stopDistanceSource = 'calculated';
    }
  }
  if (takeProfit && entry) {
    targetDistance = absoluteRational(subtractRationals(takeProfit, entry));
    targetDistanceSource = 'calculated';
  }

  // Evaluate the minimum tradable volume before deriving the final risk status.
  // A calculated volume that rounds down to zero (or below the instrument
  // minimum) is not a safe trade; its actual minimum-position risk must be
  // compared with the effective budget.
  const volumeBelowMinimum =
    Boolean(positionSize) &&
    compareRationals(positionSize, spec.minVolume) < 0;
  const calculatedVolumeBelowMinimum =
    positionSizeSource === 'calculated' && volumeBelowMinimum;

  let minimumVolumeRisk = null;
  if (stopDistance && !isZero(stopDistance)) {
    const minRiskRational = multiplyRationals(
      multiplyRationals(spec.minVolume, stopDistance),
      k,
    );
    const minRiskPercent =
      account.closedBalanceCents > 0
        ? formatRationalCompact(
            divideRationals(
              multiplyRationals(minRiskRational, createRational(100n, 1n)),
              balanceRational,
            ),
            4,
            2,
          )
        : null;
    const permittedRiskPercent =
      account.closedBalanceCents > 0
        ? formatRationalCompact(
            divideRationals(
              multiplyRationals(budgetRational, createRational(100n, 1n)),
              balanceRational,
            ),
            4,
            2,
          )
        : null;
    minimumVolumeRisk = {
      minVolume: formatRational(spec.minVolume, spec.volumeDecimals),
      minPotentialLossCents: rationalToCents(minRiskRational),
      minRiskPercent,
      permittedCents: effectiveBudgetCents,
      permittedRiskPercent,
      exceedsBudget: compareRationals(minRiskRational, budgetRational) > 0,
    };
  }

  if (positionSize) {
    if (positionSizeSource === 'input') {
      checkVolumeConstraints(positionSize, { calculated: false });
    }
    if (stopLossComputed && stopDistanceComputed) {
      // Already reported when the distance was rounded.
    }
  }

  // Validate over-specified target constraints for conflicts.
  if (riskRewardInput && stopDistance && targetDistance) {
    const actualRatio = divideRationals(targetDistance, stopDistance);
    if (!rrUsedToDerive) {
      if (!equalRationals(actualRatio, riskRewardInput)) {
        addError(
          'riskReward',
          'Risk-to-reward ratio does not match the entry, stop loss, and take profit distances.',
        );
      }
    } else if (!equalRationals(actualRatio, riskRewardInput)) {
      addWarning(
        'RISK_REWARD_ROUNDED',
        `Rounded prices produce a risk-to-reward ratio of ${formatRationalCompact(actualRatio, 4, 2)} instead of ${formatRationalCompact(riskRewardInput, 4, 2)}.`,
      );
    }
  }

  let riskRational = null;
  let profitRational = null;
  if (positionSize && stopDistance) {
    riskRational = multiplyRationals(
      multiplyRationals(positionSize, stopDistance),
      k,
    );
  }
  if (positionSize && targetDistance) {
    profitRational = multiplyRationals(
      multiplyRationals(positionSize, targetDistance),
      k,
    );
  }

  if (desiredProfit && positionSize && targetDistance) {
    const actualProfitCents = rationalToCents(profitRational);
    if (actualProfitCents !== desiredProfitCents) {
      if (!desiredProfitUsedToDerive) {
        addError(
          'desiredProfit',
          'Desired profit does not match the potential profit at the given take profit and position size.',
        );
      } else {
        addWarning(
          'PROFIT_DIFFERS_FROM_DESIRED',
          `Rounded prices or volume produce a potential profit of ${formatMoneyForMessage(actualProfitCents, accountCurrency)} instead of ${formatMoneyForMessage(desiredProfitCents, accountCurrency)}.`,
        );
      }
    }
  }

  if (errors.length > 0) {
    return {
      status: 'invalid',
      direction,
      errors,
      warnings,
      missing,
      suggestions,
      riskBudget,
      spec,
      values,
      sources,
    };
  }

  if (riskRational) {
    const riskCents = rationalToCents(riskRational);
    values.riskAmountCents = riskCents;
    values.potentialLossCents = riskCents;
    values.stopDistance = formatRational(stopDistance, pricePrecision);
    values.stopLoss = formatRational(stopLoss, pricePrecision);
    sources.riskAmount = 'calculated';
    sources.stopDistance = stopDistanceSource;
    sources.stopLoss = stopLossSource;

    if (compareRationals(riskRational, budgetRational) > 0) {
      addWarning(
        'RISK_EXCEEDS_BUDGET',
        `Calculated risk ${formatMoneyForMessage(riskCents, accountCurrency)} exceeds the effective risk budget of ${formatMoneyForMessage(effectiveBudgetCents, accountCurrency)}.`,
      );
    }

    if (account.closedBalanceCents > 0) {
      const riskPercentValue = divideRationals(
        multiplyRationals(riskRational, createRational(100n, 1n)),
        balanceRational,
      );
      values.riskPercent = formatRationalCompact(riskPercentValue, 4, 2);
      sources.riskPercent = 'calculated';
    }
  }

  if (profitRational) {
    const profitCents = rationalToCents(profitRational);
    values.potentialProfitCents = profitCents;
    values.targetDistance = formatRational(targetDistance, pricePrecision);
    values.takeProfit = formatRational(takeProfit, pricePrecision);
    sources.potentialProfit = 'calculated';
    sources.targetDistance = targetDistanceSource;
    sources.takeProfit = takeProfitSource;

    if (stopDistance && !isZero(stopDistance)) {
      const ratio = divideRationals(targetDistance, stopDistance);
      values.riskReward = formatRationalCompact(ratio, 4, 2);
      sources.riskReward =
        riskRewardInput && equalRationals(ratio, riskRewardInput)
          ? 'input'
          : 'calculated';
    }
  }

  if (positionSize) {
    values.positionSize = formatRational(positionSize, spec.volumeDecimals);
    sources.positionSize = positionSizeSource;
  }
  if (desiredProfitCents !== null) {
    values.desiredProfitCents = desiredProfitCents;
  }
  if (stopLoss) {
    values.stopLoss = formatRational(stopLoss, pricePrecision);
    sources.stopLoss = stopLossSource;
  }
  if (takeProfit) {
    values.takeProfit = formatRational(takeProfit, pricePrecision);
    sources.takeProfit = takeProfitSource;
  }
  if (stopDistance) {
    values.stopDistance = formatRational(stopDistance, pricePrecision);
    sources.stopDistance = stopDistanceSource;
  }
  if (targetDistance) {
    values.targetDistance = formatRational(targetDistance, pricePrecision);
    sources.targetDistance = targetDistanceSource;
  }

  if (!targetDistance) {
    suggestions.push({
      field: 'takeProfit',
      message:
        'Enter a take profit, desired profit, or risk-to-reward ratio to calculate the target.',
    });
  }

  if (missing.length > 0) {
    addWarning(
      'NON_UNIQUE_SOLUTION',
      `These inputs do not determine a unique trade plan. Add ${missing
        .map((item) => item.field)
        .join(', ')} to complete the calculation.`,
    );
  }

  for (const field of [
    'stopLoss',
    'takeProfit',
    'positionSize',
    'riskAmount',
    'riskPercent',
    'potentialProfit',
    'riskReward',
    'stopDistance',
    'targetDistance',
  ]) {
    if (values[field === 'riskAmount' ? 'riskAmountCents' : field === 'potentialProfit' ? 'potentialProfitCents' : field] === null) {
      sources[field] = 'unavailable';
    }
  }

  const status = missing.length > 0 ? 'incomplete' : 'ok';

  const instrument = planInput.instrument ?? null;
  return {
    status,
    direction,
    errors,
    warnings,
    missing,
    suggestions,
    riskBudget,
    minimumVolumeRisk,
    volumeBelowMinimum,
    calculatedVolumeBelowMinimum,
    spec: {
      id: instrument?.id ?? null,
      provider: spec.provider,
      symbol: spec.symbol,
      instrumentType: spec.instrumentType,
      quoteCurrency: spec.quoteCurrency,
      profitCurrency: spec.profitCurrency,
      conversionRate: spec.conversionRateText,
      contractSize: instrument?.contractSize ?? null,
      tickSize: instrument?.tickSize ?? null,
      tickValue: instrument?.tickValue ?? null,
      minVolume: instrument?.minVolume ?? null,
      maxVolume: instrument?.maxVolume ?? null,
      volumeStep: instrument?.volumeStep ?? null,
      pricePrecision: spec.pricePrecision,
    },
    values,
    sources,
  };
}
