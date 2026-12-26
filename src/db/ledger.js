import { ValidationError } from '../calculations/errors.js';
import { PRIMARY_ACCOUNT_ID } from '../domain/account.js';
import {
  createLedgerEntry,
  createLedgerId,
  validateBalanceEventInput,
} from '../domain/ledger.js';
import { AccountNotFoundError } from './accounts.js';
import {
  DatabaseError,
  getRecord,
  requestToPromise,
  runTransaction,
} from './idb.js';
import { INDEXES, STORES } from './schema.js';

function isSafeNonNegativeInteger(value) {
  return (
    typeof value === 'number' &&
    Number.isSafeInteger(value) &&
    value >= 0
  );
}

function resolveNow(now, message) {
  const timestamp = now instanceof Date ? now : now();
  if (!(timestamp instanceof Date) || Number.isNaN(timestamp.getTime())) {
    throw new TypeError(message);
  }
  return timestamp;
}

function accountLedgerRange(accountId) {
  return IDBKeyRange.bound([accountId, ''], [accountId, '\uffff']);
}

export async function getLedgerEntry(db, entryId) {
  return getRecord(db, STORES.LEDGER_ENTRIES, entryId);
}

export async function listLedgerEntriesForAccount(
  db,
  accountId = PRIMARY_ACCOUNT_ID,
) {
  return runTransaction(
    db,
    [STORES.LEDGER_ENTRIES],
    'readonly',
    (transaction) => {
      const index = transaction
        .objectStore(STORES.LEDGER_ENTRIES)
        .index(INDEXES.LEDGER_BY_ACCOUNT_OCCURRED_AT);
      return requestToPromise(index.getAll(accountLedgerRange(accountId)));
    },
  );
}

export function calculateLedgerBalanceCents(entries) {
  if (!Array.isArray(entries)) {
    throw new ValidationError('entries', 'Ledger entries must be an array.');
  }

  let total = 0;
  for (const [index, entry] of entries.entries()) {
    if (entry === null || typeof entry !== 'object' || Array.isArray(entry)) {
      throw new DatabaseError(
        `Ledger entry ${index} is not a valid record.`,
      );
    }
    if (!Number.isSafeInteger(entry.amountCents)) {
      throw new DatabaseError(
        'A stored ledger entry has an invalid amount.',
      );
    }
    const next = total + entry.amountCents;
    if (!Number.isSafeInteger(next)) {
      throw new DatabaseError(
        'The ledger total exceeds the safe integer range.',
      );
    }
    total = next;
  }

  return total === 0 ? 0 : total;
}

/**
 * Records a deposit, withdrawal, or manual adjustment (with required reason)
 * and updates the account's closed balance in one atomic transaction.
 */
export async function recordBalanceEvent(
  db,
  accountId,
  input,
  { now = () => new Date() } = {},
) {
  if (typeof accountId !== 'string' || accountId.trim().length === 0) {
    throw new ValidationError('accountId', 'An account is required.');
  }

  const normalized = validateBalanceEventInput(input);
  const timestamp = resolveNow(
    now,
    'A valid date is required to record a balance event.',
  );
  const nowIso = timestamp.toISOString();

  return runTransaction(
    db,
    [STORES.ACCOUNTS, STORES.LEDGER_ENTRIES],
    'readwrite',
    async (transaction) => {
      const accountStore = transaction.objectStore(STORES.ACCOUNTS);
      const ledgerStore = transaction.objectStore(STORES.LEDGER_ENTRIES);

      const account = await requestToPromise(accountStore.get(accountId));
      if (account === undefined) {
        throw new AccountNotFoundError();
      }

      if (
        !Number.isSafeInteger(account.closedBalanceCents) ||
        account.closedBalanceCents < 0
      ) {
        throw new DatabaseError(
          'The stored closed balance is invalid. The event was not recorded.',
        );
      }

      const closedBalanceCents =
        account.closedBalanceCents + normalized.amountCents;
      if (!Number.isSafeInteger(closedBalanceCents)) {
        throw new ValidationError(
          'amount',
          'This event would make the closed balance exceed the safe range.',
        );
      }
      if (closedBalanceCents < 0) {
        throw new ValidationError(
          'amount',
          normalized.type === 'withdrawal'
            ? 'This withdrawal would make the closed balance negative.'
            : 'This adjustment would make the closed balance negative.',
        );
      }

      const previousPeak = isSafeNonNegativeInteger(account.peakBalanceCents)
        ? account.peakBalanceCents
        : Math.max(
            isSafeNonNegativeInteger(account.initialBalanceCents)
              ? account.initialBalanceCents
              : 0,
            account.closedBalanceCents,
          );

      const entry = createLedgerEntry({
        id: createLedgerId(timestamp),
        accountId,
        type: normalized.type,
        amountCents: normalized.amountCents,
        balanceAfterCents: closedBalanceCents,
        occurredAt: nowIso,
        createdAt: nowIso,
        reason: normalized.reason,
      });

      const updatedAccount = {
        ...account,
        closedBalanceCents,
        peakBalanceCents: Math.max(previousPeak, closedBalanceCents),
        updatedAt: nowIso,
      };

      await requestToPromise(ledgerStore.add(entry));
      await requestToPromise(accountStore.put(updatedAccount));

      return { entry, account: updatedAccount };
    },
  );
}

