import { ValidationError } from '../calculations/errors.js';
import { parseMoneyToCents } from '../calculations/money.js';

export const TRADE_DIRECTIONS = Object.freeze(['buy', 'sell']);
export const TRADE_RESULTS = Object.freeze(['win', 'loss', 'breakeven']);

const SYMBOL_PATTERN = /^[A-Z0-9][A-Z0-9._/-]{0,23}$/;
const PRICE_PATTERN = /^\d+(?:\.\d{1,10})?$/;
const DATE_KEY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const PRICE_SCALE_DIGITS = 10;

function requireObject(input) {
  if (input === null || typeof input !== 'object' || Array.isArray(input)) {
    throw new ValidationError(
      'trade',
      'Trade details are required to register a trade.',
    );
  }
}

function requireString(value, field, message) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new ValidationError(field, message);
  }
  return value.trim();
}

function parseSymbol(value) {
  const symbol = requireString(
    value,
    'symbol',
    'Enter a symbol (for example EURUSD, EUR/USD, or XAUUSD).',
  ).toUpperCase();

  if (!SYMBOL_PATTERN.test(symbol)) {
    throw new ValidationError(
      'symbol',
      'Use 1–24 characters: letters, digits, ".", "_", "/" or "-".',
    );
  }

  return symbol;
}

function parseDirection(value) {
  if (typeof value !== 'string') {
    throw new ValidationError('direction', 'Choose Buy or Sell.');
  }

  const direction = value.trim().toLowerCase();
  if (!TRADE_DIRECTIONS.includes(direction)) {
    throw new ValidationError('direction', 'Direction must be Buy or Sell.');
  }

  return direction;
}

function parsePrice(value, field, label) {
  if (typeof value !== 'string') {
    throw new ValidationError(
      field,
      `${label} must be entered as a decimal string (for example 1.0850).`,
    );
  }

  const price = value.trim();
  if (price.length === 0) {
    throw new ValidationError(field, `Enter ${label.toLowerCase()}.`);
  }

  if (!PRICE_PATTERN.test(price)) {
    throw new ValidationError(
      field,
      `${label} must be a positive number with up to 10 decimal places.`,
    );
  }

  if (!/[1-9]/.test(price)) {
    throw new ValidationError(field, `${label} must be greater than zero.`);
  }

  return price;
}

function priceToScaledInteger(price) {
  const [whole, fraction = ''] = price.split('.');
  const normalizedWhole = whole.replace(/^0+(?=\d)/, '');
  const paddedFraction = fraction.padEnd(PRICE_SCALE_DIGITS, '0');
  return BigInt(`${normalizedWhole}${paddedFraction}`);
}

function comparePrices(first, second) {
  const a = priceToScaledInteger(first);
  const b = priceToScaledInteger(second);
  if (a === b) {
    return 0;
  }
  return a < b ? -1 : 1;
}

function parseMoneyField(value, field, label, options = {}) {
  if (typeof value !== 'string') {
    throw new ValidationError(
      field,
      `${label} must be entered as a decimal string (for example 5.00).`,
    );
  }

  if (value.trim().length === 0) {
    throw new ValidationError(field, `Enter ${label.toLowerCase()}.`);
  }

  try {
    return parseMoneyToCents(value, options);
  } catch (error) {
    if (error instanceof ValidationError) {
      throw new ValidationError(field, `${label}: ${error.message}`);
    }
    throw error;
  }
}

function parseResult(value) {
  if (typeof value !== 'string') {
    throw new ValidationError(
      'result',
      'Choose Win, Loss, or Breakeven.',
    );
  }

  const result = value.trim().toLowerCase();
  if (!TRADE_RESULTS.includes(result)) {
    throw new ValidationError(
      'result',
      'Result must be Win, Loss, or Breakeven.',
    );
  }

  return result;
}

