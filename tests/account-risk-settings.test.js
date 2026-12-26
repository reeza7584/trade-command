import test from 'node:test';
import assert from 'node:assert/strict';

import { ValidationError } from '../src/calculations/errors.js';
import { calculatePositionPlan } from '../src/calculations/position-engine.js';
import { calculateAccountRisk } from '../src/calculations/risk-engine.js';
import {
  createAccount,
  getAccount,
  getActiveAccountId,
  listAccounts,
  setActiveAccount,
  updateAccount,
} from '../src/db/accounts.js';
import { openDatabase } from '../src/db/idb.js';
import { STORES } from '../src/db/schema.js';
import { validateNewAccountInput } from '../src/domain/account.js';
import { deriveRiskVisual } from '../src/ui/risk-visual.js';
import { createFakeIndexedDB } from './helpers/fake-indexeddb.js';
import {
  INITIAL_NOW,
  createAccountInput,
  openTestDb,
  tradeInput,
} from './helpers/milestone21.js';
import { accountFixture, eurusdSpec } from './helpers/milestone3.js';

const SECOND_NOW = new Date('2026-12-22T09:30:00.000Z');
const THIRD_NOW = new Date('2026-12-22T09:45:00.000Z');

function plan(account, overrides = {}) {
  return calculatePositionPlan({
    account,
    instrument: eurusdSpec(),
    direction: 'buy',
    ...overrides,
  });
}

test('account risk settings: new accounts require an explicit risk percentage (no hidden 50 bps default)', () => {
  assert.throws(
    () => validateNewAccountInput({ ...createAccountInput(), riskPercent: undefined }),
    (error) =>
      error instanceof ValidationError && error.field === 'riskPercent',
  );
  assert.throws(
    () => validateNewAccountInput({ ...createAccountInput(), riskPercent: '' }),
    (error) =>
      error instanceof ValidationError && error.field === 'riskPercent',
  );

  const explicit = validateNewAccountInput({
    ...createAccountInput({ riskPercent: '0.25' }),
  });
  assert.equal(explicit.riskBps, 25);

  // Seeded Zora FX still retains its original 0.50% configuration.
  const seeded = validateNewAccountInput({
    name: 'Seeded Check',
    accountType: 'Prop',
    initialBalance: '1000.00',
    riskPercent: '0.50',
  });
  assert.equal(seeded.riskBps, 50);
});

test('account risk settings: each account keeps its own base risk percentage and budget', async () => {
  const { db } = await openTestDb();

  const halfPercent = await createAccount(
    db,
    createAccountInput({
      name: 'Half Percent',
      currency: 'USD',
      initialBalance: '1000.00',
      riskPercent: '0.50',
      riskLimit: '',
    }),
    { now: () => SECOND_NOW },
  );
  const quarterPercent = await createAccount(
    db,
    createAccountInput({
      name: 'Quarter Percent',
      currency: 'USD',
      initialBalance: '1000.00',
      riskPercent: '0.25',
      riskLimit: '',
    }),
    { now: () => THIRD_NOW },
  );

  assert.equal(halfPercent.riskBps, 50);
  assert.equal(quarterPercent.riskBps, 25);
  assert.equal(calculateAccountRisk(halfPercent).riskCents, 500);
  assert.equal(calculateAccountRisk(quarterPercent).riskCents, 250);

  const zora = await getAccount(db, 'primary');
  assert.equal(zora.riskBps, 50);
  assert.equal(calculateAccountRisk(zora).riskCents, 500);
});

test('account risk settings: editing one account risk never changes another account', async () => {
  const { db } = await openTestDb();
  const second = await createAccount(
    db,
    createAccountInput({
      name: 'Personal',
      currency: 'USD',
      initialBalance: '1000.00',
      riskPercent: '0.50',
      riskLimit: '',
    }),
    { now: () => SECOND_NOW },
  );

  const updated = await updateAccount(
    db,
    second.id,
    { riskPercent: '2.00' },
    { now: () => new Date('2026-12-22T10:00:00.000Z') },
  );
  assert.equal(updated.riskBps, 200);
  assert.equal(calculateAccountRisk(updated).riskCents, 2_000);

  const zora = await getAccount(db, 'primary');
  assert.equal(zora.riskBps, 50);
  assert.equal(calculateAccountRisk(zora).riskCents, 500);

  const third = await createAccount(
    db,
    createAccountInput({
      name: 'Third',
      currency: 'USD',
      initialBalance: '1000.00',
      riskPercent: '0.25',
      riskLimit: '',
    }),
    { now: () => THIRD_NOW },
  );
  assert.equal(third.riskBps, 25);
  assert.equal((await getAccount(db, second.id)).riskBps, 200);
  assert.equal((await getAccount(db, 'primary')).riskBps, 50);
});

