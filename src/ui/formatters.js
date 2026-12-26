import { getLanguage, getLocale, t } from '../i18n/index.js';

const moneyFormatters = new Map();
const dateFormatters = new Map();

function getMoneyFormatter(currency) {
  const language = getLanguage();
  const cacheKey = `${language}:${currency}`;
  let formatter = moneyFormatters.get(cacheKey);

  if (!formatter) {
    formatter = new Intl.NumberFormat(getLocale(), {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    moneyFormatters.set(cacheKey, formatter);
  }

  return formatter;
}

function getDateFormatter(key, options) {
  const language = getLanguage();
  const cacheKey = `${language}:${key}`;
  let formatter = dateFormatters.get(cacheKey);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(getLocale(), options);
    dateFormatters.set(cacheKey, formatter);
  }
  return formatter;
}

/**
 * Keeps technical/financial tokens (symbols, prices, currency codes) in LTR
 * order inside Persian RTL text without changing the underlying value.
 */
export function formatLtr(value) {
  const text = String(value ?? '');
  return getLanguage() === 'fa' ? `\u2066${text}\u2069` : text;
}

export function formatNumber(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return String(value ?? '');
  }
  if (getLanguage() !== 'fa') {
    return String(value);
  }
  return new Intl.NumberFormat('fa-IR').format(value);
}

/**
 * Formats decimal-valued technical/financial strings (prices, lots, ratios)
 * without changing their value or precision. Persian uses Persian digits and
 * an LTR isolate so the value reads correctly inside RTL layouts.
 */
export function formatDecimalValue(value) {
  const text = String(value ?? '');
  if (getLanguage() !== 'fa') {
    return text;
  }
  if (!/^-?\d+(?:\.\d+)?$/.test(text)) {
    return formatLtr(text);
  }
  const decimals = text.includes('.') ? text.split('.')[1].length : 0;
  const formatted = new Intl.NumberFormat('fa-IR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
    useGrouping: false,
  }).format(Number(text));
  return formatLtr(formatted);
}

/**
 * Formats integer minor units for display only.
 * Formatted strings must never be passed back into calculations.
 */
export function formatMoneyCents(cents, currency = 'USD') {
  const normalized = cents === 0 ? 0 : cents;
  const formatted = getMoneyFormatter(currency).format(normalized / 100);
  return getLanguage() === 'fa' ? formatLtr(formatted) : formatted;
}

export function formatSignedMoneyCents(cents, currency = 'USD') {
  if (cents > 0) {
    if (getLanguage() === 'fa') {
      const formatted = getMoneyFormatter(currency).format(cents / 100);
      return formatLtr(`+${formatted}`);
    }
    return `+${formatMoneyCents(cents, currency)}`;
  }
  return formatMoneyCents(cents, currency);
}

export function formatRiskPercent(riskBps) {
  if (getLanguage() === 'fa') {
    const formatted = new Intl.NumberFormat('fa-IR', {
      style: 'percent',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(riskBps / 10000);
    return formatLtr(formatted);
  }
  const sign = riskBps < 0 ? '-' : '';
  const absolute = Math.abs(riskBps);
  const whole = Math.floor(absolute / 100);
  const fraction = String(absolute % 100).padStart(2, '0');
  return `${sign}${whole}.${fraction}%`;
}

export function formatDisplayDate(date) {
  return getDateFormatter('display', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(date);
}

export function formatTradeTimestamp(isoTimestamp) {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) {
    return t('common.unknownDate');
  }

  return getDateFormatter('timestamp', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function formatTradeDate(dateKey) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(
    typeof dateKey === 'string' ? dateKey : '',
  );
  if (!match) {
    return formatTradeTimestamp(dateKey);
  }

  const date = new Date(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
  );
  if (Number.isNaN(date.getTime())) {
    return t('common.unknownDate');
  }

  return getDateFormatter('tradeDate', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

export function formatPercentValue(value) {
  const text = String(value ?? '');
  if (getLanguage() !== 'fa') {
    return `${text}%`;
  }
  const numeric = Number(text);
  if (!Number.isFinite(numeric)) {
    return formatLtr(`${text}٪`);
  }
  const decimals = text.includes('.') ? Math.min(text.split('.')[1].length, 4) : 0;
  return formatLtr(
    new Intl.NumberFormat('fa-IR', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(numeric) + '٪',
  );
}

export function formatWinRatePercent(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return getLanguage() === 'fa' ? '۰٪' : '0%';
  }

  const normalized = Math.round(value * 10) / 10;
  if (getLanguage() === 'fa') {
    return formatLtr(
      new Intl.NumberFormat('fa-IR', {
        maximumFractionDigits: 1,
      }).format(normalized) + '٪',
    );
  }
  return `${Number.isInteger(normalized) ? normalized : normalized.toFixed(1)}%`;
}

export function formatInstrumentSource(source) {
  const text = String(source ?? '');
  const match = /^Copied from (.+?) ([A-Za-z0-9._/-]+): ([\s\S]*)$/.exec(text);
  if (!match) {
    return text;
  }
  return t('instrument.copiedSource', {
    provider: formatLtr(match[1]),
    symbol: formatLtr(match[2]),
    source: match[3],
  });
}

export function formatPlanCompliance(value) {
  switch (value) {
    case 'followed':
      return t('plan.followed');
    case 'violated':
      return t('plan.violated');
    default:
      return t('plan.notRecorded');
  }
}
