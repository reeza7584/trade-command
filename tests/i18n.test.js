import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  LANGUAGES,
  LANGUAGE_STORAGE_KEY,
  applyDocumentLanguage,
  applyStaticTranslations,
  en,
  fa,
  getLanguage,
  isRtl,
  resetLanguageCacheForTests,
  setLanguage,
  staticFa,
  t,
  translateRuntimeMessage,
} from '../src/i18n/index.js';
import {
  formatDecimalValue,
  formatInstrumentSource,
  formatLtr,
  formatMoneyCents,
  formatNumber,
  formatPercentValue,
  formatRiskPercent,
  formatSignedMoneyCents,
  formatWinRatePercent,
} from '../src/ui/formatters.js';

const LTR_ISOLATE_START = '\u2066';
const LTR_ISOLATE_END = '\u2069';

function withMockStorage(initial = {}) {
  const store = new Map(Object.entries(initial));
  const previous = globalThis.localStorage;
  globalThis.localStorage = {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => {
      store.set(key, String(value));
    },
    removeItem: (key) => {
      store.delete(key);
    },
    clear: () => store.clear(),
  };
  return {
    store,
    restore() {
      if (previous === undefined) {
        delete globalThis.localStorage;
      } else {
        globalThis.localStorage = previous;
      }
    },
  };
}

function withMockDocument() {
  const previous = globalThis.document;
  const description = {
    value: 'English description',
    getAttribute(name) {
      return name === 'content' ? this.value : null;
    },
    setAttribute(name, value) {
      if (name === 'content') {
        this.value = String(value);
      }
    },
  };
  const documentElement = { lang: '', dir: '' };
  globalThis.document = {
    documentElement,
    querySelector(selector) {
      return selector === 'meta[name="description"]' ? description : null;
    },
  };
  return {
    description,
    documentElement,
    restore() {
      if (previous === undefined) {
        delete globalThis.document;
      } else {
        globalThis.document = previous;
      }
    },
  };
}

function textNode(value) {
  return { nodeType: 3, nodeValue: value };
}

function element(tagName, attributes = {}, children = []) {
  const attrs = new Map(Object.entries(attributes));
  return {
    nodeType: 1,
    tagName: tagName.toUpperCase(),
    childNodes: children,
    hasAttribute(name) {
      return attrs.has(name);
    },
    getAttribute(name) {
      return attrs.has(name) ? attrs.get(name) : null;
    },
    setAttribute(name, value) {
      attrs.set(name, String(value));
    },
    attributes: attrs,
  };
}

test('i18n dictionaries: English and Persian have identical non-empty keys', () => {
  assert.deepEqual(LANGUAGES, ['en', 'fa']);
  assert.deepEqual(Object.keys(fa).sort(), Object.keys(en).sort());
  for (const key of Object.keys(en)) {
    assert.equal(typeof en[key], 'string', `en.${key}`);
    assert.ok(en[key].trim().length > 0, `en.${key} should not be empty`);
    assert.equal(typeof fa[key], 'string', `fa.${key}`);
    assert.ok(fa[key].trim().length > 0, `fa.${key} should not be empty`);
  }
  for (const [source, translated] of Object.entries(staticFa)) {
    assert.ok(translated.trim().length > 0, `staticFa["${source}"]`);
  }
});

test('i18n static dictionary covers every translatable string in index.html', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const body = html.slice(html.indexOf('<body'));
  const withoutScripts = body
    .replace(/<script[\s\S]*?<\/script>/g, ' ')
    .replace(/<style[\s\S]*?<\/style>/g, ' ');
  const strings = new Set();
  const normalize = (value) =>
    value
      .replace(/&amp;/g, '&')
      .replace(/&quot;/g, '"')
      .replace(/\s+/g, ' ')
      .trim();

  let match;
  const textPattern = />([^<]+)</g;
  while ((match = textPattern.exec(withoutScripts))) {
    const value = normalize(match[1]);
    if (value) {
      strings.add(value);
    }
  }
  const attrPattern = /(?:placeholder|aria-label|title)="([^"]+)"/g;
  while ((match = attrPattern.exec(withoutScripts))) {
    const value = normalize(match[1]);
    if (value) {
      strings.add(value);
    }
  }

  const technicalOrBrand = new Set([
    'TRADE COMMAND',
    'English',
    'فارسی',
    '—',
    ')',
    '×',
    'USD',
    'EUR/USD',
    'XAUUSD',
    '0 / 0',
  ]);
  const missing = [...strings].filter((value) => {
    if (Object.hasOwn(staticFa, value) || technicalOrBrand.has(value)) {
      return false;
    }
    // Numbers, prices, lots, percentages and other financial tokens are
    // intentionally kept in their technical form.
    return !/^[-+]?[$]?\d+(?:[.,/]\d+)*(?:%)?$/.test(value);
  });

  assert.deepEqual(missing, []);
});

