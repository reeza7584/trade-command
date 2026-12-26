import { ValidationError } from '../calculations/errors.js';
import {
  MAX_RISK_BPS,
  parseMoneyToCents,
  parsePercentToBps,
} from '../calculations/money.js';

/**
 * Legacy identifier kept only for reading existing databases and default
 * arguments in storage helpers. Fresh installs never seed an account with it.
 */
export const PRIMARY_ACCOUNT_ID = 'primary';

export const ACCOUNT_TYPES = Object.freeze(['Prop', 'Personal', 'Other']);

function requireObject(input) {
  if (input === null || typeof input !== 'object' || Array.isArray(input)) {
    throw new ValidationError(
      'account',
      'Account details are required to save an account.',
    );
  }
}

function parseName(value) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new ValidationError('name', 'Enter an account name.');
  }
  const name = value.trim();
  if (name.length > 80) {
    throw new ValidationError('name', 'Account name must be 80 characters or fewer.');
  }
  return name;
}

export function normalizeAccountType(value) {
  if (typeof value !== 'string') {
    return null;
  }
  const normalized = value.trim().toLowerCase();
  if (normalized === 'prop') {
    return 'Prop';
  }
  if (normalized === 'personal') {
    return 'Personal';
  }
  if (normalized === 'other') {
    return 'Other';
  }
  return null;
}

function parseAccountType(value, { fallbackType } = {}) {
  const fromValue = normalizeAccountType(value);
  if (fromValue) {
    return fromValue;
  }
  if (value === undefined && fallbackType !== undefined) {
    return inferAccountType(fallbackType);
  }
  throw new ValidationError(
    'accountType',
    'Account type must be Prop, Personal, or Other.',
  );
}

export function inferAccountType(type) {
  const normalized = normalizeAccountType(type);
  if (normalized) {
    return normalized;
  }
  if (typeof type === 'string' && /prop|challenge|two-step|funded/i.test(type)) {
    return 'Prop';
  }
  return 'Other';
}

function parseCurrency(value) {
  if (typeof value !== 'string') {
    throw new ValidationError('currency', 'Enter a 3-letter currency code.');
  }
  const currency = value.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) {
    throw new ValidationError(
      'currency',
      'Use a 3-letter currency code such as USD, EUR, or GBP.',
    );
  }
  return currency;
}

function parseNonNegativeMoney(value, field, label) {
  if (typeof value !== 'string') {
    throw new ValidationError(
      field,
      `${label} must be entered as a decimal string (for example 1000.00).`,
    );
  }
  try {
    return parseMoneyToCents(value);
  } catch (error) {
    if (error instanceof ValidationError) {
      throw new ValidationError(field, `${label}: ${error.message}`);
    }
    throw error;
  }
}

function parseOptionalLimit(value, field, label) {
  if (value === undefined || value === null) {
    return 0;
  }
  if (typeof value === 'string' && value.trim().length === 0) {
    return 0;
  }
  if (typeof value === 'number') {
    if (!Number.isSafeInteger(value) || value < 0) {
      throw new ValidationError(
        field,
        `${label} must be a non-negative amount with at most 2 decimal places.`,
      );
    }
    return value;
  }
  return parseNonNegativeMoney(value, field, label);
}

function parseRiskBps(value) {
  if (typeof value === 'number') {
    if (!Number.isSafeInteger(value) || value < 1 || value > MAX_RISK_BPS) {
      throw new ValidationError(
        'riskPercent',
        `Risk per trade must be between 0.01% and 100%.`,
      );
    }
    return value;
  }
  if (typeof value !== 'string') {
    throw new ValidationError(
      'riskPercent',
      'Risk percentage must be entered as a decimal string (for example 0.5).',
    );
  }
  try {
    return parsePercentToBps(value);
  } catch (error) {
    if (error instanceof ValidationError) {
      throw new ValidationError('riskPercent', error.message);
    }
    throw error;
  }
}

