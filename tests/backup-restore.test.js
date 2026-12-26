import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  BACKUP_ERROR_CODES,
  BACKUP_FORMAT,
  BACKUP_FORMAT_VERSION,
  backupFilename,
  createBackupDocument,
  parseBackupText,
} from '../src/backup/backup-format.js';
import {
  getAccount,
  getActiveAccountId,
  listAccounts,
} from '../src/db/accounts.js';
import {
  createBackupFromDatabase,
  readAllData,
  restoreBackupToDatabase,
} from '../src/db/backup.js';
import { openDatabase } from '../src/db/idb.js';
import { createInstrument, listInstruments } from '../src/db/instruments.js';
import { STORES } from '../src/db/schema.js';
import { registerTrade } from '../src/db/trades.js';
import { SCHEMA_DATA_VERSION } from '../src/db/migrations.js';
import { createFakeIndexedDB } from './helpers/fake-indexeddb.js';
import { openTestDb, tradeInput } from './helpers/milestone21.js';
import { instrumentInput } from './helpers/milestone3.js';
import {
  BACKUP_NOW,
  SPECIAL_ACCOUNT_NAME,
  SPECIAL_ADJUSTMENT_REASON,
  SPECIAL_DEPOSIT_REASON,
  SPECIAL_INSTRUMENT_NOTES,
  seedRichDatabase,
} from './helpers/milestone4.js';

const PACKAGE_VERSION = JSON.parse(
  readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
).version;

function clone(value) {
  return structuredClone(value);
}

async function openTargetWithMarkerData() {
  const { db, factory } = await openTestDb();
  await registerTrade(
    db,
    tradeInput({
      symbol: 'GBPUSD',
      realizedPnl: '9.99',
      result: 'win',
      tradeDate: '2026-12-20',
    }),
    { now: () => new Date('2026-12-20T10:00:00.000Z') },
  );
  await createInstrument(
    db,
    instrumentInput({
      provider: 'Old Broker',
      symbol: 'GBPUSD',
      verificationStatus: 'unverified',
    }),
    { now: () => new Date('2026-12-20T11:00:00.000Z') },
  );
  return { db, factory };
}