test('i18n t(): translates, interpolates, handles plurals, and falls back safely', () => {
  const storage = withMockStorage();
  try {
    setLanguage('en', { persist: false });
    assert.equal(t('nav.overview'), 'Overview');
    assert.equal(
      t('common.entries', { count: '1', _count: 1 }),
      '1 entry',
    );
    assert.equal(
      t('common.entries', { count: '2', _count: 2 }),
      '2 entries',
    );
    assert.equal(t('missing.key'), 'missing.key');

    setLanguage('fa', { persist: false });
    assert.equal(t('nav.overview'), fa['nav.overview']);
    assert.equal(
      t('common.entries', { count: '۱', _count: 1 }),
      '۱ مورد',
    );
    assert.equal(
      t('common.entries', { count: '۲', _count: 2 }),
      '۲ مورد',
    );
    assert.equal(
      t('calculator.riskState.exceedsBudgetMessage', {
        loss: 'x',
        riskPercent: 'y',
        budget: 'z',
        excess: 'w',
      }),
      fa['calculator.riskState.exceedsBudgetMessage']
        .replace('{loss}', 'x')
        .replace('{riskPercent}', 'y')
        .replace('{budget}', 'z')
        .replace('{excess}', 'w'),
    );
  } finally {
    storage.restore();
    setLanguage('en', { persist: false });
  }
});

test('i18n runtime messages: Persian translates domain messages and never leaks unknown English', () => {
  const storage = withMockStorage();
  try {
    setLanguage('en', { persist: false });
    const original = 'Calculated risk $25.00 exceeds the effective risk budget of $5.00.';
    assert.equal(translateRuntimeMessage(original), original);

    setLanguage('fa', { persist: false });
    const translated = translateRuntimeMessage(original);
    assert.notEqual(translated, original);
    assert.match(translated, /بودجه ریسک مؤثر/);
    assert.match(
      translateRuntimeMessage('Enter an account name.'),
      /نام حساب/,
    );
    const requestTranslated = translateRuntimeMessage(
      'Requested risk $10.00 exceeds the account permitted budget $5.00. Using $5.00.',
    );
    assert.match(requestTranslated, /ریسک درخواستی/);
    const wrappedTranslated = translateRuntimeMessage(
      'Initial balance: Use digits with up to 2 decimal places (for example 1250.50).',
    );
    assert.match(wrappedTranslated, /موجودی اولیه/);
    assert.match(wrappedTranslated, /رقم اعشار/);

    const fallback = translateRuntimeMessage('Completely unexpected failure xyz');
    assert.notEqual(fallback, 'Completely unexpected failure xyz');
    assert.match(fallback, /[\u0600-\u06FF]/);
    assert.doesNotMatch(fallback, /[A-Za-z]{3,}/);
  } finally {
    storage.restore();
    setLanguage('en', { persist: false });
  }
});

test('i18n language persistence and RTL/LTR document switching', () => {
  const storage = withMockStorage();
  const dom = withMockDocument();
  try {
    resetLanguageCacheForTests();
    setLanguage('en');
    assert.equal(getLanguage(), 'en');
    assert.equal(isRtl(), false);
    assert.equal(dom.documentElement.lang, 'en');
    assert.equal(dom.documentElement.dir, 'ltr');
    assert.equal(storage.store.get(LANGUAGE_STORAGE_KEY), 'en');
    assert.equal(dom.description.value, 'English description');

    setLanguage('fa');
    assert.equal(getLanguage(), 'fa');
    assert.equal(isRtl(), true);
    assert.equal(dom.documentElement.lang, 'fa');
    assert.equal(dom.documentElement.dir, 'rtl');
    assert.equal(storage.store.get(LANGUAGE_STORAGE_KEY), 'fa');
    assert.equal(dom.description.value, fa['meta.description']);

    // Simulate reload/offline start: in-memory cache is reset and only
    // localStorage survives.
    resetLanguageCacheForTests();
    assert.equal(getLanguage(), 'fa');
    assert.equal(isRtl(), true);
    applyDocumentLanguage('fa');
    assert.equal(dom.documentElement.dir, 'rtl');
    assert.equal(dom.description.value, fa['meta.description']);

    setLanguage('en');
    assert.equal(getLanguage(), 'en');
    assert.equal(dom.documentElement.dir, 'ltr');
    assert.equal(storage.store.get(LANGUAGE_STORAGE_KEY), 'en');
    assert.equal(dom.description.value, 'English description');
  } finally {
    dom.restore();
    storage.restore();
    resetLanguageCacheForTests();
    setLanguage('en', { persist: false });
  }
});

