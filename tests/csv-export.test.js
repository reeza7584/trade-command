import test from 'node:test';
import assert from 'node:assert/strict';

import {
  CSV_COLUMNS,
  UTF8_BOM,
  buildCsvExport,
  escapeCsvValue,
} from '../src/backup/csv.js';
import {
  SPECIAL_ACCOUNT_NAME,
  SPECIAL_ADJUSTMENT_REASON,
  SPECIAL_DEPOSIT_REASON,
  SPECIAL_INSTRUMENT_NOTES,
  seedRichDatabase,
} from './helpers/milestone4.js';

const EXPORT_DATE = new Date(2026, 11, 24, 12, 0, 0);

/** Minimal RFC-4180 parser used to verify complete CSV round-trips. */
function parseCsv(content) {
  assert.ok(content.startsWith(UTF8_BOM), 'CSV must start with a UTF-8 BOM');
  const text = content.slice(UTF8_BOM.length);
  assert.ok(text.endsWith('\r\n'), 'CSV must end with CRLF');
  const body = text.slice(0, -2);
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let index = 0; index < body.length; index += 1) {
    const char = body[index];
    if (quoted) {
      if (char === '"') {
        if (body[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          quoted = false;
        }
      } else {
        field += char;
      }
    } else if (char === '"') {
      assert.equal(field, '', 'a quote may only begin an empty field');
      quoted = true;
    } else if (char === ',') {
      row.push(field);
      field = '';
    } else if (char === '\r' && body[index + 1] === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      index += 1;
    } else {
      assert.notEqual(char, '\n', 'bare LF is not allowed outside quotes');
      assert.notEqual(char, '\r', 'bare CR is not allowed outside quotes');
      field += char;
    }
  }
  assert.equal(quoted, false, 'unterminated quoted field');
  row.push(field);
  rows.push(row);
  return rows;
}

function toObjects(content) {
  const [header, ...rows] = parseCsv(content);
  return rows.map((row) => {
    assert.equal(row.length, header.length, 'every row matches the header width');
    return Object.fromEntries(header.map((column, index) => [column, row[index]]));
  });
}

function assertHeaders(content, kind) {
  const [header] = parseCsv(content);
  assert.deepEqual(header, [...CSV_COLUMNS[kind]]);
  for (const column of header) {
    assert.match(column, /^(stored|calculated)_[a-z0-9_]+$/);
  }
}

test('csv escaping quotes commas, quotes, and line breaks correctly', () => {
  assert.equal(escapeCsvValue('plain'), 'plain');
  assert.equal(escapeCsvValue(''), '');
  assert.equal(escapeCsvValue(null), '');
  assert.equal(escapeCsvValue(undefined), '');
  assert.equal(escapeCsvValue('a,b'), '"a,b"');
  assert.equal(escapeCsvValue('say "hi"'), '"say ""hi"""');
  assert.equal(escapeCsvValue('line 1\nline 2'), '"line 1\nline 2"');
  assert.equal(escapeCsvValue('line 1\r\nline 2'), '"line 1\r\nline 2"');
  assert.equal(escapeCsvValue('فارسی، تست'), 'فارسی، تست');
});

