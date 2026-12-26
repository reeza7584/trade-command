import { openDatabase } from '../../src/db/idb.js';
import { createRegistrationKey } from '../../src/domain/trade.js';
import { createFakeIndexedDB } from './fake-indexeddb.js';
import { seedLegacyPrimaryAccount } from './legacy-fixture.js';

export { seedLegacyPrimaryAccount };

export const INITIAL_NOW = new Date('2026-12-22T09:00:00.000Z');
export const TRADE_NOW = new Date('2026-12-22T10:00:00.000Z');
export const TRADE_DATE = '2026-12-22';

export function tradeInput(overrides = {}, registrationKey = createRegistrationKey()) {
  return {
    symbol: 'EUR/USD',
    direction: 'buy',
    entryPrice: '1.0850',
    stopLoss: '1.0800',
    takeProfit: '1.0950',
    riskAmount: '5.00',
    realizedPnl: '12.50',
    result: 'win',
    tradeDate: TRADE_DATE,
    ...overrides,
    registrationKey,
  };
}

export async function openTestDb(factory = createFakeIndexedDB()) {
  const db = await openDatabase({ factory });
  await seedLegacyPrimaryAccount(db, { now: () => INITIAL_NOW });
  return { db, factory };
}

export async function openEmptyTestDb(factory = createFakeIndexedDB()) {
  const db = await openDatabase({ factory });
  return { db, factory };
}

export function createAccountInput(overrides = {}) {
  return {
    name: 'Personal Alpha',
    accountType: 'Personal',
    currency: 'EUR',
    initialBalance: '2500.00',
    riskPercent: '1.50',
    riskLimit: '25.00',
    drawdownLimit: '500.00',
    ...overrides,
  };
}