test('backup export: includes every store, all accounts, independent risk settings, special text, and version metadata', async () => {
  const { db, secondAccount, primaryTradeOne } = await seedRichDatabase();
  const sourceSnapshot = await readAllData(db);
  const backup = await createBackupFromDatabase(db, {
    now: () => BACKUP_NOW,
    language: 'fa',
  });
  const document = backup.document;

  assert.equal(document.format, BACKUP_FORMAT);
  assert.equal(document.formatVersion, BACKUP_FORMAT_VERSION);
  assert.equal(document.exportedAt, BACKUP_NOW.toISOString());
  assert.equal(document.appVersion, PACKAGE_VERSION);
  assert.deepEqual(document.database, {
    name: 'trade-command',
    schemaVersion: 3,
    dataVersion: SCHEMA_DATA_VERSION,
  });
  assert.deepEqual(document.preferences, { language: 'fa' });

  assert.equal(document.data.accounts.length, 2);
  assert.equal(document.data.trades.length, 3);
  assert.equal(document.data.ledgerEntries.length, sourceSnapshot.ledgerEntries.length);
  assert.equal(document.data.dailyStats.length, 3);
  assert.equal(document.data.instruments.length, 2);
  assert.equal(document.data.appState.length, sourceSnapshot.appState.length);

  // Active account is primary, but the non-active second account is included
  // with its own risk settings and data.
  const active = document.data.appState.find(
    (record) => record.key === 'activeAccountId',
  );
  assert.equal(active.value, 'primary');
  const primary = document.data.accounts.find((account) => account.id === 'primary');
  const second = document.data.accounts.find(
    (account) => account.id === secondAccount.id,
  );
  assert.equal(primary.riskBps, 50);
  assert.equal(primary.currency, 'USD');
  assert.equal(second.name, SPECIAL_ACCOUNT_NAME);
  assert.equal(second.currency, 'EUR');
  assert.equal(second.riskBps, 150);
  assert.equal(second.riskLimitCents, 2_500);
  assert.equal(second.drawdownLimitCents, 50_000);
  assert.equal(second.initialBalanceCents, 250_000);
  assert.equal(second.closedBalanceCents, 252_525);
  assert.equal(second.peakBalanceCents, 252_525);

  assert.equal(primary.closedBalanceCents, 106_200);
  assert.equal(primary.peakBalanceCents, 110_725);

  const storedTrade = document.data.trades.find(
    (trade) => trade.id === primaryTradeOne.id,
  );
  assert.equal(storedTrade.entryPrice, '1.0850');
  assert.equal(storedTrade.stopLoss, '1.0800');
  assert.equal(storedTrade.takeProfit, '1.0950');
  assert.equal(storedTrade.riskAmountCents, 500);
  assert.equal(storedTrade.netPnlCents, 1_250);
  assert.equal(storedTrade.closedAt, '2026-12-22T00:00:00.000Z');

  const adjustment = document.data.ledgerEntries.find(
    (entry) => entry.type === 'adjustment' && entry.accountId === 'primary',
  );
  assert.equal(adjustment.reason, SPECIAL_ADJUSTMENT_REASON);
  assert.equal(adjustment.amountCents, -525);
  const secondDeposit = document.data.ledgerEntries.find(
    (entry) => entry.type === 'deposit' && entry.accountId === secondAccount.id,
  );
  assert.equal(secondDeposit.reason, SPECIAL_DEPOSIT_REASON);

  const verified = document.data.instruments.find(
    (instrument) => instrument.symbol === 'EURUSD',
  );
  assert.equal(verified.notes, SPECIAL_INSTRUMENT_NOTES);
  assert.equal(verified.verificationStatus, 'verified');
  assert.ok(verified.verifiedAt);
  const unverified = document.data.instruments.find(
    (instrument) => instrument.symbol === 'XAUUSD',
  );
  assert.equal(unverified.verificationStatus, 'unverified');
  assert.equal(unverified.verifiedAt, null);

  assert.match(backup.text, /^\{\n  "format": "trade-command-backup"/);
  assert.ok(backup.text.endsWith('\n'));

  const parsedWithoutBom = parseBackupText(`\uFEFF${backup.text}`);
  assert.deepEqual(parsedWithoutBom, document);
  assert.equal(
    backupFilename(new Date(document.exportedAt)),
    'trade-command-backup-2026-12-24.json',
  );

  db.close();
});

test('backup restore: full replacement round-trips every field and removes pre-existing data', async () => {
  const source = await seedRichDatabase();
  const backup = await createBackupFromDatabase(source.db, {
    now: () => BACKUP_NOW,
    language: 'fa',
  });
  const parsed = parseBackupText(backup.text);
  const sourceSnapshot = await readAllData(source.db);

  const target = await openTargetWithMarkerData();
  const beforeRestore = await readAllData(target.db);
  assert.ok(beforeRestore.trades.some((trade) => trade.symbol === 'GBPUSD'));

  const result = await restoreBackupToDatabase(target.db, parsed, {
    now: () => new Date('2026-12-25T08:00:00.000Z'),
  });

  assert.equal(result.exportedAt, BACKUP_NOW.toISOString());
  assert.equal(result.appVersion, PACKAGE_VERSION);
  assert.deepEqual(result.preferences, { language: 'fa' });
  assert.deepEqual(result.counts, {
    accounts: 2,
    trades: 3,
    instruments: 2,
    dailyStats: 3,
    ledgerEntries: sourceSnapshot.ledgerEntries.length,
    appState: beforeRestore.appState.length,
  });

  const restoredSnapshot = await readAllData(target.db);
  const rebuilt = createBackupDocument(restoredSnapshot, {
    now: BACKUP_NOW,
    language: 'fa',
  });
  assert.deepEqual(rebuilt, backup.document);

  assert.equal(await getActiveAccountId(target.db), 'primary');
  const accounts = await listAccounts(target.db);
  assert.equal(accounts.length, 2);
  assert.ok(accounts.some((account) => account.name === SPECIAL_ACCOUNT_NAME));
  const second = await getAccount(target.db, source.secondAccount.id);
  assert.equal(second.riskBps, 150);
  assert.equal(second.riskLimitCents, 2_500);
  assert.equal(second.closedBalanceCents, 252_525);
  const instruments = await listInstruments(target.db);
  assert.equal(instruments.length, 2);
  assert.ok(!instruments.some((instrument) => instrument.symbol === 'GBPUSD'));
  assert.ok(!restoredSnapshot.trades.some((trade) => trade.symbol === 'GBPUSD'));

  target.db.close();
  source.db.close();
});

test('backup restore: rejects malformed, incomplete, unsupported, duplicate, and reference-broken backups without changing data', async () => {
  const source = await seedRichDatabase();
  const backup = await createBackupFromDatabase(source.db, {
    now: () => BACKUP_NOW,
    language: 'en',
  });
  const valid = parseBackupText(backup.text);
  const target = await openTargetWithMarkerData();
  const before = await readAllData(target.db);

  const parseCases = [
    ['invalid JSON', '{not json', BACKUP_ERROR_CODES.INVALID_JSON],
    ['empty file', '   ', BACKUP_ERROR_CODES.INVALID_JSON],
    ['JSON array', '[]', BACKUP_ERROR_CODES.INVALID_FORMAT],
    ['JSON null', 'null', BACKUP_ERROR_CODES.INVALID_FORMAT],
  ];
  for (const [label, text, code] of parseCases) {
    assert.throws(
      () => parseBackupText(text),
      (error) => error?.name === 'BackupError' && error.code === code,
      `${label} should fail with ${code}`,
    );
  }

  const expectInvalidObject = async (label, mutate, code) => {
    const candidate = clone(valid);
    mutate(candidate);
    await assert.rejects(
      restoreBackupToDatabase(target.db, candidate),
      (error) => {
        assert.equal(error?.name, 'BackupError', label);
        assert.equal(error.code, code, label);
        return true;
      },
      label,
    );
    assert.deepEqual(
      await readAllData(target.db),
      before,
      `${label} must leave every store untouched`,
    );
  };

  await expectInvalidObject(
    'missing format',
    (candidate) => delete candidate.format,
    BACKUP_ERROR_CODES.INVALID_FORMAT,
  );
  await expectInvalidObject(
    'missing exportedAt',
    (candidate) => delete candidate.exportedAt,
    BACKUP_ERROR_CODES.INVALID_FORMAT,
  );
  await expectInvalidObject(
    'empty appVersion',
    (candidate) => {
      candidate.appVersion = '';
    },
    BACKUP_ERROR_CODES.INVALID_FORMAT,
  );
  await expectInvalidObject(
    'unsupported format version',
    (candidate) => {
      candidate.formatVersion = 2;
    },
    BACKUP_ERROR_CODES.UNSUPPORTED_VERSION,
  );
  await expectInvalidObject(
    'unsupported schema version',
    (candidate) => {
      candidate.database.schemaVersion = 2;
    },
    BACKUP_ERROR_CODES.UNSUPPORTED_VERSION,
  );
  await expectInvalidObject(
    'unsupported data version metadata',
    (candidate) => {
      candidate.database.dataVersion = 1;
    },
    BACKUP_ERROR_CODES.UNSUPPORTED_VERSION,
  );
  await expectInvalidObject(
    'unsupported stored data version',
    (candidate) => {
      candidate.data.appState.find(
        (record) => record.key === 'schemaDataVersion',
      ).value = 1;
    },
    BACKUP_ERROR_CODES.UNSUPPORTED_VERSION,
  );
  await expectInvalidObject(
    'unsupported language preference',
    (candidate) => {
      candidate.preferences.language = 'de';
    },
    BACKUP_ERROR_CODES.INVALID_FORMAT,
  );
  await expectInvalidObject(
    'missing accounts store',
    (candidate) => delete candidate.data.accounts,
    BACKUP_ERROR_CODES.INVALID_FORMAT,
  );
  await expectInvalidObject(
    'no accounts',
    (candidate) => {
      candidate.data.accounts = [];
    },
    BACKUP_ERROR_CODES.INVALID_FORMAT,
  );
  await expectInvalidObject(
    'duplicate account id',
    (candidate) => {
      candidate.data.accounts[1].id = candidate.data.accounts[0].id;
    },
    BACKUP_ERROR_CODES.INVALID_DATA,
  );
  await expectInvalidObject(
    'duplicate account name',
    (candidate) => {
      candidate.data.accounts[1].name = candidate.data.accounts[0].name;
    },
    BACKUP_ERROR_CODES.INVALID_DATA,
  );
  await expectInvalidObject(
    'duplicate trade id',
    (candidate) => {
      candidate.data.trades[1].id = candidate.data.trades[0].id;
    },
    BACKUP_ERROR_CODES.INVALID_DATA,
  );
  await expectInvalidObject(
    'duplicate trade registration key',
    (candidate) => {
      candidate.data.trades[1].registrationKey =
        candidate.data.trades[0].registrationKey;
    },
    BACKUP_ERROR_CODES.INVALID_DATA,
  );
  await expectInvalidObject(
    'trade referencing missing account',
    (candidate) => {
      candidate.data.trades[1].accountId = 'missing-account';
    },
    BACKUP_ERROR_CODES.INVALID_DATA,
  );
  await expectInvalidObject(
    'trade result inconsistent with stored P/L',
    (candidate) => {
      const trade = candidate.data.trades.find(
        (item) => item.result === 'breakeven',
      );
      trade.netPnlCents = 500;
    },
    BACKUP_ERROR_CODES.INVALID_FORMAT,
  );
  await expectInvalidObject(
    'duplicate instrument id',
    (candidate) => {
      candidate.data.instruments[1].id = candidate.data.instruments[0].id;
    },
    BACKUP_ERROR_CODES.INVALID_DATA,
  );
  await expectInvalidObject(
    'duplicate instrument provider/symbol',
    (candidate) => {
      candidate.data.instruments[1].provider =
        candidate.data.instruments[0].provider;
      candidate.data.instruments[1].symbol = candidate.data.instruments[0].symbol;
    },
    BACKUP_ERROR_CODES.INVALID_DATA,
  );
  await expectInvalidObject(
    'daily statistics mismatch',
    (candidate) => {
      candidate.data.dailyStats[0].tradeCount += 1;
    },
    BACKUP_ERROR_CODES.INVALID_DATA,
  );
  await expectInvalidObject(
    'missing daily statistics record',
    (candidate) => {
      candidate.data.dailyStats.pop();
    },
    BACKUP_ERROR_CODES.INVALID_DATA,
  );
  await expectInvalidObject(
    'duplicate ledger entry id',
    (candidate) => {
      candidate.data.ledgerEntries[1].id = candidate.data.ledgerEntries[0].id;
    },
    BACKUP_ERROR_CODES.INVALID_DATA,
  );
  await expectInvalidObject(
    'trade ledger entry crossing accounts',
    (candidate) => {
      const secondTrade = candidate.data.trades.find(
        (trade) => trade.accountId !== 'primary',
      );
      const primaryTradeEntry = candidate.data.ledgerEntries.find(
        (entry) =>
          entry.accountId === 'primary' && entry.type === 'trade_pnl',
      );
      primaryTradeEntry.tradeId = secondTrade.id;
    },
    BACKUP_ERROR_CODES.INVALID_DATA,
  );
  await expectInvalidObject(
    'ledger entry referencing missing trade',
    (candidate) => {
      const deposit = candidate.data.ledgerEntries.find(
        (entry) => entry.accountId === 'primary' && entry.type === 'deposit',
      );
      deposit.tradeId = 'missing-trade';
    },
    BACKUP_ERROR_CODES.INVALID_DATA,
  );
  await expectInvalidObject(
    'missing initial ledger entry',
    (candidate) => {
      candidate.data.ledgerEntries = candidate.data.ledgerEntries.filter(
        (entry) =>
          !(entry.accountId === 'primary' && entry.type === 'initial_balance'),
      );
    },
    BACKUP_ERROR_CODES.INVALID_DATA,
  );
  await expectInvalidObject(
    'withdrawal with positive amount',
    (candidate) => {
      const withdrawal = candidate.data.ledgerEntries.find(
        (entry) => entry.type === 'withdrawal',
      );
      withdrawal.amountCents = 4000;
    },
    BACKUP_ERROR_CODES.INVALID_FORMAT,
  );
  await expectInvalidObject(
    'ledger not reconciling with closed balance',
    (candidate) => {
      const account = candidate.data.accounts.find(
        (item) => item.id === 'primary',
      );
      account.closedBalanceCents += 1;
      account.peakBalanceCents = Math.max(
        account.peakBalanceCents,
        account.closedBalanceCents,
      );
    },
    BACKUP_ERROR_CODES.INVALID_DATA,
  );
  await expectInvalidObject(
    'missing active account state',
    (candidate) => {
      candidate.data.appState = candidate.data.appState.filter(
        (record) => record.key !== 'activeAccountId',
      );
    },
    BACKUP_ERROR_CODES.INVALID_FORMAT,
  );
  await expectInvalidObject(
    'active account referencing missing account',
    (candidate) => {
      candidate.data.appState.find(
        (record) => record.key === 'activeAccountId',
      ).value = 'missing-account';
    },
    BACKUP_ERROR_CODES.INVALID_DATA,
  );
  await expectInvalidObject(
    'duplicate app state key',
    (candidate) => {
      candidate.data.appState.push({
        ...candidate.data.appState[0],
        key: 'activeAccountId',
      });
    },
    BACKUP_ERROR_CODES.INVALID_DATA,
  );

  assert.deepEqual(await readAllData(target.db), before);

  target.db.close();
  source.db.close();
});

test('backup restore: an injected write failure after clearing rolls back every store atomically', async () => {
  const source = await seedRichDatabase();
  const valid = parseBackupText(
    (
      await createBackupFromDatabase(source.db, {
        now: () => BACKUP_NOW,
        language: 'fa',
      })
    ).text,
  );

  const target = await openTargetWithMarkerData();
  const before = await readAllData(target.db);

  // Fail at the very end of the restore, after all stores were cleared and
  // almost every replacement record was written.
  target.factory.setFailWrite(({ store, operation, record }) => {
    if (
      store === STORES.APP_STATE &&
      operation === 'add' &&
      record.key === 'schemaDataVersion'
    ) {
      return new Error('Injected restore failure');
    }
    return null;
  });

  await assert.rejects(
    restoreBackupToDatabase(target.db, valid),
    /Injected restore failure/,
  );
  assert.deepEqual(await readAllData(target.db), before);

  target.factory.setFailWrite(null);
  const result = await restoreBackupToDatabase(target.db, valid);
  assert.equal(result.counts.accounts, 2);
  const rebuilt = createBackupDocument(await readAllData(target.db), {
    now: BACKUP_NOW,
    language: 'fa',
  });
  assert.deepEqual(rebuilt, valid);

  target.db.close();
  source.db.close();
});

test('backup restore: a single-account backup restores without inventing stores or records', async () => {
  const { db, factory } = await openTestDb();
  const backup = await createBackupFromDatabase(db);
  const targetFactory = createFakeIndexedDB();
  const targetDb = await openDatabase({ factory: targetFactory });

  const result = await restoreBackupToDatabase(targetDb, backup.document);

  assert.deepEqual(result.counts, {
    accounts: 1,
    trades: 0,
    instruments: 0,
    dailyStats: 0,
    ledgerEntries: 1,
    appState: 2,
  });
  const rebuilt = createBackupDocument(await readAllData(targetDb));
  assert.deepEqual(rebuilt.data, backup.document.data);
  assert.equal((await listAccounts(targetDb)).length, 1);
  assert.equal((await listInstruments(targetDb)).length, 0);

  db.close();
  targetDb.close();
});
