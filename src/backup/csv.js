import { summarizeJournal } from '../journal/trade-stats.js';
import {
  bpsToPercentString,
  centsToDecimalString,
  compareStrings,
} from './values.js';

export const UTF8_BOM = '\uFEFF';

export const CSV_COLUMNS = Object.freeze({
  trades: Object.freeze([
    'stored_account_id',
    'stored_account_name',
    'stored_trade_id',
    'stored_symbol',
    'stored_direction',
    'stored_entry_price',
    'stored_stop_loss',
    'stored_take_profit',
    'stored_risk_amount',
    'stored_net_pnl',
    'stored_result',
    'stored_trade_date',
    'stored_closed_at',
    'stored_created_at',
    'stored_updated_at',
    'stored_registration_key',
  ]),
  ledger: Object.freeze([
    'stored_account_id',
    'stored_account_name',
    'stored_entry_id',
    'stored_type',
    'stored_amount',
    'stored_balance_after',
    'stored_occurred_at',
    'stored_created_at',
    'stored_trade_id',
    'stored_trade_date',
    'stored_operation',
    'stored_reason',
  ]),
  summary: Object.freeze([
    'stored_account_id',
    'stored_account_name',
    'stored_account_type',
    'stored_type_label',
    'stored_currency',
    'stored_initial_balance',
    'stored_closed_balance',
    'stored_peak_balance',
    'stored_risk_percent',
    'stored_risk_limit',
    'stored_drawdown_limit',
    'stored_created_at',
    'stored_updated_at',
    'calculated_trade_count',
    'calculated_win_count',
    'calculated_loss_count',
    'calculated_breakeven_count',
    'calculated_win_rate_percent',
    'calculated_net_pnl',
    'calculated_ledger_entry_count',
    'calculated_ledger_balance',
    'calculated_account_ledger_difference',
    'calculated_ledger_matches_closed_balance',
  ]),
});

const EMPTY_VALUE = '';

