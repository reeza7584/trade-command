import { ValidationError } from '../calculations/errors.js';
import {
  compareRationals,
  isZero,
  parseDecimalString,
} from '../calculations/decimal.js';

export const INSTRUMENT_TYPES = Object.freeze([
  'forex',
  'metal',
  'index',
  'crypto',
  'other',
]);

export const VERIFICATION_STATUSES = Object.freeze(['unverified', 'verified']);

const SYMBOL_PATTERN = /^[A-Z0-9][A-Z0-9._/-]{0,23}$/;
const CURRENCY_PATTERN = /^[A-Z]{3}$/;
const MAX_DECIMAL_PLACES = 12;

function requireObject(input) {
  if (input === null || typeof input !== 'object' || Array.isArray(input)) {
    throw new ValidationError(
      'instrument',
      'Instrument specification details are required.',
    );
  }
}

function requireText(value, field, message, maxLength) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new ValidationError(field, message);
  }
  const text = value.trim();
  if (text.length > maxLength) {
    throw new ValidationError(
      field,
      `Keep this field to ${maxLength} characters or fewer.`,
    );
  }
  return text;
}

function parseSymbol(value) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new ValidationError('symbol', 'Enter an instrument symbol (for example XAUUSD).');
  }
  const symbol = value.trim().toUpperCase();
  if (!SYMBOL_PATTERN.test(symbol)) {
    throw new ValidationError(
      'symbol',
      'Use 1–24 characters: letters, digits, ".", "_", "/" or "-".',
    );
  }
  return symbol;
}

function parseInstrumentType(value) {
  if (typeof value !== 'string') {
    throw new ValidationError(
      'instrumentType',
      'Choose Forex, Metal, Index, Crypto, or Other.',
    );
  }
  const normalized = value.trim().toLowerCase();
  if (!INSTRUMENT_TYPES.includes(normalized)) {
    throw new ValidationError(
      'instrumentType',
      'Choose Forex, Metal, Index, Crypto, or Other.',
    );
  }
  return normalized;
}

function parseCurrency(value, field, label) {
  if (typeof value !== 'string') {
    throw new ValidationError(field, `Enter a 3-letter ${label} code.`);
  }
  const currency = value.trim().toUpperCase();
  if (!CURRENCY_PATTERN.test(currency)) {
    throw new ValidationError(
      field,
      `Use a 3-letter ${label} code such as USD, EUR, or JPY.`,
    );
  }
  return currency;
}

function parseOptionalCurrency(value, field, label) {
  if (value === undefined || value === null) {
    return '';
  }
  if (typeof value !== 'string') {
    throw new ValidationError(field, `Enter a 3-letter ${label} code.`);
  }
  if (value.trim().length === 0) {
    return '';
  }
  return parseCurrency(value, field, label);
}

function parsePositiveDecimal(value, field, label) {
  if (value === undefined || value === null) {
    throw new ValidationError(field, `Enter ${label.toLowerCase()}.`);
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value <= 0) {
      throw new ValidationError(field, `${label} must be greater than zero.`);
    }
  }
  let rational;
  try {
    rational = parseDecimalString(String(value), field, {
      allowNegative: false,
      allowZero: false,
    });
  } catch (error) {
    if (error instanceof ValidationError) {
      throw new ValidationError(
        field,
        `${label} must be a positive decimal number (for example 0.01).`,
      );
    }
    throw error;
  }
  if (isZero(rational)) {
    throw new ValidationError(field, `${label} must be greater than zero.`);
  }
  const text = String(value).trim();
  const fraction = text.includes('.') ? text.split('.')[1] : '';
  if (fraction.length > MAX_DECIMAL_PLACES) {
    throw new ValidationError(
      field,
      `${label} supports at most ${MAX_DECIMAL_PLACES} decimal places.`,
    );
  }
  return { rational, text };
}

function parseOptionalPositiveDecimal(value, field, label) {
  if (value === undefined || value === null) {
    return null;
  }
  if (typeof value === 'string' && value.trim().length === 0) {
    return null;
  }
  return parsePositiveDecimal(value, field, label);
}

function parsePricePrecision(value) {
  let precision = value;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!/^\d+$/.test(trimmed)) {
      throw new ValidationError(
        'pricePrecision',
        'Price precision must be a whole number between 0 and 12.',
      );
    }
    precision = Number(trimmed);
  }
  if (
    typeof precision !== 'number' ||
    !Number.isInteger(precision) ||
    precision < 0 ||
    precision > 12
  ) {
    throw new ValidationError(
      'pricePrecision',
      'Price precision must be a whole number between 0 and 12.',
    );
  }
  return precision;
}

