import { ValidationError } from '../calculations/errors.js';
import { parseMoneyToCents } from '../calculations/money.js';

export const LEDGER_ENTRY_TYPES = Object.freeze([
  'initial_balance',
  'trade_pnl',
  'deposit',
  'withdrawal',
  'adjustment',
]);

export const BALANCE_EVENT_TYPES = Object.freeze([
  'deposit',
  'withdrawal',
  'adjustment',
]);

function requireObject(input) {
  if (input === null || typeof input !== 'object' || Array.isArray(input)) {
    throw new ValidationError(
      'event',
      'Balance event details are required.',
    );
  }
}

function parseReason(value, { required }) {
  if (value === undefined || value === null) {
    if (required) {
      throw new ValidationError(
        'reason',
        'A reason is required for a manual balance adjustment.',
      );
    }
    return '';
  }
  if (typeof value !== 'string') {
    throw new ValidationError('reason', 'Reason must be text.');
  }
  const reason = value.trim();
  if (required && reason.length === 0) {
    throw new ValidationError(
      'reason',
      'A reason is required for a manual balance adjustment.',
    );
  }
  if (reason.length > 240) {
    throw new ValidationError('reason', 'Reason must be 240 characters or fewer.');
  }
  return reason;
}

function parseEventAmountCents(input, type) {
  const allowNegative = type === 'adjustment';

  if (input.amount !== undefined) {
    if (typeof input.amount !== 'string') {
      throw new ValidationError(
        'amount',
        'Amount must be entered as a decimal string (for example 100.00).',
      );
    }
    try {
      return parseMoneyToCents(input.amount, { allowNegative });
    } catch (error) {
      if (error instanceof ValidationError) {
        throw new ValidationError('amount', error.message);
      }
      throw error;
    }
  }

  if (input.amountCents !== undefined) {
    if (
      typeof input.amountCents !== 'number' ||
      !Number.isSafeInteger(input.amountCents)
    ) {
      throw new ValidationError(
        'amount',
        'Amount must be a safe integer number of cents.',
      );
    }
    if (input.amountCents < 0 && !allowNegative) {
      throw new ValidationError('amount', 'Amount cannot be negative.');
    }
    return input.amountCents;
  }

  throw new ValidationError('amount', 'Enter an amount.');
}

/**
 * Validates a deposit, withdrawal, or manual adjustment event and returns the
 * signed ledger amount (withdrawals are stored as negative amounts).
 */
export function validateBalanceEventInput(input) {
  requireObject(input);

  if (typeof input.type !== 'string') {
    throw new ValidationError(
      'type',
      'Choose Deposit, Withdrawal, or Manual adjustment.',
    );
  }
  const type = input.type.trim().toLowerCase();
  if (!BALANCE_EVENT_TYPES.includes(type)) {
    throw new ValidationError(
      'type',
      'Choose Deposit, Withdrawal, or Manual adjustment.',
    );
  }

  const parsedAmountCents = parseEventAmountCents(input, type);
  if (type === 'deposit' || type === 'withdrawal') {
    if (parsedAmountCents <= 0) {
      throw new ValidationError('amount', 'Amount must be greater than zero.');
    }
  } else if (parsedAmountCents === 0) {
    throw new ValidationError(
      'amount',
      'A manual adjustment must change the balance.',
    );
  }

  const signedAmountCents =
    type === 'withdrawal' ? -parsedAmountCents : parsedAmountCents;
  const reason = parseReason(input.reason, {
    required: type === 'adjustment',
  });

  return {
    type,
    amountCents: signedAmountCents,
    reason,
  };
}

function normalizeZero(value) {
  return value === 0 ? 0 : value;
}

export function createLedgerEntry({
  id,
  accountId,
  type,
  amountCents,
  balanceAfterCents,
  occurredAt,
  createdAt,
  tradeId,
  tradeDate,
  operation,
  reason,
}) {
  const entry = {
    id,
    accountId,
    type,
    amountCents: normalizeZero(amountCents),
    balanceAfterCents,
    occurredAt,
    createdAt,
  };

  if (tradeId !== undefined) {
    entry.tradeId = tradeId;
  }
  if (tradeDate !== undefined) {
    entry.tradeDate = tradeDate;
  }
  if (operation !== undefined) {
    entry.operation = operation;
  }
  if (typeof reason === 'string' && reason.trim().length > 0) {
    entry.reason = reason.trim();
  }

  return entry;
}

export function createInitialLedgerEntry(account) {
  return createLedgerEntry({
    id: `ledger-initial-${account.id}`,
    accountId: account.id,
    type: 'initial_balance',
    amountCents: account.initialBalanceCents,
    balanceAfterCents: account.initialBalanceCents,
    occurredAt: account.createdAt,
    createdAt: account.createdAt,
  });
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

let ledgerSequence = 0;

export function createLedgerId(now = new Date()) {
  const timestamp = now instanceof Date ? now : new Date(now);
  if (Number.isNaN(timestamp.getTime())) {
    throw new TypeError('A valid date is required to create a ledger id.');
  }

  ledgerSequence = (ledgerSequence + 1) % 1_000_000;
  return `ledger-${String(timestamp.getTime()).padStart(13, '0')}-${String(ledgerSequence).padStart(6, '0')}-${randomToken()}`;
}
