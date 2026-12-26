import { ValidationError } from '../calculations/errors.js';
import { MAX_RISK_BPS } from '../calculations/money.js';
import { APP_VERSION } from '../app/version.js';
import { DB_NAME, DB_VERSION } from '../db/schema.js';
import { SCHEMA_DATA_VERSION } from '../db/migrations.js';
import { ACCOUNT_TYPES } from '../domain/account.js';
import { validateInstrumentSpecInput } from '../domain/instrument.js';
import { LEDGER_ENTRY_TYPES } from '../domain/ledger.js';
import {
  tradeDateToClosedAt,
  validateTradeInput,
} from '../domain/trade.js';
import { centsToDecimalString, compareStrings } from './values.js';

export const BACKUP_FORMAT = 'trade-command-backup';
export const BACKUP_FORMAT_VERSION = 1;
export const BACKUP_LANGUAGES = Object.freeze(['en', 'fa']);
export const MAX_BACKUP_TEXT_BYTES = 25 * 1024 * 1024;

const STORE_NAMES = Object.freeze([
  'accounts',
  'trades',
  'instruments',
  'dailyStats',
  'ledgerEntries',
  'appState',
]);

const LEDGER_OPERATIONS = Object.freeze(['register', 'edit', 'delete']);

export const BACKUP_ERROR_CODES = Object.freeze({
  INVALID_JSON: 'BACKUP_INVALID_JSON',
  UNSUPPORTED_VERSION: 'BACKUP_UNSUPPORTED_VERSION',
  INVALID_FORMAT: 'BACKUP_INVALID_FORMAT',
  INVALID_DATA: 'BACKUP_INVALID_DATA',
});

export class BackupError extends Error {
  constructor(code, message, options = {}) {
    super(message, options);
    this.name = 'BackupError';
    this.code = code;
  }
}