export function escapeCsvValue(value) {
  if (value === null || value === undefined) {
    return EMPTY_VALUE;
  }
  const text = String(value);
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

/**
 * Produces a UTF-8-BOM CSV document with fixed headers and CRLF line endings.
 * Every row is emitted even when no data rows exist.
 */
export function serializeCsv(columns, rows) {
  const header = columns.map((column) => escapeCsvValue(column)).join(',');
  const lines = rows.map((row) =>
    columns
      .map((column) =>
        escapeCsvValue(Object.hasOwn(row, column) ? row[column] : ''),
      )
      .join(','),
  );
  return `${UTF8_BOM}${[header, ...lines].join('\r\n')}\r\n`;
}

function accountMap(accounts) {
  return new Map(accounts.map((account) => [account.id, account]));
}

function selectAccounts(accounts, accountId) {
  if (accountId === null || accountId === undefined) {
    return [...accounts].sort((first, second) =>
      compareStrings(first.name, second.name),
    );
  }
  const selected = accounts.find((account) => account.id === accountId);
  if (!selected) {
    const error = new Error('The selected account for export was not found.');
    error.code = 'CSV_ACCOUNT_NOT_FOUND';
    throw error;
  }
  return [selected];
}

function selectAccountIds(selectedAccounts) {
  return new Set(selectedAccounts.map((account) => account.id));
}

function tradeRows(trades, accountsById) {
  return trades
    .map((trade) => {
      const account = accountsById.get(trade.accountId);
      return {
        accountName: account?.name ?? '',
        trade,
      };
    })
    .sort((first, second) => {
      const accountComparison = compareStrings(
        first.accountName,
        second.accountName,
      );
      if (accountComparison !== 0) {
        return accountComparison;
      }
      const dateComparison = compareStrings(
        first.trade.closedAt,
        second.trade.closedAt,
      );
      if (dateComparison !== 0) {
        return dateComparison;
      }
      return compareStrings(first.trade.id, second.trade.id);
    })
    .map(({ accountName, trade }) => ({
      stored_account_id: trade.accountId,
      stored_account_name: accountName,
      stored_trade_id: trade.id,
      stored_symbol: trade.symbol,
      stored_direction: trade.direction,
      stored_entry_price: trade.entryPrice,
      stored_stop_loss: trade.stopLoss,
      stored_take_profit: trade.takeProfit,
      stored_risk_amount: centsToDecimalString(trade.riskAmountCents),
      stored_net_pnl: centsToDecimalString(trade.netPnlCents),
      stored_result: trade.result,
      stored_trade_date: trade.tradeDate,
      stored_closed_at: trade.closedAt,
      stored_created_at: trade.createdAt,
      stored_updated_at: trade.updatedAt ?? '',
      stored_registration_key: trade.registrationKey,
    }));
}

function ledgerRows(entries, accountsById) {
  return entries
    .map((entry) => ({
      accountName: accountsById.get(entry.accountId)?.name ?? '',
      entry,
    }))
    .sort((first, second) => {
      const accountComparison = compareStrings(
        first.accountName,
        second.accountName,
      );
      if (accountComparison !== 0) {
        return accountComparison;
      }
      const dateComparison = compareStrings(
        first.entry.occurredAt,
        second.entry.occurredAt,
      );
      if (dateComparison !== 0) {
        return dateComparison;
      }
      return compareStrings(first.entry.id, second.entry.id);
    })
    .map(({ accountName, entry }) => ({
      stored_account_id: entry.accountId,
      stored_account_name: accountName,
      stored_entry_id: entry.id,
      stored_type: entry.type,
      stored_amount: centsToDecimalString(entry.amountCents),
      stored_balance_after: centsToDecimalString(entry.balanceAfterCents),
      stored_occurred_at: entry.occurredAt,
      stored_created_at: entry.createdAt,
      stored_trade_id: entry.tradeId ?? '',
      stored_trade_date: entry.tradeDate ?? '',
      stored_operation: entry.operation ?? '',
      stored_reason: entry.reason ?? '',
    }));
}

function sumCents(entries) {
  let total = 0;
  for (const entry of entries) {
    total += entry.amountCents;
  }
  return total === 0 ? 0 : total;
}

function summaryRows(selectedAccounts, trades, ledgerEntries) {
  return selectedAccounts.map((account) => {
    const accountTrades = trades.filter(
      (trade) => trade.accountId === account.id,
    );
    const accountEntries = ledgerEntries.filter(
      (entry) => entry.accountId === account.id,
    );
    const journal = summarizeJournal(accountTrades);
    const ledgerBalanceCents = sumCents(accountEntries);
    return {
      stored_account_id: account.id,
      stored_account_name: account.name,
      stored_account_type: account.accountType,
      stored_type_label: account.type,
      stored_currency: account.currency,
      stored_initial_balance: centsToDecimalString(account.initialBalanceCents),
      stored_closed_balance: centsToDecimalString(account.closedBalanceCents),
      stored_peak_balance: centsToDecimalString(account.peakBalanceCents),
      stored_risk_percent: bpsToPercentString(account.riskBps),
      stored_risk_limit: centsToDecimalString(account.riskLimitCents),
      stored_drawdown_limit: centsToDecimalString(account.drawdownLimitCents),
      stored_created_at: account.createdAt,
      stored_updated_at: account.updatedAt,
      calculated_trade_count: journal.totalTrades,
      calculated_win_count: journal.wins,
      calculated_loss_count: journal.losses,
      calculated_breakeven_count: journal.breakeven,
      calculated_win_rate_percent: String(journal.winRatePercent),
      calculated_net_pnl: centsToDecimalString(journal.netPnlCents),
      calculated_ledger_entry_count: accountEntries.length,
      calculated_ledger_balance: centsToDecimalString(ledgerBalanceCents),
      calculated_account_ledger_difference: centsToDecimalString(
        account.closedBalanceCents - ledgerBalanceCents,
      ),
      calculated_ledger_matches_closed_balance:
        account.closedBalanceCents === ledgerBalanceCents ? 'true' : 'false',
    };
  });
}

function localDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function safeFileSegment(value) {
  return String(value).replace(/[^A-Za-z0-9_-]/g, '-');
}

function csvFilename(kind, accountId, now) {
  const date = now instanceof Date ? now : new Date(now);
  if (Number.isNaN(date.getTime())) {
    throw new TypeError('A valid date is required for the CSV filename.');
  }
  const kindLabel =
    kind === 'trades'
      ? 'trades'
      : kind === 'ledger'
        ? 'ledger'
        : 'account-summary';
  const scopeLabel =
    accountId === null || accountId === undefined
      ? 'all-accounts'
      : safeFileSegment(accountId);
  return `trade-command-${kindLabel}-${scopeLabel}-${localDateKey(date)}.csv`;
}

/**
 * Builds one of the three supported CSV exports from a complete data snapshot.
 * `accountId: null` exports all accounts; otherwise only that account's rows.
 */
export function buildCsvExport(
  kind,
  snapshot,
  { accountId = null, now = new Date() } = {},
) {
  const columns = CSV_COLUMNS[kind];
  if (!columns) {
    throw new TypeError(`Unsupported CSV export kind "${kind}".`);
  }
  const accounts = Array.isArray(snapshot?.accounts) ? snapshot.accounts : [];
  const trades = Array.isArray(snapshot?.trades) ? snapshot.trades : [];
  const ledgerEntries = Array.isArray(snapshot?.ledgerEntries)
    ? snapshot.ledgerEntries
    : [];

  const selectedAccounts = selectAccounts(accounts, accountId);
  const selectedIds = selectAccountIds(selectedAccounts);
  const accountsById = accountMap(accounts);

  let rows;
  if (kind === 'trades') {
    rows = tradeRows(
      trades.filter((trade) => selectedIds.has(trade.accountId)),
      accountsById,
    );
  } else if (kind === 'ledger') {
    rows = ledgerRows(
      ledgerEntries.filter((entry) => selectedIds.has(entry.accountId)),
      accountsById,
    );
  } else {
    rows = summaryRows(selectedAccounts, trades, ledgerEntries);
  }

  return {
    content: serializeCsv(columns, rows),
    filename: csvFilename(kind, accountId, now),
    mimeType: 'text/csv;charset=utf-8',
    rowCount: rows.length,
    columns: [...columns],
  };
}