test('i18n static shell translation switches text and attributes while preserving dynamic content', () => {
  const storage = withMockStorage();
  const dom = withMockDocument();
  try {
    resetLanguageCacheForTests();
    const heading = element('h2', {}, [textNode('Account')]);
    const input = element('input', {
      placeholder: 'Account name',
      'aria-label': 'Active account',
    });
    const symbol = element('span', {}, [textNode('XAUUSD')]);
    const dynamic = element('span', {}, [textNode('Ready')]);
    const template = element('template');
    template.content = {
      nodeType: 11,
      childNodes: [element('button', {}, [textNode('Cancel')])],
    };
    const root = element('div', {}, [heading, input, symbol, dynamic, template]);

    applyStaticTranslations(root, 'en');
    assert.equal(heading.childNodes[0].nodeValue, 'Account');
    assert.equal(input.getAttribute('placeholder'), 'Account name');

    setLanguage('fa');
    applyStaticTranslations(root, 'fa');
    assert.equal(heading.childNodes[0].nodeValue, staticFa.Account);
    assert.equal(input.getAttribute('placeholder'), staticFa['Account name']);
    assert.equal(
      input.getAttribute('aria-label'),
      staticFa['Active account'],
    );
    assert.equal(symbol.childNodes[0].nodeValue, 'XAUUSD');
    assert.equal(
      template.content.childNodes[0].childNodes[0].nodeValue,
      staticFa.Cancel,
    );

    // A dynamically updated node must not be overwritten by static English.
    dynamic.childNodes[0].nodeValue = 'Dynamic value';
    applyStaticTranslations(root, 'en');
    assert.equal(heading.childNodes[0].nodeValue, 'Account');
    assert.equal(input.getAttribute('placeholder'), 'Account name');
    assert.equal(dynamic.childNodes[0].nodeValue, 'Dynamic value');
  } finally {
    dom.restore();
    storage.restore();
    resetLanguageCacheForTests();
    setLanguage('en', { persist: false });
  }
});

test('i18n formatters: English LTR and Persian RTL mixed-direction financial formatting', () => {
  const storage = withMockStorage();
  try {
    setLanguage('en', { persist: false });
    assert.equal(formatLtr('XAUUSD'), 'XAUUSD');
    assert.equal(formatDecimalValue('1.0850'), '1.0850');
    assert.equal(formatMoneyCents(2_500, 'USD'), '$25.00');
    assert.equal(formatPercentValue('2.50'), '2.50%');
    assert.equal(formatRiskPercent(50), '0.50%');
    assert.equal(formatNumber(1234), '1234');
    assert.equal(formatWinRatePercent(50), '50%');
    assert.equal(formatSignedMoneyCents(500, 'USD'), '+$5.00');

    setLanguage('fa', { persist: false });
    const ltrSymbol = formatLtr('XAUUSD');
    assert.equal(ltrSymbol, `${LTR_ISOLATE_START}XAUUSD${LTR_ISOLATE_END}`);

    const decimal = formatDecimalValue('1.0850');
    assert.ok(decimal.startsWith(LTR_ISOLATE_START));
    assert.ok(decimal.endsWith(LTR_ISOLATE_END));
    assert.match(decimal, /[۰-۹]/);
    assert.doesNotMatch(decimal, /[0-9]/);
    assert.ok(decimal.includes('٫'));

    const money = formatMoneyCents(2_500, 'USD');
    assert.ok(money.startsWith(LTR_ISOLATE_START));
    assert.ok(money.endsWith(LTR_ISOLATE_END));
    assert.match(money, /[۰-۹]/);
    assert.doesNotMatch(money, /[0-9]/);

    const signed = formatSignedMoneyCents(500, 'USD');
    assert.ok(signed.includes('+'));
    assert.ok(signed.startsWith(LTR_ISOLATE_START));

    const percent = formatPercentValue('2.50');
    assert.ok(percent.startsWith(LTR_ISOLATE_START));
    assert.match(percent, /[۰-۹]/);
    assert.ok(percent.includes('٪'));

    const risk = formatRiskPercent(50);
    assert.ok(risk.startsWith(LTR_ISOLATE_START));
    assert.match(risk, /[۰-۹]/);
    assert.ok(risk.includes('٪'));

    assert.match(formatNumber(1234), /[۰-۹]/);
    assert.ok(formatWinRatePercent(50).includes('٪'));

    const copiedSource = formatInstrumentSource(
      'Copied from Test Broker EURUSD: Broker contract page 2026-12-22',
    );
    assert.match(copiedSource, /کپی‌شده از/);
    assert.match(copiedSource, /EURUSD/);
    assert.match(copiedSource, /Broker contract page 2026-12-22/);

    setLanguage('en', { persist: false });
    assert.equal(
      formatInstrumentSource(
        'Copied from Test Broker EURUSD: Broker contract page 2026-12-22',
      ),
      'Copied from Test Broker EURUSD: Broker contract page 2026-12-22',
    );
    assert.equal(formatInstrumentSource('Broker statement'), 'Broker statement');
  } finally {
    storage.restore();
    setLanguage('en', { persist: false });
  }
});