function fail(code, message) {
  throw new BackupError(code, message);
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isSafeNonNegativeInteger(value) {
  return (
    typeof value === 'number' &&
    Number.isSafeInteger(value) &&
    value >= 0
  );
}

function isSafeInteger(value) {
  return typeof value === 'number' && Number.isSafeInteger(value);
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function isValidTimestamp(value) {
  return (
    typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}T/.test(value) &&
    Number.isFinite(Date.parse(value))
  );
}

function isValidDateKey(value) {
  if (typeof value !== 'string') {
    return false;
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    return false;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function invalidFormat(message) {
  fail(BACKUP_ERROR_CODES.INVALID_FORMAT, message);
}

function invalidData(message) {
  fail(BACKUP_ERROR_CODES.INVALID_DATA, message);
}

function assertRecord(record, context) {
  if (!isPlainObject(record)) {
    invalidFormat(`${context} must be an object.`);
  }
}

function requireString(record, field, context, { maxLength } = {}) {
  const value = record[field];
  if (!isNonEmptyString(value)) {
    invalidFormat(`${context}.${field} must be a non-empty string.`);
  }
  if (typeof maxLength === 'number' && value.trim().length > maxLength) {
    invalidFormat(`${context}.${field} must be ${maxLength} characters or fewer.`);
  }
  return value;
}

function requireTimestamp(record, field, context, { optional = false } = {}) {
  const value = record[field];
  if (optional && value === undefined) {
    return value;
  }
  if (!isValidTimestamp(value)) {
    invalidFormat(`${context}.${field} must be a valid timestamp.`);
  }
  return value;
}

function requireSafeNonNegativeInteger(record, field, context) {
  const value = record[field];
  if (!isSafeNonNegativeInteger(value)) {
    invalidFormat(
      `${context}.${field} must be a safe, non-negative integer.`,
    );
  }
  return value;
}

function requireSafeInteger(record, field, context) {
  const value = record[field];
  if (!isSafeInteger(value)) {
    invalidFormat(`${context}.${field} must be a safe integer.`);
  }
  return value;
}

function assertStoreArray(data, storeName) {
  if (!Array.isArray(data[storeName])) {
    invalidFormat(`data.${storeName} must be an array.`);
  }
  return data[storeName];
}

function validateAccounts(records) {
  const ids = new Set();
  const names = new Set();

  for (const [index, record] of records.entries()) {
    const context = `accounts[${index}]`;
    assertRecord(record, context);
    const id = requireString(record, 'id', context);
    if (ids.has(id)) {
      invalidData(`Duplicate account id "${id}".`);
    }
    ids.add(id);

    const name = requireString(record, 'name', context, { maxLength: 80 });
    const normalizedName = name.trim().toLowerCase();
    if (names.has(normalizedName)) {
      invalidData(`Duplicate account name "${name}".`);
    }
    names.add(normalizedName);

    requireString(record, 'type', context, { maxLength: 120 });
    if (!ACCOUNT_TYPES.includes(record.accountType)) {
      invalidFormat(
        `${context}.accountType must be Prop, Personal, or Other.`,
      );
    }
    if (
      typeof record.currency !== 'string' ||
      !/^[A-Z]{3}$/.test(record.currency)
    ) {
      invalidFormat(`${context}.currency must be a 3-letter uppercase code.`);
    }

    const initial = requireSafeNonNegativeInteger(
      record,
      'initialBalanceCents',
      context,
    );
    const closed = requireSafeNonNegativeInteger(
      record,
      'closedBalanceCents',
      context,
    );
    const peak = requireSafeNonNegativeInteger(
      record,
      'peakBalanceCents',
      context,
    );
    if (peak < Math.max(initial, closed)) {
      invalidData(
        `${context}.peakBalanceCents cannot be below the initial or closed balance.`,
      );
    }

    if (
      !Number.isSafeInteger(record.riskBps) ||
      record.riskBps < 1 ||
      record.riskBps > MAX_RISK_BPS
    ) {
      invalidFormat(
        `${context}.riskBps must be an integer between 1 and ${MAX_RISK_BPS}.`,
      );
    }
    requireSafeNonNegativeInteger(record, 'riskLimitCents', context);
    requireSafeNonNegativeInteger(record, 'drawdownLimitCents', context);
    requireTimestamp(record, 'createdAt', context);
    requireTimestamp(record, 'updatedAt', context);
  }

  return {
    accounts: records,
    byId: new Map(records.map((record) => [record.id, record])),
  };
}

function validateTrades(records, accountsById) {
  const ids = new Set();
  const registrationKeys = new Set();

  for (const [index, record] of records.entries()) {
    const context = `trades[${index}]`;
    assertRecord(record, context);
    const id = requireString(record, 'id', context);
    if (ids.has(id)) {
      invalidData(`Duplicate trade id "${id}".`);
    }
    ids.add(id);

    if (!accountsById.has(record.accountId)) {
      invalidData(`${context}.accountId does not reference a stored account.`);
    }
    const registrationKey = requireString(record, 'registrationKey', context);
    if (registrationKeys.has(registrationKey)) {
      invalidData(`Duplicate trade registration key "${registrationKey}".`);
    }
    registrationKeys.add(registrationKey);

    if (!isSafeInteger(record.riskAmountCents) || record.riskAmountCents <= 0) {
      invalidFormat(`${context}.riskAmountCents must be a positive safe integer.`);
    }
    requireSafeInteger(record, 'netPnlCents', context);
    requireTimestamp(record, 'createdAt', context);
    requireTimestamp(record, 'updatedAt', context, { optional: true });

    let normalized;
    try {
      normalized = validateTradeInput({
        symbol: record.symbol,
        direction: record.direction,
        entryPrice: record.entryPrice,
        stopLoss: record.stopLoss,
        takeProfit: record.takeProfit,
        riskAmount: centsToDecimalString(record.riskAmountCents),
        realizedPnl: centsToDecimalString(record.netPnlCents),
        result: record.result,
        tradeDate: record.tradeDate,
      });
    } catch (error) {
      if (error instanceof ValidationError) {
        invalidFormat(`${context} is invalid: ${error.message}`);
      }
      throw error;
    }

    if (
      normalized.symbol !== record.symbol ||
      normalized.direction !== record.direction ||
      normalized.result !== record.result ||
      normalized.riskAmountCents !== record.riskAmountCents ||
      normalized.netPnlCents !== record.netPnlCents
    ) {
      invalidData(`${context} does not match its normalized persisted values.`);
    }
    if (record.closedAt !== tradeDateToClosedAt(record.tradeDate)) {
      invalidFormat(`${context}.closedAt does not match tradeDate.`);
    }
  }

  return { trades: records, byId: new Map(records.map((record) => [record.id, record])) };
}

function validateInstruments(records) {
  const ids = new Set();
  const providerSymbols = new Set();

  for (const [index, record] of records.entries()) {
    const context = `instruments[${index}]`;
    assertRecord(record, context);
    const id = requireString(record, 'id', context);
    if (ids.has(id)) {
      invalidData(`Duplicate instrument id "${id}".`);
    }
    ids.add(id);

    let normalized;
    try {
      normalized = validateInstrumentSpecInput(record);
    } catch (error) {
      if (error instanceof ValidationError) {
        invalidFormat(`${context} is invalid: ${error.message}`);
      }
      throw error;
    }

    const providerSymbol = `${normalized.provider.toLowerCase()}::${normalized.symbol}`;
    if (providerSymbols.has(providerSymbol)) {
      invalidData(
        `Duplicate instrument specification for ${normalized.symbol} at ${normalized.provider}.`,
      );
    }
    providerSymbols.add(providerSymbol);

    if (normalized.verificationStatus === 'verified') {
      if (!isValidTimestamp(record.verifiedAt)) {
        invalidFormat(
          `${context}.verifiedAt is required for a verified instrument.`,
        );
      }
    } else if (
      record.verifiedAt !== null &&
      record.verifiedAt !== undefined &&
      !isValidTimestamp(record.verifiedAt)
    ) {
      invalidFormat(`${context}.verifiedAt must be a timestamp or null.`);
    }
    requireTimestamp(record, 'createdAt', context);
    requireTimestamp(record, 'updatedAt', context);
  }

  return records;
}

function tradeDateGroupKey(accountId, date) {
  return JSON.stringify([accountId, date]);
}

function validateDailyStats(records, accountsById, trades) {
  const expected = new Map();
  for (const trade of trades) {
    const key = tradeDateGroupKey(trade.accountId, trade.tradeDate);
    const group = expected.get(key) ?? {
      accountId: trade.accountId,
      date: trade.tradeDate,
      tradeCount: 0,
      realizedPnlCents: 0,
    };
    const nextPnl = group.realizedPnlCents + trade.netPnlCents;
    if (!Number.isSafeInteger(nextPnl)) {
      invalidData('Daily trade P/L total exceeds the safe integer range.');
    }
    group.realizedPnlCents = nextPnl === 0 ? 0 : nextPnl;
    group.tradeCount += 1;
    expected.set(key, group);
  }

  const seen = new Set();
  for (const [index, record] of records.entries()) {
    const context = `dailyStats[${index}]`;
    assertRecord(record, context);
    if (!accountsById.has(record.accountId)) {
      invalidData(`${context}.accountId does not reference a stored account.`);
    }
    if (!isValidDateKey(record.date)) {
      invalidFormat(`${context}.date must be a valid YYYY-MM-DD date.`);
    }
    const key = tradeDateGroupKey(record.accountId, record.date);
    if (seen.has(key)) {
      invalidData(
        `Duplicate daily statistics for account "${record.accountId}" on ${record.date}.`,
      );
    }
    seen.add(key);

    if (!Number.isSafeInteger(record.tradeCount) || record.tradeCount < 1) {
      invalidFormat(`${context}.tradeCount must be a positive safe integer.`);
    }
    requireSafeInteger(record, 'realizedPnlCents', context);
    requireTimestamp(record, 'updatedAt', context);

    const expectedGroup = expected.get(key);
    if (!expectedGroup) {
      invalidData(`${context} does not match any stored trades.`);
    }
    if (
      record.tradeCount !== expectedGroup.tradeCount ||
      record.realizedPnlCents !== expectedGroup.realizedPnlCents
    ) {
      invalidData(`${context} does not match the stored trades for that day.`);
    }
  }

  for (const [key, group] of expected) {
    if (!seen.has(key)) {
      invalidData(
        `Missing daily statistics for account "${group.accountId}" on ${group.date}.`,
      );
    }
  }

  return records;
}

function validateLedgerEntries(records, accountsById, tradesById) {
  const ids = new Set();
  const initialCounts = new Map();
  const sumsByAccount = new Map();

  for (const [index, record] of records.entries()) {
    const context = `ledgerEntries[${index}]`;
    assertRecord(record, context);
    const id = requireString(record, 'id', context);
    if (ids.has(id)) {
      invalidData(`Duplicate ledger entry id "${id}".`);
    }
    ids.add(id);

    if (!accountsById.has(record.accountId)) {
      invalidData(`${context}.accountId does not reference a stored account.`);
    }
    if (!LEDGER_ENTRY_TYPES.includes(record.type)) {
      invalidFormat(`${context}.type is not a supported ledger entry type.`);
    }
    const amount = requireSafeInteger(record, 'amountCents', context);
    requireSafeNonNegativeInteger(record, 'balanceAfterCents', context);
    requireTimestamp(record, 'occurredAt', context);
    requireTimestamp(record, 'createdAt', context);

    if (record.type === 'initial_balance' && amount < 0) {
      invalidFormat(`${context}.amountCents cannot be negative for an initial balance.`);
    }
    if (record.type === 'deposit' && amount <= 0) {
      invalidFormat(`${context}.amountCents must be positive for a deposit.`);
    }
    if (record.type === 'withdrawal' && amount >= 0) {
      invalidFormat(`${context}.amountCents must be negative for a withdrawal.`);
    }
    if (record.type === 'adjustment' && amount === 0) {
      invalidFormat(`${context}.amountCents must be non-zero for an adjustment.`);
    }

    if (record.reason !== undefined) {
      if (typeof record.reason !== 'string' || record.reason.length > 240) {
        invalidFormat(`${context}.reason must be text of at most 240 characters.`);
      }
    }

    if (record.type === 'trade_pnl') {
      if (!isNonEmptyString(record.tradeId)) {
        invalidFormat(`${context}.tradeId is required for trade P/L entries.`);
      }
      if (!isValidDateKey(record.tradeDate)) {
        invalidFormat(`${context}.tradeDate must be a valid YYYY-MM-DD date.`);
      }
    } else if (record.tradeId !== undefined) {
      if (!isNonEmptyString(record.tradeId)) {
        invalidFormat(`${context}.tradeId must be a non-empty string when present.`);
      }
    }
    if (record.tradeDate !== undefined && !isValidDateKey(record.tradeDate)) {
      invalidFormat(`${context}.tradeDate must be a valid YYYY-MM-DD date.`);
    }
    if (
      record.operation !== undefined &&
      !LEDGER_OPERATIONS.includes(record.operation)
    ) {
      invalidFormat(`${context}.operation is not a supported trade operation.`);
    }

    if (record.tradeId !== undefined) {
      const trade = tradesById.get(record.tradeId);
      if (!trade) {
        invalidData(`${context}.tradeId does not reference a stored trade.`);
      }
      if (trade.accountId !== record.accountId) {
        invalidData(`${context}.tradeId belongs to a different account.`);
      }
    }

    const nextSum = (sumsByAccount.get(record.accountId) ?? 0) + amount;
    if (!Number.isSafeInteger(nextSum)) {
      invalidData('Ledger account total exceeds the safe integer range.');
    }
    sumsByAccount.set(record.accountId, nextSum === 0 ? 0 : nextSum);

    if (record.type === 'initial_balance') {
      const count = (initialCounts.get(record.accountId) ?? 0) + 1;
      initialCounts.set(record.accountId, count);
      const account = accountsById.get(record.accountId);
      if (record.amountCents !== account.initialBalanceCents) {
        invalidData(
          `${context} does not match the account's stored initial balance.`,
        );
      }
    }
  }

  for (const account of accountsById.values()) {
    if ((initialCounts.get(account.id) ?? 0) !== 1) {
      invalidData(
        `Account "${account.id}" must have exactly one initial-balance ledger entry.`,
      );
    }
    if ((sumsByAccount.get(account.id) ?? 0) !== account.closedBalanceCents) {
      invalidData(
        `Ledger entries for account "${account.id}" do not reconcile with its closed balance.`,
      );
    }
  }

  return records;
}

function validateAppState(records, accountsById) {
  const keys = new Set();
  const byKey = new Map();

  for (const [index, record] of records.entries()) {
    const context = `appState[${index}]`;
    assertRecord(record, context);
    const key = requireString(record, 'key', context);
    if (keys.has(key)) {
      invalidData(`Duplicate app state key "${key}".`);
    }
    keys.add(key);
    if (!Object.hasOwn(record, 'value')) {
      invalidFormat(`${context}.value is required.`);
    }
    requireTimestamp(record, 'updatedAt', context, { optional: true });
    byKey.set(key, record);
  }

  const versionRecord = byKey.get('schemaDataVersion');
  if (!versionRecord) {
    invalidFormat('appState is missing the schemaDataVersion record.');
  }
  if (
    typeof versionRecord.value !== 'number' ||
    !Number.isSafeInteger(versionRecord.value)
  ) {
    invalidFormat('appState.schemaDataVersion must be an integer.');
  }
  if (versionRecord.value !== SCHEMA_DATA_VERSION) {
    fail(
      BACKUP_ERROR_CODES.UNSUPPORTED_VERSION,
      `Unsupported backup data version ${versionRecord.value}.`,
    );
  }

  const activeRecord = byKey.get('activeAccountId');
  if (!activeRecord) {
    invalidFormat('appState is missing the activeAccountId record.');
  }
  if (typeof activeRecord.value !== 'string' || !accountsById.has(activeRecord.value)) {
    invalidData('appState.activeAccountId does not reference a stored account.');
  }

  return records;
}

function validatePreferences(preferences) {
  if (!isPlainObject(preferences)) {
    invalidFormat('preferences must be an object.');
  }
  if (!BACKUP_LANGUAGES.includes(preferences.language)) {
    invalidFormat('preferences.language must be "en" or "fa".');
  }
  return { ...preferences };
}

/**
 * Validates a complete backup document without touching any stored data.
 * Returns a shallow copy with the validated arrays and preferences.
 */
export function validateBackupDocument(candidate) {
  if (!isPlainObject(candidate)) {
    invalidFormat('The backup file must contain a JSON object.');
  }
  if (candidate.format !== BACKUP_FORMAT) {
    invalidFormat('This file is not a TRADE COMMAND backup.');
  }
  if (typeof candidate.formatVersion !== 'number' || !Number.isInteger(candidate.formatVersion)) {
    invalidFormat('The backup formatVersion is missing or invalid.');
  }
  if (candidate.formatVersion !== BACKUP_FORMAT_VERSION) {
    fail(
      BACKUP_ERROR_CODES.UNSUPPORTED_VERSION,
      `Unsupported backup format version ${candidate.formatVersion}.`,
    );
  }
  if (!isNonEmptyString(candidate.appVersion)) {
    invalidFormat('The backup appVersion is missing or invalid.');
  }
  if (!isValidTimestamp(candidate.exportedAt)) {
    invalidFormat('The backup exportedAt timestamp is invalid.');
  }

  if (!isPlainObject(candidate.database)) {
    invalidFormat('The backup database metadata is missing.');
  }
  if (candidate.database.name !== DB_NAME) {
    invalidFormat('The backup database name does not match this application.');
  }
  if (!Number.isInteger(candidate.database.schemaVersion)) {
    invalidFormat('The backup database schemaVersion is missing or invalid.');
  }
  if (candidate.database.schemaVersion !== DB_VERSION) {
    fail(
      BACKUP_ERROR_CODES.UNSUPPORTED_VERSION,
      `Unsupported backup schema version ${candidate.database.schemaVersion}.`,
    );
  }
  if (!Number.isInteger(candidate.database.dataVersion)) {
    invalidFormat('The backup database dataVersion is missing or invalid.');
  }
  if (candidate.database.dataVersion !== SCHEMA_DATA_VERSION) {
    fail(
      BACKUP_ERROR_CODES.UNSUPPORTED_VERSION,
      `Unsupported backup data version ${candidate.database.dataVersion}.`,
    );
  }

  const preferences = validatePreferences(candidate.preferences);
  if (!isPlainObject(candidate.data)) {
    invalidFormat('The backup data section is missing or invalid.');
  }
  const data = candidate.data;
  const accountsArray = assertStoreArray(data, 'accounts');
  const tradesArray = assertStoreArray(data, 'trades');
  const instrumentsArray = assertStoreArray(data, 'instruments');
  const dailyStatsArray = assertStoreArray(data, 'dailyStats');
  const ledgerArray = assertStoreArray(data, 'ledgerEntries');
  const appStateArray = assertStoreArray(data, 'appState');

  const accounts = validateAccounts(accountsArray);
  if (accounts.accounts.length === 0) {
    invalidFormat('A backup must include at least one account.');
  }
  const trades = validateTrades(tradesArray, accounts.byId);
  validateInstruments(instrumentsArray);
  validateDailyStats(dailyStatsArray, accounts.byId, trades.trades);
  validateLedgerEntries(ledgerArray, accounts.byId, trades.byId);
  validateAppState(appStateArray, accounts.byId);

  return {
    ...candidate,
    database: { ...candidate.database },
    preferences,
    data: {
      accounts: [...accounts.accounts],
      trades: [...trades.trades],
      instruments: [...instrumentsArray],
      dailyStats: [...dailyStatsArray],
      ledgerEntries: [...ledgerArray],
      appState: [...appStateArray],
    },
  };
}

function sorter(...selectors) {
  return (first, second) => {
    for (const selector of selectors) {
      const comparison = compareStrings(selector(first), selector(second));
      if (comparison !== 0) {
        return comparison;
      }
    }
    return 0;
  };
}

function sortSnapshot(snapshot) {
  return {
    accounts: [...snapshot.accounts].sort(sorter((item) => item.id)),
    trades: [...snapshot.trades].sort(
      sorter(
        (item) => item.accountId,
        (item) => item.closedAt,
        (item) => item.id,
      ),
    ),
    instruments: [...snapshot.instruments].sort(
      sorter(
        (item) => String(item.provider ?? '').toLowerCase(),
        (item) => item.symbol,
        (item) => item.id,
      ),
    ),
    dailyStats: [...snapshot.dailyStats].sort(
      sorter((item) => item.accountId, (item) => item.date),
    ),
    ledgerEntries: [...snapshot.ledgerEntries].sort(
      sorter(
        (item) => item.accountId,
        (item) => item.occurredAt,
        (item) => item.id,
      ),
    ),
    appState: [...snapshot.appState].sort(sorter((item) => item.key)),
  };
}

/**
 * Builds the versioned JSON backup envelope from a complete data snapshot.
 * All arrays are copied and sorted deterministically; record fields and exact
 * numeric values are preserved unchanged.
 */
export function createBackupDocument(
  snapshot,
  { now = new Date(), language = 'en', appVersion = APP_VERSION } = {},
) {
  if (!isPlainObject(snapshot)) {
    throw new TypeError('A complete data snapshot is required to create a backup.');
  }
  const exportedDate = now instanceof Date ? now : new Date(now);
  if (Number.isNaN(exportedDate.getTime())) {
    throw new TypeError('A valid export date is required to create a backup.');
  }
  for (const storeName of STORE_NAMES) {
    if (!Array.isArray(snapshot[storeName])) {
      throw new TypeError(`The snapshot is missing the ${storeName} store array.`);
    }
  }

  return {
    format: BACKUP_FORMAT,
    formatVersion: BACKUP_FORMAT_VERSION,
    exportedAt: exportedDate.toISOString(),
    appVersion: String(appVersion),
    database: {
      name: DB_NAME,
      schemaVersion: DB_VERSION,
      dataVersion: SCHEMA_DATA_VERSION,
    },
    preferences: {
      language: BACKUP_LANGUAGES.includes(language) ? language : 'en',
    },
    data: sortSnapshot(snapshot),
  };
}

export function serializeBackupDocument(document) {
  return `${JSON.stringify(document, null, 2)}\n`;
}

/**
 * Parses untrusted backup text with JSON.parse only (never evaluates code)
 * and validates the complete document before returning it.
 */
export function parseBackupText(text) {
  if (typeof text !== 'string') {
    fail(BACKUP_ERROR_CODES.INVALID_JSON, 'The backup file could not be read as text.');
  }
  const withoutBom = text.replace(/^\uFEFF/, '').trim();
  if (withoutBom.length === 0) {
    fail(BACKUP_ERROR_CODES.INVALID_JSON, 'The backup file is empty.');
  }
  let parsed;
  try {
    parsed = JSON.parse(withoutBom);
  } catch {
    fail(BACKUP_ERROR_CODES.INVALID_JSON, 'The backup file is not valid JSON.');
  }
  return validateBackupDocument(parsed);
}

export function backupFilename(exportedAt = new Date()) {
  const date = exportedAt instanceof Date ? exportedAt : new Date(exportedAt);
  if (Number.isNaN(date.getTime())) {
    throw new TypeError('A valid date is required for the backup filename.');
  }
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `trade-command-backup-${year}-${month}-${day}.json`;
}
