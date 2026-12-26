import { ValidationError } from '../calculations/errors.js';
import {
  createInstrumentId,
  validateInstrumentSpecInput,
} from '../domain/instrument.js';
import { getRecord, requestToPromise, runTransaction } from './idb.js';
import { INDEXES, STORES } from './schema.js';

export class InstrumentNotFoundError extends Error {
  constructor(message, options = {}) {
    super(
      message ?? 'The instrument specification could not be found in local storage.',
      options,
    );
    this.name = 'InstrumentNotFoundError';
    this.code = 'INSTRUMENT_NOT_FOUND';
  }
}

function resolveNow(now, message) {
  const timestamp = now instanceof Date ? now : now();
  if (!(timestamp instanceof Date) || Number.isNaN(timestamp.getTime())) {
    throw new TypeError(message);
  }
  return timestamp;
}

function normalizedProviderSymbol(provider, symbol) {
  return `${String(provider ?? '').trim().toLowerCase()}::${String(symbol ?? '').trim().toUpperCase()}`;
}

function assertUniqueProviderSymbol(records, provider, symbol, excludedId = null) {
  const target = normalizedProviderSymbol(provider, symbol);
  const duplicate = records.find(
    (record) =>
      record.id !== excludedId &&
      normalizedProviderSymbol(record.provider, record.symbol) === target,
  );
  if (duplicate) {
    throw new ValidationError(
      'provider',
      `A specification for ${symbol} at ${provider} already exists.`,
    );
  }
}

function compareInstruments(first, second) {
  const firstProvider = String(first.provider ?? '').toLowerCase();
  const secondProvider = String(second.provider ?? '').toLowerCase();
  if (firstProvider !== secondProvider) {
    return firstProvider < secondProvider ? -1 : 1;
  }
  const firstSymbol = String(first.symbol ?? '');
  const secondSymbol = String(second.symbol ?? '');
  if (firstSymbol !== secondSymbol) {
    return firstSymbol < secondSymbol ? -1 : 1;
  }
  return String(first.id ?? '').localeCompare(String(second.id ?? ''));
}

export async function getInstrument(db, instrumentId) {
  return getRecord(db, STORES.INSTRUMENTS, instrumentId);
}

export async function getInstrumentByProviderSymbol(db, provider, symbol) {
  const key = [
    String(provider ?? '').trim(),
    String(symbol ?? '').trim().toUpperCase(),
  ];
  return runTransaction(
    db,
    [STORES.INSTRUMENTS],
    'readonly',
    (transaction) =>
      requestToPromise(
        transaction
          .objectStore(STORES.INSTRUMENTS)
          .index(INDEXES.INSTRUMENTS_BY_PROVIDER_SYMBOL)
          .get(key),
      ),
  );
}

/**
 * No instrument specifications are seeded. Contract data is accepted only from
 * explicit, user-verified input.
 */
export async function listInstruments(db) {
  const instruments = await runTransaction(
    db,
    [STORES.INSTRUMENTS],
    'readonly',
    (transaction) =>
      requestToPromise(
        transaction.objectStore(STORES.INSTRUMENTS).getAll(),
      ),
  );
  return instruments.sort(compareInstruments);
}

export async function createInstrument(
  db,
  input,
  { now = () => new Date() } = {},
) {
  const normalized = validateInstrumentSpecInput(input);
  const timestamp = resolveNow(
    now,
    'A valid date is required to create an instrument specification.',
  );
  const nowIso = timestamp.toISOString();
  const record = {
    id: createInstrumentId(timestamp),
    ...normalized,
    verifiedAt: normalized.verificationStatus === 'verified' ? nowIso : null,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  return runTransaction(
    db,
    [STORES.INSTRUMENTS],
    'readwrite',
    async (transaction) => {
      const store = transaction.objectStore(STORES.INSTRUMENTS);
      const existing = await requestToPromise(store.getAll());
      assertUniqueProviderSymbol(
        existing,
        record.provider,
        record.symbol,
      );
      await requestToPromise(store.add(record));
      return record;
    },
  );
}

export async function updateInstrument(
  db,
  instrumentId,
  input,
  { now = () => new Date() } = {},
) {
  if (typeof instrumentId !== 'string' || instrumentId.trim().length === 0) {
    throw new ValidationError('instrumentId', 'An instrument specification is required.');
  }
  const normalized = validateInstrumentSpecInput(input);
  const timestamp = resolveNow(
    now,
    'A valid date is required to update an instrument specification.',
  );
  const nowIso = timestamp.toISOString();

  return runTransaction(
    db,
    [STORES.INSTRUMENTS],
    'readwrite',
    async (transaction) => {
      const store = transaction.objectStore(STORES.INSTRUMENTS);
      const existing = await requestToPromise(store.get(instrumentId));
      if (existing === undefined) {
        throw new InstrumentNotFoundError();
      }

      const all = await requestToPromise(store.getAll());
      assertUniqueProviderSymbol(
        all,
        normalized.provider,
        normalized.symbol,
        instrumentId,
      );

      const verifiedAt =
        normalized.verificationStatus === 'verified'
          ? existing.verificationStatus === 'verified' &&
            typeof existing.verifiedAt === 'string' &&
            existing.verifiedAt.length > 0
            ? existing.verifiedAt
            : nowIso
          : null;

      const updated = {
        ...existing,
        ...normalized,
        verifiedAt,
        updatedAt: nowIso,
      };
      await requestToPromise(store.put(updated));
      return updated;
    },
  );
}

export async function deleteInstrument(db, instrumentId, { now = () => new Date() } = {}) {
  if (typeof instrumentId !== 'string' || instrumentId.trim().length === 0) {
    throw new ValidationError('instrumentId', 'An instrument specification is required.');
  }
  resolveNow(
    now,
    'A valid date is required to delete an instrument specification.',
  );

  return runTransaction(
    db,
    [STORES.INSTRUMENTS],
    'readwrite',
    async (transaction) => {
      const store = transaction.objectStore(STORES.INSTRUMENTS);
      const existing = await requestToPromise(store.get(instrumentId));
      if (existing === undefined) {
        throw new InstrumentNotFoundError();
      }
      await requestToPromise(store.delete(instrumentId));
      return existing;
    },
  );
}

/**
 * Copies an existing specification to another provider. The copy always starts
 * unverified because a provider may use different contract terms.
 */
export async function copyInstrumentToProvider(
  db,
  instrumentId,
  provider,
  { now = () => new Date() } = {},
) {
  const source = await getInstrument(db, instrumentId);
  if (source === undefined) {
    throw new InstrumentNotFoundError();
  }
  const providerName =
    typeof provider === 'string' ? provider.trim() : '';
  const copiedSource = `Copied from ${source.provider} ${source.symbol}: ${source.source}`;
  return createInstrument(
    db,
    {
      provider: providerName,
      symbol: source.symbol,
      instrumentType: source.instrumentType,
      contractSize: source.contractSize,
      tickSize: source.tickSize,
      tickValue: source.tickValue,
      quoteCurrency: source.quoteCurrency,
      profitCurrency: source.profitCurrency,
      conversionCurrency: source.conversionCurrency,
      conversionRate: source.conversionRate,
      minVolume: source.minVolume,
      maxVolume: source.maxVolume,
      volumeStep: source.volumeStep,
      pricePrecision: source.pricePrecision,
      source: copiedSource.slice(0, 240),
      verificationStatus: 'unverified',
      notes: source.notes,
    },
    { now },
  );
}