function parseVerificationStatus(value) {
  if (value === undefined || value === null || value === '') {
    return 'unverified';
  }
  if (typeof value !== 'string') {
    throw new ValidationError(
      'verificationStatus',
      'Verification status must be Unverified or Verified.',
    );
  }
  const normalized = value.trim().toLowerCase();
  if (!VERIFICATION_STATUSES.includes(normalized)) {
    throw new ValidationError(
      'verificationStatus',
      'Verification status must be Unverified or Verified.',
    );
  }
  return normalized;
}

/**
 * Validates an instrument specification. No default contract values are
 * invented: every economic field must be explicitly supplied by the user.
 */
export function validateInstrumentSpecInput(input) {
  requireObject(input);

  const provider = requireText(
    input.provider,
    'provider',
    'Enter the broker or data provider for this specification.',
    80,
  );
  const symbol = parseSymbol(input.symbol);
  const instrumentType = parseInstrumentType(input.instrumentType);
  const contractSize = parsePositiveDecimal(
    input.contractSize,
    'contractSize',
    'Contract size',
  );
  const tickSize = parsePositiveDecimal(
    input.tickSize,
    'tickSize',
    'Tick size',
  );
  const tickValue = parsePositiveDecimal(
    input.tickValue,
    'tickValue',
    'Tick value',
  );
  const quoteCurrency = parseCurrency(
    input.quoteCurrency,
    'quoteCurrency',
    'quote currency',
  );
  const profitCurrency = parseCurrency(
    input.profitCurrency,
    'profitCurrency',
    'profit currency',
  );
  const conversionCurrency = parseOptionalCurrency(
    input.conversionCurrency,
    'conversionCurrency',
    'conversion currency',
  );
  const conversionRate = parseOptionalPositiveDecimal(
    input.conversionRate,
    'conversionRate',
    'Conversion rate',
  );

  if ((conversionCurrency === '') !== (conversionRate === null)) {
    throw new ValidationError(
      conversionCurrency === '' ? 'conversionCurrency' : 'conversionRate',
      'Enter both a conversion currency and a positive conversion rate, or leave both blank.',
    );
  }

  const minVolume = parsePositiveDecimal(
    input.minVolume,
    'minVolume',
    'Minimum volume',
  );
  const maxVolume = parsePositiveDecimal(
    input.maxVolume,
    'maxVolume',
    'Maximum volume',
  );
  const volumeStep = parsePositiveDecimal(
    input.volumeStep,
    'volumeStep',
    'Volume step',
  );
  if (compareRationals(minVolume.rational, maxVolume.rational) > 0) {
    throw new ValidationError(
      'minVolume',
      'Minimum volume cannot be greater than maximum volume.',
    );
  }
  if (compareRationals(volumeStep.rational, maxVolume.rational) > 0) {
    throw new ValidationError(
      'volumeStep',
      'Volume step cannot be greater than maximum volume.',
    );
  }

  const pricePrecision = parsePricePrecision(input.pricePrecision);
  const source = requireText(
    input.source,
    'source',
    'Enter where this specification came from (for example broker contract page).',
    240,
  );
  const verificationStatus = parseVerificationStatus(input.verificationStatus);
  const notes =
    typeof input.notes === 'string'
      ? input.notes.trim().slice(0, 500)
      : '';

  return {
    provider,
    symbol,
    instrumentType,
    contractSize: contractSize.text,
    tickSize: tickSize.text,
    tickValue: tickValue.text,
    quoteCurrency,
    profitCurrency,
    conversionCurrency,
    conversionRate: conversionRate === null ? '' : conversionRate.text,
    minVolume: minVolume.text,
    maxVolume: maxVolume.text,
    volumeStep: volumeStep.text,
    pricePrecision,
    source,
    verificationStatus,
    notes,
  };
}

function randomToken() {
  if (
    typeof globalThis.crypto !== 'undefined' &&
    typeof globalThis.crypto.randomUUID === 'function'
  ) {
    return globalThis.crypto.randomUUID();
  }

  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

let instrumentSequence = 0;

export function createInstrumentId(now = new Date()) {
  const timestamp = now instanceof Date ? now : new Date(now);
  if (Number.isNaN(timestamp.getTime())) {
    throw new TypeError('A valid date is required to create an instrument id.');
  }

  instrumentSequence = (instrumentSequence + 1) % 1_000_000;
  return `instrument-${String(timestamp.getTime()).padStart(13, '0')}-${String(instrumentSequence).padStart(6, '0')}-${randomToken()}`;
}

export function decimalPlacesOfString(value) {
  if (typeof value !== 'string') {
    return 0;
  }
  const match = /^\d+(?:\.(\d+))?$/.exec(value.trim());
  return match?.[1]?.length ?? 0;
}