test('account risk settings: effective risk budget follows selected account after switching', async () => {
  const { db } = await openTestDb();
  const quarter = await createAccount(
    db,
    createAccountInput({
      name: 'Conservative',
      currency: 'USD',
      initialBalance: '1000.00',
      riskPercent: '0.25',
      riskLimit: '',
    }),
    { now: () => SECOND_NOW },
  );

  // Add a closed trade so the budget uses the latest closed balance.
  const { registerTrade } = await import('../src/db/trades.js');
  await registerTrade(
    db,
    tradeInput({ realizedPnl: '200.00', result: 'win' }),
    { now: () => new Date('2026-12-22T10:00:00.000Z'), accountId: quarter.id },
  );

  const conservative = await getAccount(db, quarter.id);
  assert.equal(conservative.closedBalanceCents, 120_000);
  assert.equal(calculateAccountRisk(conservative).riskCents, 300);

  await setActiveAccount(db, 'primary', { now: () => SECOND_NOW });
  assert.equal(await getActiveAccountId(db), 'primary');
  const zora = await getAccount(db, 'primary');
  assert.equal(calculateAccountRisk(zora).riskCents, 500);

  await setActiveAccount(db, quarter.id, { now: () => SECOND_NOW });
  assert.equal(await getActiveAccountId(db), quarter.id);
  assert.equal(
    calculateAccountRisk(await getAccount(db, quarter.id)).riskCents,
    300,
  );

  const inputs = {
    entryPrice: '1.0850',
    stopLoss: '1.0800',
    takeProfit: '1.0950',
    positionSize: '0.01',
  };

  // Same $5 potential loss: within Zora's $5 budget, exceeds the
  // conservative account's $3 budget.
  const zoraVisual = deriveRiskVisual(plan(zora, inputs), { currency: 'USD' });
  assert.equal(zoraVisual.state, 'withinBudget');
  const conservativeVisual = deriveRiskVisual(plan(conservative, inputs), {
    currency: 'USD',
  });
  assert.equal(conservativeVisual.state, 'exceedsBudget');
  assert.equal(conservativeVisual.budgetCents, 300);
  assert.equal(conservativeVisual.lossCents, 500);
});

test('account risk settings: reopening local storage preserves existing risk settings and data', async () => {
  const factory = createFakeIndexedDB();
  const { db } = await openTestDb(factory);
  const custom = await createAccount(
    db,
    createAccountInput({
      name: 'Preserved Settings',
      currency: 'USD',
      initialBalance: '5000.00',
      riskPercent: '0.75',
      riskLimit: '40.00',
      drawdownLimit: '250.00',
    }),
    { now: () => SECOND_NOW },
  );
  db.close();

  const reopened = await openDatabase({ factory });
  const accounts = await listAccounts(reopened);
  assert.equal(accounts.length, 2);

  const preserved = await getAccount(reopened, custom.id);
  assert.equal(preserved.riskBps, 75);
  assert.equal(preserved.riskLimitCents, 4_000);
  assert.equal(preserved.drawdownLimitCents, 25_000);
  assert.equal(preserved.closedBalanceCents, 500_000);

  const zora = await getAccount(reopened, 'primary');
  assert.equal(zora.riskBps, 50);
  assert.equal(zora.riskLimitCents, 0);
  reopened.close();
});

test('account risk settings: stored accounts with custom risk percentages are not overwritten on startup', async () => {
  const factory = createFakeIndexedDB();
  const { db } = await openTestDb(factory);
  const custom = await createAccount(
    db,
    createAccountInput({
      name: 'Existing Custom',
      currency: 'USD',
      initialBalance: '1000.00',
      riskPercent: '0.25',
      riskLimit: '',
    }),
    { now: () => SECOND_NOW },
  );

  // Simulate an existing v3 database whose account records are already stored.
  const raw = await new Promise((resolve, reject) => {
    const request = factory.open('trade-command', 3);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
  const before = await new Promise((resolve, reject) => {
    const tx = raw.transaction([STORES.ACCOUNTS], 'readonly');
    const req = tx.objectStore(STORES.ACCOUNTS).get(custom.id);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  raw.close();
  assert.equal(before.riskBps, 25);
  db.close();

  const reopened = await openDatabase({ factory });
  const after = await getAccount(reopened, custom.id);
  assert.equal(after.riskBps, 25);
  assert.equal(calculateAccountRisk(after).riskCents, 250);
  reopened.close();
});

test('account risk settings: additional account restrictions still cap the effective budget', async () => {
  const { db } = await openTestDb();
  const restricted = await createAccount(
    db,
    createAccountInput({
      name: 'Restricted',
      currency: 'USD',
      initialBalance: '1000.00',
      riskPercent: '2.00',
      riskLimit: '3.00',
      drawdownLimit: '',
    }),
    { now: () => SECOND_NOW },
  );

  const risk = calculateAccountRisk(restricted);
  assert.equal(risk.riskBps, 200);
  assert.equal(risk.riskLimitCents, 300);
  assert.equal(risk.riskCents, 300);
  assert.equal(risk.limitApplied, true);

  const result = plan(restricted, {
    entryPrice: '1.0850',
    stopLoss: '1.0830',
    riskAmount: '10.00',
  });
  assert.equal(result.riskBudget.baseRiskCents, 2_000);
  assert.equal(result.riskBudget.effectiveCents, 300);
  assert.equal(result.riskBudget.requestedExceedsAccount, true);
  assert.equal(
    deriveRiskVisual(result, { currency: 'USD' }).state,
    'exceedsRestrictions',
  );

  // Removing the restriction restores the account's own 2% risk budget.
  const unrestricted = await updateAccount(
    db,
    restricted.id,
    { riskLimit: '' },
    { now: () => THIRD_NOW },
  );
  assert.equal(unrestricted.riskBps, 200);
  assert.equal(calculateAccountRisk(unrestricted).riskCents, 2_000);
  assert.equal(calculateAccountRisk(unrestricted).limitApplied, false);

  const zora = await getAccount(db, 'primary');
  assert.equal(zora.riskBps, 50);
  assert.equal(calculateAccountRisk(zora).riskCents, 500);
});

test('account risk settings: seeded default account configuration remains unchanged', async () => {
  const { db } = await openTestDb();
  const account = await getAccount(db, 'primary');
  assert.equal(account.name, 'Zora FX');
  assert.equal(account.riskBps, 50);
  assert.equal(account.riskLimitCents, 0);
  assert.equal(account.drawdownLimitCents, 0);
  assert.equal(calculateAccountRisk(accountFixture()).riskCents, 500);
});
