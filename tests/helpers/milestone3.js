import { legacyPrimaryAccount } from './legacy-fixture.js';

export function accountFixture(overrides = {}) {
  return {
    ...legacyPrimaryAccount(new Date('2026-12-22T09:00:00.000Z')),
    ...overrides,
  };
}

export function eurusdSpec(overrides = {}) {
  return {
    id: 'spec-eurusd',
    provider: 'Test Broker',
    symbol: 'EURUSD',
    instrumentType: 'forex',
    contractSize: '100000',
    tickSize: '0.0001',
    tickValue: '10',
    quoteCurrency: 'USD',
    profitCurrency: 'USD',
    conversionCurrency: '',
    conversionRate: '',
    minVolume: '0.01',
    maxVolume: '100',
    volumeStep: '0.01',
    pricePrecision: 4,
    source: 'Test fixture',
    verificationStatus: 'verified',
    ...overrides,
  };
}

export function xauusdSpec(overrides = {}) {
  return {
    id: 'spec-xauusd',
    provider: 'Test Broker',
    symbol: 'XAUUSD',
    instrumentType: 'metal',
    contractSize: '100',
    tickSize: '0.01',
    tickValue: '1',
    quoteCurrency: 'USD',
    profitCurrency: 'USD',
    conversionCurrency: '',
    conversionRate: '',
    minVolume: '0.01',
    maxVolume: '50',
    volumeStep: '0.01',
    pricePrecision: 2,
    source: 'Test fixture',
    verificationStatus: 'verified',
    ...overrides,
  };
}

export function nas100Spec(overrides = {}) {
  return {
    id: 'spec-nas100',
    provider: 'Test Broker',
    symbol: 'NAS100',
    instrumentType: 'index',
    contractSize: '1',
    tickSize: '0.25',
    tickValue: '0.5',
    quoteCurrency: 'USD',
    profitCurrency: 'USD',
    conversionCurrency: '',
    conversionRate: '',
    minVolume: '0.1',
    maxVolume: '100',
    volumeStep: '0.1',
    pricePrecision: 2,
    source: 'Test fixture',
    verificationStatus: 'verified',
    ...overrides,
  };
}

export function btcusdSpec(overrides = {}) {
  return {
    id: 'spec-btcusd',
    provider: 'Test Broker',
    symbol: 'BTCUSD',
    instrumentType: 'crypto',
    contractSize: '1',
    tickSize: '0.5',
    tickValue: '0.5',
    quoteCurrency: 'USD',
    profitCurrency: 'USD',
    conversionCurrency: '',
    conversionRate: '',
    minVolume: '0.01',
    maxVolume: '10',
    volumeStep: '0.01',
    pricePrecision: 2,
    source: 'Test fixture',
    verificationStatus: 'verified',
    ...overrides,
  };
}

export function eurProfitSpec(overrides = {}) {
  return {
    id: 'spec-eurprofit',
    provider: 'Test Broker',
    symbol: 'TESTEUR',
    instrumentType: 'other',
    contractSize: '1',
    tickSize: '0.01',
    tickValue: '1',
    quoteCurrency: 'EUR',
    profitCurrency: 'EUR',
    conversionCurrency: 'USD',
    conversionRate: '1.10',
    minVolume: '0.01',
    maxVolume: '100',
    volumeStep: '0.01',
    pricePrecision: 2,
    source: 'Test fixture',
    verificationStatus: 'verified',
    ...overrides,
  };
}

export function instrumentInput(overrides = {}) {
  return {
    provider: 'Test Broker',
    symbol: 'EURUSD',
    instrumentType: 'forex',
    contractSize: '100000',
    tickSize: '0.0001',
    tickValue: '10',
    quoteCurrency: 'USD',
    profitCurrency: 'USD',
    conversionCurrency: '',
    conversionRate: '',
    minVolume: '0.01',
    maxVolume: '100',
    volumeStep: '0.01',
    pricePrecision: '4',
    source: 'Broker contract specifications page',
    verificationStatus: 'verified',
    notes: '',
    ...overrides,
  };
}
