import test from 'node:test';
import assert from 'node:assert/strict';

import { ValidationError } from '../src/calculations/errors.js';
import {
  copyInstrumentToProvider,
  createInstrument,
  deleteInstrument,
  getInstrument,
  getInstrumentByProviderSymbol,
  listInstruments,
  updateInstrument,
  InstrumentNotFoundError,
} from '../src/db/instruments.js';
import { openTestDb } from './helpers/milestone21.js';
import { instrumentInput } from './helpers/milestone3.js';

const NOW = new Date('2026-12-22T09:00:00.000Z');

test('instrument specs: no specifications are seeded and listing starts empty', async () => {
  const { db } = await openTestDb();
  const instruments = await listInstruments(db);
  assert.deepEqual(instruments, []);
});

test('instrument specs: create, read, list and normalize provider-aware records', async () => {
  const { db } = await openTestDb();
  const created = await createInstrument(
    db,
    instrumentInput({
      provider: '  Test Broker  ',
      symbol: ' eurusd ',
      instrumentType: 'FOREX',
      pricePrecision: '4',
    }),
    { now: () => NOW },
  );

  assert.match(created.id, /^instrument-/);
  assert.equal(created.provider, 'Test Broker');
  assert.equal(created.symbol, 'EURUSD');
  assert.equal(created.instrumentType, 'forex');
  assert.equal(created.contractSize, '100000');
  assert.equal(created.tickSize, '0.0001');
  assert.equal(created.tickValue, '10');
  assert.equal(created.pricePrecision, 4);
  assert.equal(created.verificationStatus, 'verified');
  assert.equal(created.verifiedAt, NOW.toISOString());
  assert.equal(created.createdAt, NOW.toISOString());
  assert.equal(created.updatedAt, NOW.toISOString());

  const loaded = await getInstrument(db, created.id);
  assert.deepEqual(loaded, created);

  const byProviderSymbol = await getInstrumentByProviderSymbol(
    db,
    'Test Broker',
    'EURUSD',
  );
  assert.deepEqual(byProviderSymbol, created);

  const listed = await listInstruments(db);
  assert.equal(listed.length, 1);
  assert.equal(listed[0].id, created.id);
});

test('instrument specs: allows the same symbol at different providers but rejects duplicates per provider', async () => {
  const { db } = await openTestDb();
  const first = await createInstrument(
    db,
    instrumentInput({ provider: 'Broker A', symbol: 'XAUUSD', instrumentType: 'metal' }),
    { now: () => NOW },
  );
  const second = await createInstrument(
    db,
    instrumentInput({ provider: 'Broker B', symbol: 'XAUUSD', instrumentType: 'metal' }),
    { now: () => NOW },
  );

  assert.notEqual(first.id, second.id);
  assert.equal((await listInstruments(db)).length, 2);

  await assert.rejects(
    createInstrument(
      db,
      instrumentInput({ provider: 'broker a', symbol: 'xauusd' }),
      { now: () => NOW },
    ),
    (error) =>
      error instanceof ValidationError &&
      error.field === 'provider' &&
      /already exists/.test(error.message),
  );
  assert.equal((await listInstruments(db)).length, 2);
});

test('instrument specs: validation requires explicit contract details and never fills defaults', async () => {
  const { db } = await openTestDb();

  const cases = [
    [{ provider: '' }, 'provider'],
    [{ symbol: '' }, 'symbol'],
    [{ instrumentType: 'future' }, 'instrumentType'],
    [{ contractSize: '' }, 'contractSize'],
    [{ contractSize: '0' }, 'contractSize'],
    [{ tickSize: '-0.01' }, 'tickSize'],
    [{ tickValue: 'abc' }, 'tickValue'],
    [{ quoteCurrency: 'US' }, 'quoteCurrency'],
    [{ profitCurrency: 'US$' }, 'profitCurrency'],
    [{ conversionCurrency: 'USD', conversionRate: '' }, 'conversionRate'],
    [{ conversionCurrency: '', conversionRate: '1.1' }, 'conversionCurrency'],
    [{ minVolume: '2', maxVolume: '1' }, 'minVolume'],
    [{ volumeStep: '2', maxVolume: '1' }, 'volumeStep'],
    [{ pricePrecision: '13' }, 'pricePrecision'],
    [{ pricePrecision: '4.5' }, 'pricePrecision'],
    [{ source: '' }, 'source'],
    [{ verificationStatus: 'trusted' }, 'verificationStatus'],
  ];

  for (const [override, field] of cases) {
    await assert.rejects(
      createInstrument(db, instrumentInput(override), { now: () => NOW }),
      (error) => error instanceof ValidationError && error.field === field,
      `expected ${field} validation error for ${JSON.stringify(override)}`,
    );
  }

  assert.equal((await listInstruments(db)).length, 0);
});

