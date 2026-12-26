import { ValidationError } from '../calculations/errors.js';
import {
  ACCOUNT_TYPES,
  PRIMARY_ACCOUNT_ID,
  createAccountId,
  validateAccountSettingsInput,
  validateNewAccountInput,
} from '../domain/account.js';
import { createInitialLedgerEntry } from '../domain/ledger.js';
import { getRecord, requestToPromise, runTransaction } from './idb.js';
import { APP_STATE_KEYS, STORES } from './schema.js';

export class AccountNotFoundError extends Error {
  constructor(message, options = {}) {
    super(
      message ?? 'The account record could not be found in local storage.',
      options,
    );
    this.name = 'AccountNotFoundError';
    this.code = 'ACCOUNT_NOT_FOUND';
  }
}

function resolveNow(now, message) {
  const timestamp = now instanceof Date ? now : now();
  if (!(timestamp instanceof Date) || Number.isNaN(timestamp.getTime())) {
    throw new TypeError(message);
  }
  return timestamp;
}

function assertUniqueName(accounts, name, excludedId = null) {
  const normalized = name.trim().toLowerCase();
  const duplicate = accounts.find(
    (account) =>
      account.id !== excludedId &&
      typeof account.name === 'string' &&
      account.name.trim().toLowerCase() === normalized,
  );
  if (duplicate) {
    throw new ValidationError(
      'name',
      'An account with this name already exists.',
    );
  }
}

export async function getAccount(db, accountId = PRIMARY_ACCOUNT_ID) {
  return getRecord(db, STORES.ACCOUNTS, accountId);
}

export async function listAccounts(db) {
  const accounts = await runTransaction(
    db,
    [STORES.ACCOUNTS],
    'readonly',
    (transaction) =>
      requestToPromise(transaction.objectStore(STORES.ACCOUNTS).getAll()),
  );

  return accounts.sort((first, second) => {
    const firstCreated = String(first.createdAt ?? '');
    const secondCreated = String(second.createdAt ?? '');
    if (firstCreated !== secondCreated) {
      return firstCreated < secondCreated ? -1 : 1;
    }
    const firstId = String(first.id ?? '');
    const secondId = String(second.id ?? '');
    if (firstId === secondId) {
      return 0;
    }
    return firstId < secondId ? -1 : 1;
  });
}

/**
 * Creates a new independent account with its own initial-balance ledger entry.
 * By default the new account becomes the active account.
 */
export async function createAccount(
  db,
  input,
  { now = () => new Date(), activate = true } = {},
) {
  const normalized = validateNewAccountInput(input);
  const timestamp = resolveNow(
    now,
    'A valid date is required to create an account.',
  );
  const nowIso = timestamp.toISOString();
  const account = {
    id: createAccountId(timestamp),
    ...normalized,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  return runTransaction(
    db,
    [STORES.ACCOUNTS, STORES.LEDGER_ENTRIES, STORES.APP_STATE],
    'readwrite',
    async (transaction) => {
      const accountStore = transaction.objectStore(STORES.ACCOUNTS);
      const ledgerStore = transaction.objectStore(STORES.LEDGER_ENTRIES);
      const appStateStore = transaction.objectStore(STORES.APP_STATE);

      const accounts = await requestToPromise(accountStore.getAll());
      assertUniqueName(accounts, account.name);

      await requestToPromise(accountStore.add(account));
      await requestToPromise(
        ledgerStore.add(createInitialLedgerEntry(account)),
      );

      if (activate) {
        await requestToPromise(
          appStateStore.put({
            key: APP_STATE_KEYS.ACTIVE_ACCOUNT_ID,
            value: account.id,
            updatedAt: nowIso,
          }),
        );
      }

      return account;
    },
  );
}

/**
 * Safely edits account settings. Initial/closed balances are never modified
 * here; they change only through trades and ledger events.
 */
export async function updateAccount(
  db,
  accountId,
  input,
  { now = () => new Date() } = {},
) {
  if (typeof accountId !== 'string' || accountId.trim().length === 0) {
    throw new ValidationError('accountId', 'An account is required.');
  }
  const timestamp = resolveNow(
    now,
    'A valid date is required to update an account.',
  );
  const nowIso = timestamp.toISOString();

  return runTransaction(
    db,
    [STORES.ACCOUNTS],
    'readwrite',
    async (transaction) => {
      const accountStore = transaction.objectStore(STORES.ACCOUNTS);
      const existing = await requestToPromise(accountStore.get(accountId));
      if (existing === undefined) {
        throw new AccountNotFoundError();
      }

      const settings = validateAccountSettingsInput(input, existing);
      const accounts = await requestToPromise(accountStore.getAll());
      assertUniqueName(accounts, settings.name, accountId);

      const accountTypeProvided = input.accountType !== undefined;
      const preserveLegacyLabel =
        !accountTypeProvided &&
        typeof existing.type === 'string' &&
        existing.type.trim().length > 0 &&
        !ACCOUNT_TYPES.includes(existing.type);
      const updated = {
        ...existing,
        ...settings,
        type: preserveLegacyLabel ? existing.type : settings.accountType,
        updatedAt: nowIso,
      };

      await requestToPromise(accountStore.put(updated));
      return updated;
    },
  );
}

export async function getActiveAccountId(db) {
  const record = await getRecord(
    db,
    STORES.APP_STATE,
    APP_STATE_KEYS.ACTIVE_ACCOUNT_ID,
  );
  return typeof record?.value === 'string' ? record.value : null;
}

export async function setActiveAccount(
  db,
  accountId,
  { now = () => new Date() } = {},
) {
  if (typeof accountId !== 'string' || accountId.trim().length === 0) {
    throw new ValidationError('accountId', 'Choose an account.');
  }
  const timestamp = resolveNow(
    now,
    'A valid date is required to switch accounts.',
  );
  const nowIso = timestamp.toISOString();

  return runTransaction(
    db,
    [STORES.ACCOUNTS, STORES.APP_STATE],
    'readwrite',
    async (transaction) => {
      const accountStore = transaction.objectStore(STORES.ACCOUNTS);
      const appStateStore = transaction.objectStore(STORES.APP_STATE);
      const account = await requestToPromise(accountStore.get(accountId));
      if (account === undefined) {
        throw new AccountNotFoundError();
      }

      await requestToPromise(
        appStateStore.put({
          key: APP_STATE_KEYS.ACTIVE_ACCOUNT_ID,
          value: accountId,
          updatedAt: nowIso,
        }),
      );
      return account;
    },
  );
}

/**
 * Resolves the persisted active account. Fresh installations start completely
 * empty: when no accounts exist this returns null and never seeds data. If the
 * stored active id is missing, it falls back to the first existing account and
 * persists that choice without modifying any account records.
 */
export async function ensureActiveAccount(
  db,
  { now = () => new Date() } = {},
) {
  const accounts = await listAccounts(db);
  if (accounts.length === 0) {
    return null;
  }

  const activeId = await getActiveAccountId(db);
  const active = accounts.find((account) => account.id === activeId);
  if (active) {
    return active;
  }

  const fallback = accounts[0];
  await setActiveAccount(db, fallback.id, { now });
  return fallback;
}
