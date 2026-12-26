import { APP_STATE_KEYS, STORES } from '../../src/db/schema.js';
import { createInitialLedgerEntry } from '../../src/domain/ledger.js';

/**
 * Test-only legacy fixture matching databases created by older app versions.
 * Production code never seeds this account on fresh installs; tests use it to
 * verify existing-data compatibility and account scoping.
 */
export const LEGACY_PRIMARY_CREATED_AT = new Date('2026-12-22T09:00:00.000Z');

export function legacyPrimaryAccount(now = LEGACY_PRIMARY_CREATED_AT) {
  const timestamp = now instanceof Date ? now : new Date(now);
  if (Number.isNaN(timestamp.getTime())) {
    throw new TypeError('A valid date is required to build the legacy fixture.');
  }
  const iso = timestamp.toISOString();
  return {
    id: 'primary',
    name: 'Zora FX',
    type: 'Two-Step Classic',
    accountType: 'Prop',
    currency: 'USD',
    initialBalanceCents: 100_000,
    closedBalanceCents: 100_000,
    peakBalanceCents: 100_000,
    riskBps: 50,
    riskLimitCents: 0,
    drawdownLimitCents: 0,
    createdAt: iso,
    updatedAt: iso,
  };
}

export function legacyPrimaryLedgerEntry(account) {
  return createInitialLedgerEntry(account);
}

export async function seedLegacyPrimaryAccount(
  db,
  { now = () => LEGACY_PRIMARY_CREATED_AT } = {},
) {
  const timestamp = now instanceof Date ? now : now();
  const account = legacyPrimaryAccount(timestamp);
  const entry = legacyPrimaryLedgerEntry(account);
  const iso = timestamp.toISOString();

  await new Promise((resolve, reject) => {
    const transaction = db.transaction(
      [STORES.ACCOUNTS, STORES.LEDGER_ENTRIES, STORES.APP_STATE],
      'readwrite',
    );
    transaction.oncomplete = () => resolve();
    transaction.onabort = () =>
      reject(transaction.error ?? new Error('Legacy fixture write aborted.'));
    transaction.objectStore(STORES.ACCOUNTS).put(account);
    transaction.objectStore(STORES.LEDGER_ENTRIES).put(entry);
    transaction.objectStore(STORES.APP_STATE).put({
      key: APP_STATE_KEYS.ACTIVE_ACCOUNT_ID,
      value: account.id,
      updatedAt: iso,
    });
  });

  return account;
}