test('csv trades export: active account scope contains only the active account with exact stored values', async () => {
  const { readAllData } = await import('../src/db/backup.js');
  const source = await seedRichDatabase();
  const snapshot = await readAllData(source.db);
  const { primaryTradeOne, primaryTradeTwo, db } = source;

  const active = buildCsvExport('trades', snapshot, {
    accountId: 'primary',
    now: EXPORT_DATE,
  });
  assert.equal(active.filename, 'trade-command-trades-primary-2026-12-24.csv');
  assert.equal(active.mimeType, 'text/csv;charset=utf-8');
  assert.equal(active.rowCount, 2);
  assertHeaders(active.content, 'trades');
  assert.ok(active.content.startsWith(`${UTF8_BOM}stored_account_id,`));
  const activeRows = toObjects(active.content);
  assert.equal(activeRows.length, 2);
  assert.ok(activeRows.every((row) => row.stored_account_id === 'primary'));
  assert.ok(activeRows.every((row) => row.stored_account_name === 'Zora FX'));
  assert.deepEqual(
    activeRows.map((row) => row.stored_trade_id),
    [primaryTradeOne.id, primaryTradeTwo.id],
  );

  const first = activeRows[0];
  assert.equal(first.stored_symbol, 'EUR/USD');
  assert.equal(first.stored_direction, 'buy');
  assert.equal(first.stored_entry_price, '1.0850');
  assert.equal(first.stored_stop_loss, '1.0800');
  assert.equal(first.stored_take_profit, '1.0950');
  assert.equal(first.stored_risk_amount, '5.00');
  assert.equal(first.stored_net_pnl, '12.50');
  assert.equal(first.stored_result, 'win');
  assert.equal(first.stored_trade_date, '2026-12-22');
  assert.equal(first.stored_closed_at, '2026-12-22T00:00:00.000Z');
  assert.equal(first.stored_registration_key, primaryTradeOne.registrationKey);
  assert.equal(activeRows[1].stored_net_pnl, '-5.25');
  assert.equal(activeRows[1].stored_result, 'loss');

  const all = buildCsvExport('trades', snapshot, {
    accountId: null,
    now: EXPORT_DATE,
  });
  assert.equal(all.filename, 'trade-command-trades-all-accounts-2026-12-24.csv');
  assert.equal(all.rowCount, 3);
  assertHeaders(all.content, 'trades');
  const allRows = toObjects(all.content);
  const secondRows = allRows.filter(
    (row) => row.stored_account_id !== 'primary',
  );
  assert.equal(secondRows.length, 1);
  assert.equal(secondRows[0].stored_account_name, SPECIAL_ACCOUNT_NAME);
  assert.equal(secondRows[0].stored_risk_amount, '7.50');
  assert.equal(secondRows[0].stored_net_pnl, '0.00');
  assert.equal(secondRows[0].stored_result, 'breakeven');

  db.close();
});

test('csv ledger export: account scope, special characters, multiline fields, and exact balances', async () => {
  const { readAllData } = await import('../src/db/backup.js');
  const source = await seedRichDatabase();
  const snapshot = await readAllData(source.db);
  const secondAccountId = source.secondAccount.id;

  const primaryCsv = buildCsvExport('ledger', snapshot, {
    accountId: 'primary',
    now: EXPORT_DATE,
  });
  assert.equal(primaryCsv.filename, 'trade-command-ledger-primary-2026-12-24.csv');
  assertHeaders(primaryCsv.content, 'ledger');
  assert.equal(primaryCsv.rowCount, 6);
  const primaryRows = toObjects(primaryCsv.content);
  assert.ok(primaryRows.every((row) => row.stored_account_id === 'primary'));

  const adjustment = primaryRows.find((row) => row.stored_type === 'adjustment');
  assert.equal(adjustment.stored_reason, SPECIAL_ADJUSTMENT_REASON);
  assert.equal(adjustment.stored_amount, '-5.25');
  assert.equal(adjustment.stored_balance_after, '1062.00');
  // The raw CSV must contain a quoted field with doubled quotes and the
  // embedded newline rather than a split record.
  assert.ok(
    primaryCsv.content.includes(
      '"تعدیل دستی، ""بررسی""\nخط دوم"',
    ),
  );

  const deposit = primaryRows.find((row) => row.stored_type === 'deposit');
  assert.equal(deposit.stored_amount, '100.00');
  assert.equal(deposit.stored_operation, '');
  const tradeEntry = primaryRows.find((row) => row.stored_type === 'trade_pnl');
  assert.match(tradeEntry.stored_trade_id, /^trade-/);
  assert.equal(tradeEntry.stored_trade_date, '2026-12-22');
  assert.equal(tradeEntry.stored_operation, 'register');

  const secondCsv = buildCsvExport('ledger', snapshot, {
    accountId: secondAccountId,
    now: EXPORT_DATE,
  });
  const secondRows = toObjects(secondCsv.content);
  assert.equal(secondRows.length, 3);
  assert.ok(secondRows.every((row) => row.stored_account_id === secondAccountId));
  const secondDeposit = secondRows.find((row) => row.stored_type === 'deposit');
  assert.equal(secondDeposit.stored_reason, SPECIAL_DEPOSIT_REASON);
  assert.equal(secondDeposit.stored_trade_id, '');
  assert.equal(secondDeposit.stored_balance_after, '2525.25');

  const all = buildCsvExport('ledger', snapshot, {
    accountId: null,
    now: EXPORT_DATE,
  });
  assert.equal(all.rowCount, snapshot.ledgerEntries.length);
  const allRows = toObjects(all.content);
  assert.equal(allRows.length, snapshot.ledgerEntries.length);
  assert.ok(
    allRows.some((row) => row.stored_account_name === SPECIAL_ACCOUNT_NAME),
  );

  source.db.close();
});