function parseInitialBalanceCents(input) {
  if (input.initialBalance !== undefined) {
    return parseNonNegativeMoney(
      input.initialBalance,
      'initialBalance',
      'Initial balance',
    );
  }
  if (input.initialBalanceCents !== undefined) {
    if (
      typeof input.initialBalanceCents !== 'number' ||
      !Number.isSafeInteger(input.initialBalanceCents) ||
      input.initialBalanceCents < 0
    ) {
      throw new ValidationError(
        'initialBalance',
        'Initial balance must be a safe, non-negative integer number of cents.',
      );
    }
    return input.initialBalanceCents;
  }
  throw new ValidationError(
    'initialBalance',
    'Enter an initial balance (for example 10000.00).',
  );
}

/**
 * Validates and normalizes input for creating a new account.
 */
export function validateNewAccountInput(input) {
  requireObject(input);

  const name = parseName(input.name);
  const accountType = parseAccountType(
    input.accountType ?? input.type,
    { fallbackType: input.type },
  );
  const currency =
    input.currency === undefined || input.currency === null
      ? 'USD'
      : parseCurrency(input.currency);
  const initialBalanceCents = parseInitialBalanceCents(input);
  const riskBps =
    input.riskPercent !== undefined
      ? parseRiskBps(input.riskPercent)
      : input.riskBps !== undefined
        ? parseRiskBps(input.riskBps)
        : parseRiskBps('');
  const riskLimitCents = parseOptionalLimit(
    input.riskLimit ?? input.riskLimitCents,
    'riskLimit',
    'Risk limit',
  );
  const drawdownLimitCents = parseOptionalLimit(
    input.drawdownLimit ?? input.drawdownLimitCents,
    'drawdownLimit',
    'Drawdown limit',
  );

  return {
    name,
    type: accountType,
    accountType,
    currency,
    initialBalanceCents,
    closedBalanceCents: initialBalanceCents,
    peakBalanceCents: initialBalanceCents,
    riskBps,
    riskLimitCents,
    drawdownLimitCents,
  };
}

/**
 * Validates settings edits for an existing account. Balance fields are never
 * editable here; balances change only through trades and ledger events.
 */
export function validateAccountSettingsInput(input, existing = {}) {
  requireObject(input);

  if (input.initialBalance !== undefined) {
    throw new ValidationError(
      'initialBalance',
      'Initial balance cannot be changed after the account is created.',
    );
  }
  if (
    input.closedBalanceCents !== undefined ||
    input.initialBalanceCents !== undefined
  ) {
    throw new ValidationError(
      'closedBalanceCents',
      'Balances can only change through trades or ledger events.',
    );
  }

  const name = parseName(input.name !== undefined ? input.name : existing.name);
  const accountType = parseAccountType(
    input.accountType !== undefined ? input.accountType : existing.accountType,
    { fallbackType: input.accountType ?? existing.accountType ?? existing.type },
  );
  const currency = parseCurrency(
    input.currency !== undefined ? input.currency : existing.currency,
  );
  const riskBps =
    input.riskPercent !== undefined
      ? parseRiskBps(input.riskPercent)
      : input.riskBps !== undefined
        ? parseRiskBps(input.riskBps)
        : parseRiskBps(existing.riskBps);
  const riskLimitCents =
    input.riskLimit !== undefined || input.riskLimitCents !== undefined
      ? parseOptionalLimit(
          input.riskLimit ?? input.riskLimitCents,
          'riskLimit',
          'Risk limit',
        )
      : parseOptionalLimit(existing.riskLimitCents, 'riskLimit', 'Risk limit');
  const drawdownLimitCents =
    input.drawdownLimit !== undefined || input.drawdownLimitCents !== undefined
      ? parseOptionalLimit(
          input.drawdownLimit ?? input.drawdownLimitCents,
          'drawdownLimit',
          'Drawdown limit',
        )
      : parseOptionalLimit(
          existing.drawdownLimitCents,
          'drawdownLimit',
          'Drawdown limit',
        );

  return {
    name,
    accountType,
    currency,
    riskBps,
    riskLimitCents,
    drawdownLimitCents,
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

let accountSequence = 0;

export function createAccountId(now = new Date()) {
  const timestamp = now instanceof Date ? now : new Date(now);
  if (Number.isNaN(timestamp.getTime())) {
    throw new TypeError('A valid date is required to create an account id.');
  }

  accountSequence = (accountSequence + 1) % 1_000_000;
  return `account-${String(timestamp.getTime()).padStart(13, '0')}-${String(accountSequence).padStart(6, '0')}-${randomToken()}`;
}