test('instrument specs: update edits values, preserves createdAt and re-verifies status', async () => {
  const { db } = await openTestDb();
  const created = await createInstrument(db, instrumentInput(), {
    now: () => NOW,
  });
  const later = new Date('2026-12-23T09:00:00.000Z');

  const updated = await updateInstrument(
    db,
    created.id,
    instrumentInput({
      tickValue: '12',
      minVolume: '0.10',
      verificationStatus: 'unverified',
    }),
    { now: () => later },
  );

  assert.equal(updated.id, created.id);
  assert.equal(updated.createdAt, created.createdAt);
  assert.equal(updated.updatedAt, later.toISOString());
  assert.equal(updated.tickValue, '12');
  assert.equal(updated.minVolume, '0.10');
  assert.equal(updated.verificationStatus, 'unverified');
  assert.equal(updated.verifiedAt, null);

  const reverified = await updateInstrument(
    db,
    created.id,
    instrumentInput({ verificationStatus: 'verified' }),
    { now: () => new Date('2026-12-24T09:00:00.000Z') },
  );
  assert.equal(reverified.verifiedAt, '2026-12-24T09:00:00.000Z');

  await assert.rejects(
    updateInstrument(
      db,
      'missing-id',
      instrumentInput(),
      { now: () => later },
    ),
    (error) => error instanceof InstrumentNotFoundError,
  );
});

test('instrument specs: update rejects moving a spec onto another provider symbol pair', async () => {
  const { db } = await openTestDb();
  await createInstrument(
    db,
    instrumentInput({ provider: 'Broker A', symbol: 'EURUSD' }),
    { now: () => NOW },
  );
  const second = await createInstrument(
    db,
    instrumentInput({ provider: 'Broker B', symbol: 'EURUSD' }),
    { now: () => NOW },
  );

  await assert.rejects(
    updateInstrument(
      db,
      second.id,
      instrumentInput({ provider: 'Broker A', symbol: 'EURUSD' }),
      { now: () => NOW },
    ),
    (error) => error instanceof ValidationError && error.field === 'provider',
  );
});

test('instrument specs: delete removes only the requested specification', async () => {
  const { db } = await openTestDb();
  const first = await createInstrument(
    db,
    instrumentInput({ provider: 'Broker A', symbol: 'EURUSD' }),
    { now: () => NOW },
  );
  const second = await createInstrument(
    db,
    instrumentInput({ provider: 'Broker B', symbol: 'EURUSD' }),
    { now: () => NOW },
  );

  const removed = await deleteInstrument(db, first.id, { now: () => NOW });
  assert.equal(removed.id, first.id);
  assert.equal(await getInstrument(db, first.id), undefined);
  assert.equal((await getInstrument(db, second.id)).id, second.id);

  await assert.rejects(
    deleteInstrument(db, first.id, { now: () => NOW }),
    (error) => error instanceof InstrumentNotFoundError,
  );
});

test('instrument specs: copying to another provider starts unverified and keeps economic values', async () => {
  const { db } = await openTestDb();
  const source = await createInstrument(db, instrumentInput(), {
    now: () => NOW,
  });
  const copied = await copyInstrumentToProvider(
    db,
    source.id,
    'Second Broker',
    { now: () => new Date('2026-12-23T09:00:00.000Z') },
  );

  assert.notEqual(copied.id, source.id);
  assert.equal(copied.provider, 'Second Broker');
  assert.equal(copied.symbol, source.symbol);
  assert.equal(copied.contractSize, source.contractSize);
  assert.equal(copied.tickSize, source.tickSize);
  assert.equal(copied.tickValue, source.tickValue);
  assert.equal(copied.verificationStatus, 'unverified');
  assert.equal(copied.verifiedAt, null);
  assert.match(copied.source, /Copied from Test Broker EURUSD/);

  await assert.rejects(
    copyInstrumentToProvider(db, source.id, 'Test Broker', { now: () => NOW }),
    (error) => error instanceof ValidationError && error.field === 'provider',
  );
  await assert.rejects(
    copyInstrumentToProvider(db, 'missing-id', 'Broker C', { now: () => NOW }),
    (error) => error instanceof InstrumentNotFoundError,
  );
});

test('instrument specs: failed writes roll back atomically', async () => {
  const { db, factory } = await openTestDb();
  factory.setFailWrite(({ operation }) =>
    operation === 'add' ? new Error('disk full') : null,
  );
  await assert.rejects(
    createInstrument(db, instrumentInput(), { now: () => NOW }),
    /disk full/,
  );
  factory.setFailWrite(null);
  assert.deepEqual(await listInstruments(db), []);
});