test('csv account summary: one row per selected account with stored and calculated columns kept distinct', async () => {
  const { readAllData } = await import('../src/db/backup.js');
  const source = await seedRichDatabase();
  const snapshot = await readAllData(source.db);
  const secondAccountId = source.secondAccount.id;

  const all = buildCsvExport('summary', snapshot, {
    accountId: null,
    now: EXPORT_DATE,
  });
  assert.equal(
    all.filename,
    'trade-command-account-summary-all-accounts-2026-12-24.csv',
  );
  assertHeaders(all.content, 'summary');
  assert.equal(all.rowCount, 2);
  const rows = toObjects(all.content);
  assert.equal(rows.length, 2);

  const primary = rows.find((row) => row.stored_account_id === 'primary');
  assert.equal(primary.stored_account_name, 'Zora FX');
  assert.equal(primary.stored_account_type, 'Prop');
  assert.equal(primary.stored_type_label, 'Two-Step Classic');
  assert.equal(primary.stored_currency, 'USD');
  assert.equal(primary.stored_initial_balance, '1000.00');
  assert.equal(primary.stored_closed_balance, '1062.00');
  assert.equal(primary.stored_peak_balance, '1107.25');
  assert.equal(primary.stored_risk_percent, '0.50');
  assert.equal(primary.stored_risk_limit, '0.00');
  assert.equal(primary.stored_drawdown_limit, '0.00');
  // Calculated from the stored trades and ledger entries, not read from the
  // stored account balance fields.
  assert.equal(primary.calculated_trade_count, '2');
  assert.equal(primary.calculated_win_count, '1');
  assert.equal(primary.calculated_loss_count, '1');
  assert.equal(primary.calculated_breakeven_count, '0');
  assert.equal(primary.calculated_win_rate_percent, '50');
  assert.equal(primary.calculated_net_pnl, '7.25');
  assert.equal(primary.calculated_ledger_entry_count, '6');
  assert.equal(primary.calculated_ledger_balance, '1062.00');
  assert.equal(primary.calculated_account_ledger_difference, '0.00');
  assert.equal(primary.calculated_ledger_matches_closed_balance, 'true');

  const second = rows.find((row) => row.stored_account_id === secondAccountId);
  assert.equal(second.stored_account_name, SPECIAL_ACCOUNT_NAME);
  assert.equal(second.stored_account_type, 'Personal');
  assert.equal(second.stored_currency, 'EUR');
  assert.equal(second.stored_initial_balance, '2500.00');
  assert.equal(second.stored_closed_balance, '2525.25');
  assert.equal(second.stored_peak_balance, '2525.25');
  assert.equal(second.stored_risk_percent, '1.50');
  assert.equal(second.stored_risk_limit, '25.00');
  assert.equal(second.stored_drawdown_limit, '500.00');
  assert.equal(second.calculated_trade_count, '1');
  assert.equal(second.calculated_win_count, '0');
  assert.equal(second.calculated_loss_count, '0');
  assert.equal(second.calculated_breakeven_count, '1');
  assert.equal(second.calculated_win_rate_percent, '0');
  assert.equal(second.calculated_net_pnl, '0.00');
  assert.equal(second.calculated_ledger_entry_count, '3');
  assert.equal(second.calculated_ledger_balance, '2525.25');
  assert.equal(second.calculated_account_ledger_difference, '0.00');
  assert.equal(second.calculated_ledger_matches_closed_balance, 'true');

  const active = buildCsvExport('summary', snapshot, {
    accountId: secondAccountId,
    now: EXPORT_DATE,
  });
  assert.equal(
    active.filename,
    `trade-command-account-summary-${secondAccountId}-2026-12-24.csv`,
  );
  assert.equal(active.rowCount, 1);
  const [secondOnly] = toObjects(active.content);
  assert.equal(secondOnly.stored_account_id, secondAccountId);

  source.db.close();
});