export const recordLedgerEvent = recordBalanceEvent;

/**
 * Checks that an account's stored closed balance equals the sum of its ledger
 * entries. With `repair: true`, the account balance is restored from the
 * ledger inside the same transaction.
 */
export async function reconcileAccountLedger(
  db,
  accountId = PRIMARY_ACCOUNT_ID,
  { repair = false, now = () => new Date() } = {},
) {
  if (typeof accountId !== 'string' || accountId.trim().length === 0) {
    throw new ValidationError('accountId', 'An account is required.');
  }
  const timestamp = resolveNow(
    now,
    'A valid date is required to reconcile an account.',
  );
  const nowIso = timestamp.toISOString();

  return runTransaction(
    db,
    [STORES.ACCOUNTS, STORES.LEDGER_ENTRIES],
    repair ? 'readwrite' : 'readonly',
    async (transaction) => {
      const accountStore = transaction.objectStore(STORES.ACCOUNTS);
      const ledgerStore = transaction.objectStore(STORES.LEDGER_ENTRIES);

      const account = await requestToPromise(accountStore.get(accountId));
      if (account === undefined) {
        throw new AccountNotFoundError();
      }

      const entries = await requestToPromise(
        ledgerStore
          .index(INDEXES.LEDGER_BY_ACCOUNT_OCCURRED_AT)
          .getAll(accountLedgerRange(accountId)),
      );
      const ledgerBalanceCents = calculateLedgerBalanceCents(entries);
      const wasConsistent = ledgerBalanceCents === account.closedBalanceCents;

      let finalAccount = account;
      let repaired = false;

      if (repair && !wasConsistent) {
        if (ledgerBalanceCents < 0) {
          throw new DatabaseError(
            'The ledger total is negative and cannot be used to repair the balance.',
          );
        }
        const previousPeak = isSafeNonNegativeInteger(account.peakBalanceCents)
          ? account.peakBalanceCents
          : Math.max(
              isSafeNonNegativeInteger(account.initialBalanceCents)
                ? account.initialBalanceCents
                : 0,
              ledgerBalanceCents,
            );
        finalAccount = {
          ...account,
          closedBalanceCents: ledgerBalanceCents,
          peakBalanceCents: Math.max(
            previousPeak,
            isSafeNonNegativeInteger(account.initialBalanceCents)
              ? account.initialBalanceCents
              : 0,
            ledgerBalanceCents,
          ),
          updatedAt: nowIso,
        };
        await requestToPromise(accountStore.put(finalAccount));
        repaired = true;
      }

      return {
        accountId,
        account: finalAccount,
        entries,
        ledgerBalanceCents,
        accountBalanceCents: finalAccount.closedBalanceCents,
        isConsistent: ledgerBalanceCents === finalAccount.closedBalanceCents,
        repaired,
      };
    },
  );
}
