import { setActiveAccount, createAccount } from '../../src/db/accounts.js';
import { createInstrument } from '../../src/db/instruments.js';
import { recordBalanceEvent } from '../../src/db/ledger.js';
import { registerTrade } from '../../src/db/trades.js';
import {
  createAccountInput,
  openTestDb,
  tradeInput,
} from './milestone21.js';
import { instrumentInput } from './milestone3.js';

export const SPECIAL_ACCOUNT_NAME = 'حساب ویژه، "آلفا"';
export const SPECIAL_ADJUSTMENT_REASON = 'تعدیل دستی، "بررسی"\nخط دوم';
export const SPECIAL_DEPOSIT_REASON = 'واریز، "تست"';
export const SPECIAL_INSTRUMENT_NOTES = 'یادداشت، "تست"\nخط دوم';
export const BACKUP_NOW = new Date(2026, 11, 24, 12, 0, 0);

const SECOND_NOW = new Date('2026-12-22T09:10:00.000Z');
const PRIMARY_TRADE_ONE_NOW = new Date('2026-12-22T10:00:00.000Z');
const PRIMARY_TRADE_TWO_NOW = new Date('2026-12-23T10:00:00.000Z');
const SECOND_TRADE_NOW = new Date('2026-12-23T11:00:00.000Z');
const DEPOSIT_NOW = new Date('2026-12-23T12:00:00.000Z');
const WITHDRAWAL_NOW = new Date('2026-12-23T12:10:00.000Z');
const ADJUSTMENT_NOW = new Date('2026-12-23T12:20:00.000Z');
const SECOND_DEPOSIT_NOW = new Date('2026-12-23T12:30:00.000Z');
const INSTRUMENT_NOW = new Date('2026-12-23T13:00:00.000Z');

/**
 * Seeds two accounts with independent risk settings, three trades, ledger
 * activity with Persian/quoted/newline text, daily statistics, and verified /
 * unverified instrument specifications.
 */
export async function seedRichDatabase() {
  const { db, factory } = await openTestDb();

  const secondAccount = await createAccount(
    db,
    createAccountInput({
      name: SPECIAL_ACCOUNT_NAME,
      accountType: 'Personal',
      currency: 'EUR',
      initialBalance: '2500.00',
      riskPercent: '1.50',
      riskLimit: '25.00',
      drawdownLimit: '500.00',
    }),
    { now: () => SECOND_NOW },
  );

  const primaryTradeOne = await registerTrade(
    db,
    tradeInput({
      realizedPnl: '12.50',
      result: 'win',
      tradeDate: '2026-12-22',
    }),
    { now: () => PRIMARY_TRADE_ONE_NOW, accountId: 'primary' },
  );
  const primaryTradeTwo = await registerTrade(
    db,
    tradeInput({
      realizedPnl: '-5.25',
      result: 'loss',
      tradeDate: '2026-12-23',
    }),
    { now: () => PRIMARY_TRADE_TWO_NOW, accountId: 'primary' },
  );
  const secondTrade = await registerTrade(
    db,
    tradeInput({
      riskAmount: '7.50',
      realizedPnl: '0.00',
      result: 'breakeven',
      tradeDate: '2026-12-23',
    }),
    { now: () => SECOND_TRADE_NOW, accountId: secondAccount.id },
  );

  const deposit = await recordBalanceEvent(
    db,
    'primary',
    { type: 'deposit', amount: '100.00', reason: 'Deposit' },
    { now: () => DEPOSIT_NOW },
  );
  const withdrawal = await recordBalanceEvent(
    db,
    'primary',
    { type: 'withdrawal', amount: '40.00', reason: 'Withdrawal' },
    { now: () => WITHDRAWAL_NOW },
  );
  const adjustment = await recordBalanceEvent(
    db,
    'primary',
    {
      type: 'adjustment',
      amount: '-5.25',
      reason: SPECIAL_ADJUSTMENT_REASON,
    },
    { now: () => ADJUSTMENT_NOW },
  );
  const secondDeposit = await recordBalanceEvent(
    db,
    secondAccount.id,
    { type: 'deposit', amount: '25.25', reason: SPECIAL_DEPOSIT_REASON },
    { now: () => SECOND_DEPOSIT_NOW },
  );

  const verifiedInstrument = await createInstrument(
    db,
    instrumentInput({
      provider: 'Test Broker',
      symbol: 'EURUSD',
      source: 'Broker contract page, checked',
      notes: SPECIAL_INSTRUMENT_NOTES,
    }),
    { now: () => INSTRUMENT_NOW },
  );
  const unverifiedInstrument = await createInstrument(
    db,
    instrumentInput({
      provider: 'Second Broker',
      symbol: 'XAUUSD',
      instrumentType: 'metal',
      contractSize: '100',
      tickSize: '0.01',
      tickValue: '1',
      pricePrecision: '2',
      verificationStatus: 'unverified',
      notes: 'بررسی نشده',
    }),
    { now: () => INSTRUMENT_NOW },
  );

  // Keep the primary account active so exports and backups are proven to
  // include the non-active second account and its data.
  await setActiveAccount(db, 'primary', { now: () => SECOND_DEPOSIT_NOW });

  return {
    db,
    factory,
    secondAccount,
    primaryTradeOne: primaryTradeOne.trade,
    primaryTradeTwo: primaryTradeTwo.trade,
    secondTrade: secondTrade.trade,
    deposit: deposit.entry,
    withdrawal: withdrawal.entry,
    adjustment: adjustment.entry,
    secondDeposit: secondDeposit.entry,
    verifiedInstrument,
    unverifiedInstrument,
  };
}