test('csv summary and ledger roll up all accounts when the active account is not the only one', async () => {
  const { readAllData } = await import('../src/db/backup.js');
  const source = await seedRichDatabase();
  const snapshot = await readAllData(source.db);

  // A stored balance that disagrees with the ledger is reported in calculated
  // columns without rewriting the stored balance value.
  const adjusted = structuredClone(snapshot);
  const account = adjusted.accounts.find((item) => item.id === 'primary');
  account.closedBalanceCents += 100;
  account.peakBalanceCents = Math.max(
    account.peakBalanceCents,
    account.closedBalanceCents,
  );
  const summary = toObjects(
    buildCsvExport('summary', adjusted, {
      accountId: 'primary',
      now: EXPORT_DATE,
    }).content,
  );
  assert.equal(summary.length, 1);
  assert.equal(summary[0].stored_closed_balance, '1063.00');
  assert.equal(summary[0].calculated_ledger_balance, '1062.00');
  assert.equal(summary[0].calculated_account_ledger_difference, '1.00');
  assert.equal(summary[0].calculated_ledger_matches_closed_balance, 'false');

  source.db.close();
});

test('csv export: empty selections still produce headers with a BOM and reject unknown accounts or kinds', async () => {
  const snapshot = {
    accounts: [
      {
        id: 'solo',
        name: 'Solo, "One"',
        accountType: 'Prop',
        type: 'Classic',
        currency: 'USD',
        initialBalanceCents: 100000,
        closedBalanceCents: 100000,
        peakBalanceCents: 100000,
        riskBps: 50,
        riskLimitCents: 500,
        drawdownLimitCents: 5000,
        createdAt: '2026-12-22T09:00:00.000Z',
        updatedAt: '2026-12-22T09:00:00.000Z',
      },
    ],
    trades: [],
    ledgerEntries: [],
  };

  for (const kind of ['trades', 'ledger']) {
    const result = buildCsvExport(kind, snapshot, {
      accountId: 'solo',
      now: EXPORT_DATE,
    });
    assert.equal(result.rowCount, 0);
    assert.equal(result.content, `${UTF8_BOM}${CSV_COLUMNS[kind].join(',')}\r\n`);
  }

  const summary = buildCsvExport('summary', snapshot, {
    accountId: null,
    now: EXPORT_DATE,
  });
  assert.equal(summary.rowCount, 1);
  const [row] = toObjects(summary.content);
  assert.equal(row.stored_account_name, 'Solo, "One"');
  assert.equal(row.calculated_trade_count, '0');
  assert.equal(row.calculated_win_rate_percent, '0');
  assert.equal(row.calculated_net_pnl, '0.00');
  assert.equal(row.calculated_ledger_balance, '0.00');
  assert.equal(row.calculated_ledger_matches_closed_balance, 'false');

  assert.throws(
    () => buildCsvExport('trades', snapshot, { accountId: 'missing' }),
    (error) => error.code === 'CSV_ACCOUNT_NOT_FOUND',
  );
  assert.throws(() => buildCsvExport('unknown', snapshot), /Unsupported CSV/);
});