function parseTradeDate(value) {
  const tradeDate = requireString(
    value,
    'tradeDate',
    'Enter the trade date.',
  );

  const match = DATE_KEY_PATTERN.exec(tradeDate);
  if (!match) {
    throw new ValidationError(
      'tradeDate',
      'Trade date must use the YYYY-MM-DD format.',
    );
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new ValidationError('tradeDate', 'Enter a valid calendar date.');
  }

  return tradeDate;
}

function validateResultConsistency(result, netPnlCents) {
  if (result === 'win' && netPnlCents <= 0) {
    throw new ValidationError(
      'result',
      'A Win requires a positive realized P/L.',
    );
  }

  if (result === 'loss' && netPnlCents >= 0) {
    throw new ValidationError(
      'result',
      'A Loss requires a negative realized P/L.',
    );
  }

  if (result === 'breakeven' && netPnlCents !== 0) {
    throw new ValidationError(
      'result',
      'Breakeven requires a realized P/L of 0.00.',
    );
  }
}

function validatePriceConsistency({ direction, entryPrice, stopLoss, takeProfit }) {
  if (direction === 'buy') {
    if (comparePrices(stopLoss, entryPrice) >= 0) {
      throw new ValidationError(
        'stopLoss',
        'For a Buy, stop loss must be below the entry price.',
      );
    }
    if (comparePrices(takeProfit, entryPrice) <= 0) {
      throw new ValidationError(
        'takeProfit',
        'For a Buy, take profit must be above the entry price.',
      );
    }
    return;
  }

  if (comparePrices(stopLoss, entryPrice) <= 0) {
    throw new ValidationError(
      'stopLoss',
      'For a Sell, stop loss must be above the entry price.',
    );
  }
  if (comparePrices(takeProfit, entryPrice) >= 0) {
    throw new ValidationError(
      'takeProfit',
      'For a Sell, take profit must be below the entry price.',
    );
  }
}

/**
 * Validates and normalizes completed-trade entry fields.
 *
 * Prices remain exact decimal strings. Money fields become integer cents.
 * No contract specifications, lot sizes, or position sizes are inferred.
 */
export function validateTradeInput(input) {
  requireObject(input);

  const symbol = parseSymbol(input.symbol);
  const direction = parseDirection(input.direction);
  const entryPrice = parsePrice(input.entryPrice, 'entryPrice', 'Entry price');
  const stopLoss = parsePrice(input.stopLoss, 'stopLoss', 'Stop loss');
  const takeProfit = parsePrice(
    input.takeProfit,
    'takeProfit',
    'Take profit',
  );

  const riskAmountCents = parseMoneyField(
    input.riskAmount,
    'riskAmount',
    'Risk amount',
  );
  if (riskAmountCents <= 0) {
    throw new ValidationError(
      'riskAmount',
      'Risk amount must be greater than zero.',
    );
  }

  const netPnlCents = parseMoneyField(
    input.realizedPnl,
    'realizedPnl',
    'Realized P/L',
    { allowNegative: true },
  );
  const result = parseResult(input.result);
  const tradeDate = parseTradeDate(input.tradeDate);

  validateResultConsistency(result, netPnlCents);
  validatePriceConsistency({ direction, entryPrice, stopLoss, takeProfit });

  return {
    symbol,
    direction,
    entryPrice,
    stopLoss,
    takeProfit,
    riskAmountCents,
    netPnlCents,
    result,
    tradeDate,
  };
}

export function tradeDateToClosedAt(tradeDate) {
  return `${tradeDate}T00:00:00.000Z`;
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

export function createRegistrationKey() {
  return randomToken();
}

let tradeSequence = 0;

export function createTradeId(now = new Date()) {
  const timestamp = now instanceof Date ? now : new Date(now);
  if (Number.isNaN(timestamp.getTime())) {
    throw new TypeError('A valid date is required to create a trade id.');
  }

  tradeSequence = (tradeSequence + 1) % 1_000_000;
  return `trade-${String(timestamp.getTime()).padStart(13, '0')}-${String(tradeSequence).padStart(6, '0')}-${randomToken()}`;
}
