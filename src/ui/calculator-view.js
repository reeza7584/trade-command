import { getLanguage, t, translateRuntimeMessage } from '../i18n/index.js';
import { calculatePositionPlan } from '../calculations/position-engine.js';
import {
  formatDecimalValue,
  formatInstrumentSource,
  formatLtr,
  formatMoneyCents,
  formatNumber,
  formatPercentValue,
  formatRiskPercent,
  formatTradeTimestamp,
} from './formatters.js';
import { deriveRiskVisual } from './risk-visual.js';
import { updateDailyLossBanner } from './daily-loss-view.js';

const INPUT_FIELDS = [
  'entryPrice',
  'stopLoss',
  'takeProfit',
  'positionSize',
  'riskAmount',
  'riskPercent',
  'riskReward',
  'desiredProfit',
  'desiredStopDistance',
];

const MISSING_FIELD_KEYS = [
  'entryPrice',
  'stopLoss',
  'takeProfit',
  'positionSize',
  'riskAmount',
  'riskPercent',
  'riskReward',
  'desiredProfit',
  'desiredStopDistance',
];

let refs = null;
let currentModel = null;
let selectedInstrumentId = null;

function getRefs() {
  if (refs) {
    return refs;
  }

  const ids = [
    'calculator-view',
    'calculator-account-context',
    'calculator-form',
    'calc-status-badge',
    'calc-account-balance',
    'calc-account-risk',
    'calc-account-budget',
    'calc-instrument',
    'calc-instrument-hint',
    'calc-instrument-summary',
    'calc-risk-currency',
    'calc-profit-currency',
    'calc-calculate-button',
    'calc-reset-button',
    'calc-results-panel',
    'calc-result-count',
    'calc-results-status',
    'calc-risk-banner',
    'calc-spec-warning',
    'calc-results-grid',
    'calc-budget-section',
    'calc-errors-section',
    'calc-warnings-section',
    'calc-missing-section',
    'calc-suggestions-section',
    'calc-spec-details',
    'calc-daily-loss-banner',
    'calc-daily-loss-icon',
    'calc-daily-loss-kicker',
    'calc-daily-loss-count',
    'calc-daily-loss-title',
    'calc-daily-loss-message',
    'calc-daily-loss-note',
  ];

  refs = {};
  for (const id of ids) {
    const element = document.getElementById(id);
    if (!element) {
      throw new Error(`Calculator markup is missing the "${id}" element.`);
    }
    refs[id] = element;
  }
  return refs;
}

function createElement(tagName, className) {
  const element = document.createElement(tagName);
  if (className) {
    element.className = className;
  }
  return element;
}

function formatMoneyOrNull(cents, currency) {
  return Number.isSafeInteger(cents) ? formatMoneyCents(cents, currency) : null;
}

function typeLabel(type) {
  const key = `instrumentType.${type}`;
  const translated = t(key);
  return translated === key ? t('instrumentType.other') : translated;
}

function statusLabel(status) {
  return status === 'verified' ? t('common.verified') : t('common.unverified');
}

function sourceBadge(source) {
  switch (source) {
    case 'input':
      return { label: t('calculator.sources.input'), className: 'calc-source--input' };
    case 'calculated':
      return {
        label: t('calculator.sources.calculated'),
        className: 'calc-source--calculated',
      };
    case 'budget':
      return { label: t('calculator.sources.budget'), className: 'calc-source--budget' };
    default:
      return {
        label: t('calculator.sources.unavailable'),
        className: 'calc-source--unavailable',
      };
  }
}

function budgetSourceText(budget) {
  if (!budget) {
    return '';
  }
  if (budget.source === 'riskAmount') {
    return t('calculator.budgetSource.riskAmount');
  }
  if (budget.source === 'riskPercent') {
    return t('calculator.budgetSource.riskPercent');
  }
  return t('calculator.budgetSource.accountDefault');
}

function limitedByText(budget) {
  if (!budget) {
    return '';
  }
  if (budget.requestedExceedsAccount) {
    return budget.limitApplied
      ? t('calculator.limitedBy.requestedLimit')
      : t('calculator.limitedBy.requestedBase');
  }
  if (budget.source === 'riskAmount') {
    return t('calculator.limitedBy.explicitAmount');
  }
  if (budget.source === 'riskPercent') {
    return t('calculator.limitedBy.explicitPercent');
  }
  return budget.limitApplied
    ? t('calculator.limitedBy.riskLimit')
    : t('calculator.limitedBy.baseRisk');
}

function appendDetail(list, label, value, { badgeClass = '' } = {}) {
  const row = createElement('div', 'calc-spec-row');
  const term = createElement('dt');
  term.textContent = label;
  const detail = createElement('dd');
  if (badgeClass) {
    const badge = createElement('span', `calc-spec-badge ${badgeClass}`);
    badge.textContent = value;
    detail.append(badge);
  } else {
    detail.textContent = value;
  }
  row.append(term, detail);
  list.append(row);
}

function renderSpecDetails(instrument) {
  const elements = getRefs();
  const container = elements['calc-spec-details'];
  const summary = elements['calc-instrument-summary'];
  const accountCurrency = currentModel?.account?.currency ?? 'USD';

  if (!instrument) {
    summary.hidden = true;
    summary.replaceChildren();

    const empty = createElement('p', 'empty-inline');
    empty.textContent = t('calculator.specEmpty');
    container.replaceChildren(empty);
    return;
  }

  const verified = instrument.verificationStatus === 'verified';
  summary.hidden = false;
  summary.replaceChildren();
  const summaryText = createElement('span', 'calc-spec-summary-text');
  summaryText.textContent = t('calculator.specSummary', {
    provider: instrument.provider,
    symbol: formatLtr(instrument.symbol),
    type: typeLabel(instrument.instrumentType),
    tickSize: formatDecimalValue(instrument.tickSize),
    tickValue: formatDecimalValue(instrument.tickValue),
    profitCurrency: formatLtr(instrument.profitCurrency),
    min: formatDecimalValue(instrument.minVolume),
    max: formatDecimalValue(instrument.maxVolume),
    step: formatDecimalValue(instrument.volumeStep),
    precision: formatNumber(instrument.pricePrecision),
  });
  const summaryBadge = createElement(
    'span',
    `calc-spec-badge ${verified ? 'calc-spec-badge--verified' : 'calc-spec-badge--unverified'}`,
  );
  summaryBadge.textContent = statusLabel(instrument.verificationStatus);
  summary.append(summaryText, summaryBadge);

  const list = createElement('dl', 'calc-spec-list');
  appendDetail(list, t('calculator.specProvider'), instrument.provider);
  appendDetail(list, t('calculator.specSymbol'), formatLtr(instrument.symbol));
  appendDetail(list, t('calculator.specType'), typeLabel(instrument.instrumentType));
  appendDetail(
    list,
    t('calculator.specVerification'),
    statusLabel(instrument.verificationStatus),
    {
      badgeClass: verified
        ? 'calc-spec-badge--verified'
        : 'calc-spec-badge--unverified',
    },
  );
  appendDetail(list, t('calculator.specContractSize'), formatDecimalValue(instrument.contractSize));
  appendDetail(list, t('calculator.specTickSize'), formatDecimalValue(instrument.tickSize));
  appendDetail(
    list,
    t('calculator.specTickValue'),
    t('calculator.specTickValueValue', {
      value: formatDecimalValue(instrument.tickValue),
      currency: formatLtr(instrument.profitCurrency),
    }),
  );
  appendDetail(list, t('calculator.specQuoteCurrency'), formatLtr(instrument.quoteCurrency));
  appendDetail(list, t('calculator.specProfitCurrency'), formatLtr(instrument.profitCurrency));
  appendDetail(
    list,
    t('calculator.specAccountConversion'),
    instrument.profitCurrency === accountCurrency
      ? t('calculator.specConversionNotRequired', {
          currency: formatLtr(accountCurrency),
        })
      : instrument.conversionCurrency && instrument.conversionRate
        ? t('calculator.specConversion', {
            from: formatLtr(instrument.profitCurrency),
            rate: formatDecimalValue(instrument.conversionRate),
            to: formatLtr(instrument.conversionCurrency),
          })
        : t('calculator.specNotProvided'),
  );
  appendDetail(
    list,
    t('calculator.specVolumeLimits'),
    t('calculator.specVolumeLimitsValue', {
      min: formatDecimalValue(instrument.minVolume),
      max: formatDecimalValue(instrument.maxVolume),
    }),
  );
  appendDetail(
    list,
    t('calculator.specVolumeStep'),
    t('calculator.specVolumeStepValue', { step: formatDecimalValue(instrument.volumeStep) }),
  );
  appendDetail(
    list,
    t('calculator.specPricePrecision'),
    t('calculator.specPricePrecisionValue', {
      precision: formatNumber(instrument.pricePrecision),
    }),
  );
  appendDetail(list, t('calculator.specSource'), formatInstrumentSource(instrument.source));
  if (instrument.notes) {
    appendDetail(list, t('calculator.specNotes'), instrument.notes);
  }
  if (verified && instrument.verifiedAt) {
    appendDetail(
      list,
      t('calculator.specVerifiedAt'),
      formatTradeTimestamp(instrument.verifiedAt),
    );
  }
  container.replaceChildren(list);
}

function renderAccountContext(model) {
  const elements = getRefs();
  const { account, risk } = model;
  const currency = account.currency;

  elements['calculator-account-context'].textContent = t('calculator.context', {
    name: account.name,
    currency: formatLtr(currency),
    balance: formatMoneyCents(account.closedBalanceCents, currency),
    risk: formatRiskPercent(account.riskBps),
  });
  elements['calc-account-balance'].textContent = formatMoneyCents(
    account.closedBalanceCents,
    currency,
  );
  elements['calc-account-risk'].textContent = t('calculator.accountRisk', {
    percent: formatRiskPercent(account.riskBps),
    amount: formatMoneyCents(risk.riskCents, currency),
    limitSuffix: risk.limitApplied ? t('calculator.limitSuffix') : '',
  });
  elements['calc-account-budget'].textContent = formatMoneyCents(
    risk.riskCents,
    currency,
  );
  elements['calc-risk-currency'].textContent = formatLtr(currency);
  elements['calc-profit-currency'].textContent = formatLtr(currency);
}

function populateInstrumentSelect(model) {
  const elements = getRefs();
  const select = elements['calc-instrument'];
  const instruments = Array.isArray(model.instruments) ? model.instruments : [];

  if (!instruments.some((instrument) => instrument.id === selectedInstrumentId)) {
    selectedInstrumentId = instruments.length > 0 ? instruments[0].id : '';
  }

  const placeholder = document.createElement('option');
  placeholder.value = '';
  placeholder.textContent =
    instruments.length > 0
      ? t('calculator.chooseSpec')
      : t('calculator.noSpecsSaved');

  const options = instruments.map((instrument) => {
    const option = document.createElement('option');
    option.value = instrument.id;
    option.textContent = `${formatLtr(instrument.symbol)} · ${instrument.provider} · ${typeLabel(instrument.instrumentType)} · ${statusLabel(instrument.verificationStatus)}`;
    return option;
  });

  select.replaceChildren(placeholder, ...options);
  select.value = selectedInstrumentId ?? '';
  elements['calc-instrument-hint'].textContent =
    instruments.length > 0
      ? t('calculator.instrumentHintHas')
      : t('calculator.instrumentHintNone');
}

function readFormInputs() {
  const elements = getRefs();
  const form = elements['calculator-form'];
  const values = {};
  for (const field of INPUT_FIELDS) {
    const input = form.elements.namedItem(field);
    values[field] = input && typeof input.value === 'string' ? input.value : '';
  }
  const directionInput = form.querySelector(
    'input[name="calcDirection"]:checked',
  );
  return {
    ...values,
    direction: directionInput?.value ?? 'buy',
    instrumentId: elements['calc-instrument'].value,
  };
}

function renderResultFields(result, currency, riskVisual) {
  const elements = getRefs();
  const fields = [
    {
      key: 'entryPrice',
      label: t('calculator.field.entryPrice'),
      value:
        result.values.entryPrice === null
          ? null
          : formatDecimalValue(result.values.entryPrice),
      source: result.sources.entryPrice,
    },
    {
      key: 'stopLoss',
      label: t('calculator.field.stopLoss'),
      value:
        result.values.stopLoss === null
          ? null
          : formatDecimalValue(result.values.stopLoss),
      source: result.sources.stopLoss,
    },
    {
      key: 'takeProfit',
      label: t('calculator.field.takeProfit'),
      value:
        result.values.takeProfit === null
          ? null
          : formatDecimalValue(result.values.takeProfit),
      source: result.sources.takeProfit,
    },
    {
      key: 'positionSize',
      label: t('calculator.field.positionSize'),
      value:
        result.values.positionSize === null
          ? null
          : t('calculator.lots', { value: formatDecimalValue(result.values.positionSize) }),
      source: result.sources.positionSize,
    },
    {
      key: 'riskAmount',
      label: t('calculator.field.riskInCurrency', {
        currency: formatLtr(currency),
      }),
      value: formatMoneyOrNull(result.values.riskAmountCents, currency),
      source: result.sources.riskAmount,
    },
    {
      key: 'riskPercent',
      label: t('calculator.field.riskPercent'),
      value:
        result.values.riskPercent === null
          ? null
          : formatPercentValue(result.values.riskPercent),
      source: result.sources.riskPercent,
    },
    {
      key: 'potentialLoss',
      label: t('calculator.field.potentialLoss', {
        currency: formatLtr(currency),
      }),
      value: formatMoneyOrNull(result.values.potentialLossCents, currency),
      source: result.sources.riskAmount,
    },
    {
      key: 'potentialProfit',
      label: t('calculator.field.potentialProfit', {
        currency: formatLtr(currency),
      }),
      value: formatMoneyOrNull(result.values.potentialProfitCents, currency),
      source: result.sources.potentialProfit,
    },
    {
      key: 'riskReward',
      label: t('calculator.field.riskReward'),
      value:
        result.values.riskReward === null
          ? null
          : t('calculator.ratio', { value: formatDecimalValue(result.values.riskReward) }),
      source: result.sources.riskReward,
    },
    {
      key: 'stopDistance',
      label: t('calculator.field.stopDistance'),
      value:
        result.values.stopDistance === null
          ? null
          : formatDecimalValue(result.values.stopDistance),
      source: result.sources.stopDistance,
    },
    {
      key: 'targetDistance',
      label: t('calculator.field.targetDistance'),
      value:
        result.values.targetDistance === null
          ? null
          : formatDecimalValue(result.values.targetDistance),
      source: result.sources.targetDistance,
    },
    {
      key: 'budget',
      label: t('calculator.field.effectiveBudget', {
        currency: formatLtr(currency),
      }),
      value: result.riskBudget
        ? formatMoneyCents(result.riskBudget.effectiveCents, currency)
        : null,
      source: result.riskBudget ? 'budget' : 'unavailable',
    },
  ];

  const cards = fields.map((field) => {
    const card = createElement('div', 'calc-result');
    card.dataset.calcField = field.key;
    const term = createElement('dt');
    term.textContent = field.label;
    const value = createElement(
      'dd',
      field.value === null ? 'is-empty' : '',
    );
    value.textContent = field.value ?? '—';
    const badgeInfo = sourceBadge(field.source);
    const badge = createElement(
      'span',
      `calc-source ${badgeInfo.className}`,
    );
    badge.textContent =
      field.value === null ? t('common.notAvailable') : badgeInfo.label;
    if (
      riskVisual.highlightExcessive &&
      (field.key === 'potentialLoss' ||
        field.key === 'riskPercent' ||
        field.key === 'riskAmount' ||
        field.key === 'positionSize')
    ) {
      card.classList.add('is-excessive-risk');
      if (field.key === 'potentialLoss' || field.key === 'riskPercent') {
        const flag = createElement('span', 'calc-excessive-flag');
        flag.textContent = `⚠ ${t('calculator.riskState.excessiveFlag')}`;
        card.append(flag);
      }
    }
    card.append(term, value, badge);
    return card;
  });

  elements['calc-results-grid'].replaceChildren(...cards);
  const populated = fields.filter((field) => field.value !== null).length;
  elements['calc-result-count'].textContent = t('calculator.resultCount', {
    populated: formatNumber(populated),
    total: formatNumber(fields.length),
  });
}

function renderBudgetSection(budget, currency) {
  const container = getRefs()['calc-budget-section'];
  if (!budget) {
    container.replaceChildren();
    return;
  }

  const section = createElement('section', 'calc-result-block');
  const heading = createElement('h3');
  heading.textContent = t('calculator.budget.title');
  const list = createElement('dl', 'calc-budget-list');

  const rows = [
    [
      t('calculator.budget.closedBalance'),
      formatMoneyCents(budget.closedBalanceCents, currency),
    ],
    [
      t('calculator.budget.accountBaseRisk'),
      `${formatRiskPercent(budget.riskBps)} → ${formatMoneyCents(budget.baseRiskCents, currency)}`,
    ],
    [
      t('calculator.budget.perTradeRiskLimit'),
      budget.riskLimitCents > 0
        ? formatMoneyCents(budget.riskLimitCents, currency)
        : t('common.noneConfigured'),
    ],
    [
      t('calculator.budget.accountPermitted'),
      budget.limitApplied
        ? t('calculator.budget.limitedByRiskLimit', {
            amount: formatMoneyCents(budget.accountPermittedCents, currency),
          })
        : formatMoneyCents(budget.accountPermittedCents, currency),
    ],
    [
      t('calculator.budget.requested'),
      t('calculator.budget.requestedValue', {
        amount: formatMoneyCents(budget.requestedCents, currency),
        source: budgetSourceText(budget),
      }),
    ],
    [
      t('calculator.budget.effective'),
      formatMoneyCents(budget.effectiveCents, currency),
    ],
    [t('calculator.budget.restrictionApplied'), limitedByText(budget)],
  ];

  for (const [label, value] of rows) {
    const row = createElement('div');
    const term = createElement('dt');
    term.textContent = label;
    const detail = createElement('dd');
    detail.textContent = value;
    row.append(term, detail);
    list.append(row);
  }

  section.append(heading, list);
  container.replaceChildren(section);
}

function renderIssueSection(container, title, items, kind, formatter) {
  if (!items || items.length === 0) {
    container.replaceChildren();
    return;
  }
  const section = createElement('section', `calc-result-block calc-result-block--${kind}`);
  const heading = createElement('h3');
  heading.textContent = title;
  const list = createElement('ul', `calc-issue-list calc-issue-list--${kind}`);
  for (const item of items) {
    const entry = createElement('li');
    entry.textContent =
      typeof formatter === 'function' ? formatter(item) : String(item);
    list.append(entry);
  }
  section.append(heading, list);
  container.replaceChildren(section);
}

function renderFieldNotes(result, inputs, currency) {
  const form = getRefs()['calculator-form'];
  const hasInput = (field) => String(inputs[field] ?? '').trim().length > 0;
  const notes = {};

  notes.entryPrice = hasInput('entryPrice')
    ? { text: t('calculator.note.entered'), kind: 'input' }
    : result.values.entryPrice
      ? {
          text: t('calculator.note.calculated', {
            value: formatDecimalValue(result.values.entryPrice),
          }),
          kind: 'calculated',
        }
      : { text: t('calculator.note.requiredPlan'), kind: 'optional' };

  notes.stopLoss = hasInput('stopLoss')
    ? { text: t('calculator.note.entered'), kind: 'input' }
    : result.values.stopLoss
      ? {
          text: t('calculator.note.calculated', {
            value: formatDecimalValue(result.values.stopLoss),
          }),
          kind: 'calculated',
        }
      : { text: t('calculator.note.stopOptional'), kind: 'optional' };

  notes.takeProfit = hasInput('takeProfit')
    ? { text: t('calculator.note.entered'), kind: 'input' }
    : result.values.takeProfit
      ? {
          text: t('calculator.note.calculated', {
            value: formatDecimalValue(result.values.takeProfit),
          }),
          kind: 'calculated',
        }
      : { text: t('calculator.note.targetOptional'), kind: 'optional' };

  notes.positionSize = hasInput('positionSize')
    ? { text: t('calculator.note.entered'), kind: 'input' }
    : result.values.positionSize
      ? {
          text: t('calculator.note.calculatedLots', {
            value: formatDecimalValue(result.values.positionSize),
          }),
          kind: 'calculated',
        }
      : { text: t('calculator.note.sizeOptional'), kind: 'optional' };

  if (hasInput('riskAmount')) {
    notes.riskAmount = { text: t('calculator.note.entered'), kind: 'input' };
  } else if (result.riskBudget) {
    notes.riskAmount = {
      text: hasInput('riskPercent')
        ? t('calculator.note.riskAmountPercent', {
            amount: formatMoneyCents(result.riskBudget.effectiveCents, currency),
          })
        : t('calculator.note.riskAmountAccount', {
            amount: formatMoneyCents(result.riskBudget.effectiveCents, currency),
          }),
      kind: 'calculated',
    };
  } else {
    notes.riskAmount = {
      text: t('calculator.note.riskAmountDefault'),
      kind: 'optional',
    };
  }

  notes.riskPercent = hasInput('riskPercent')
    ? { text: t('calculator.note.entered'), kind: 'input' }
    : result.values.riskPercent
      ? {
          text: t('calculator.note.riskPercentResult', {
            percent: formatPercentValue(result.values.riskPercent),
          }),
          kind: 'calculated',
        }
      : {
          text: t('calculator.note.riskPercentOptional'),
          kind: 'optional',
        };

  notes.riskReward = hasInput('riskReward')
    ? { text: t('calculator.note.entered'), kind: 'input' }
    : result.values.riskReward
      ? {
          text: t('calculator.note.riskRewardCalculated', {
            ratio: formatDecimalValue(result.values.riskReward),
          }),
          kind: 'calculated',
        }
      : { text: t('calculator.note.riskRewardOptional'), kind: 'optional' };

  notes.desiredProfit = hasInput('desiredProfit')
    ? { text: t('calculator.note.entered'), kind: 'input' }
    : { text: t('calculator.note.desiredProfitOptional'), kind: 'optional' };

  notes.desiredStopDistance = hasInput('desiredStopDistance')
    ? { text: t('calculator.note.entered'), kind: 'input' }
    : { text: t('calculator.note.desiredStopOptional'), kind: 'optional' };

  for (const [field, note] of Object.entries(notes)) {
    const element = form.querySelector(`[data-calc-note="${field}"]`);
    if (!element) {
      continue;
    }
    element.textContent = note.text;
    element.dataset.source = note.kind;
  }
}

function renderInputErrors(result) {
  const form = getRefs()['calculator-form'];
  const errorFields = new Set(result.errors.map((error) => error.field));

  for (const field of INPUT_FIELDS) {
    const input = form.elements.namedItem(field);
    if (input && typeof input.setAttribute === 'function') {
      if (errorFields.has(field)) {
        input.setAttribute('aria-invalid', 'true');
      } else {
        input.removeAttribute('aria-invalid');
      }
    }
  }

  for (const radio of form.querySelectorAll('input[name="calcDirection"]')) {
    if (errorFields.has('direction')) {
      radio.setAttribute('aria-invalid', 'true');
    } else {
      radio.removeAttribute('aria-invalid');
    }
  }

  for (const errorElement of form.querySelectorAll('[data-error-for]')) {
    const field = errorElement.dataset.errorFor;
    const match = result.errors.find((error) => error.field === field);
    if (match) {
      errorElement.textContent = translateRuntimeMessage(match.message);
      errorElement.hidden = false;
    } else {
      errorElement.textContent = '';
      errorElement.hidden = true;
    }
  }
}

function missingFieldLabel(field) {
  if (MISSING_FIELD_KEYS.includes(field)) {
    return t(`calculator.missingField.${field}`);
  }
  return field;
}

function statusPresentation(result) {
  switch (result.status) {
    case 'ok':
      return {
        badge: t('calculator.status.calculated'),
        status: 'ok',
        message:
          result.warnings.length > 0
            ? t('calculator.status.okWithWarnings')
            : t('calculator.status.okMessage'),
      };
    case 'invalid':
      return {
        badge: t('calculator.status.checkInputs'),
        status: 'invalid',
        message: t('calculator.status.invalidMessage'),
      };
    case 'unverified':
      return {
        badge: t('calculator.status.specRequired'),
        status: 'unverified',
        message: result.specIssue?.message
          ? translateRuntimeMessage(result.specIssue.message)
          : t('calculator.status.specFallback'),
      };
    default:
      return {
        badge: t('calculator.status.needsMoreInput'),
        status: 'incomplete',
        message:
          result.missing.length > 0
            ? t('calculator.status.incompleteMissing', {
                fields: result.missing
                  .map((item) => missingFieldLabel(item.field))
                  .join(getLanguage() === 'fa' ? '، ' : ', '),
              })
            : t('calculator.status.incompleteGeneric'),
      };
  }
}

function renderRiskBanner(riskVisual, result) {
  const elements = getRefs();
  const banner = elements['calc-risk-banner'];
  const panel = elements['calc-results-panel'];
  const currency = currentModel?.account?.currency ?? 'USD';

  panel.dataset.riskState = riskVisual.state;
  banner.dataset.riskState = riskVisual.state;
  banner.hidden = false;
  banner.replaceChildren();

  const icon = createElement('span', 'calc-risk-banner-icon');
  icon.setAttribute('aria-hidden', 'true');
  icon.textContent =
    riskVisual.state === 'withinBudget'
      ? '✓'
      : riskVisual.state === 'unavailable' || riskVisual.state === 'unverified'
        ? 'ℹ'
        : '⚠';

  const content = createElement('div', 'calc-risk-banner-content');
  const label = createElement('p', 'calc-risk-banner-label');
  label.textContent = riskVisual.label;
  const message = createElement('p', 'calc-risk-banner-message');
  message.textContent = riskVisual.message;
  content.append(label, message);

  if (
    riskVisual.state === 'exceedsBudget' ||
    riskVisual.state === 'exceedsRestrictions' ||
    riskVisual.state === 'notAllowed' ||
    riskVisual.state === 'minimumVolumeRequired' ||
    riskVisual.state === 'withinBudget'
  ) {
    const metrics = createElement('dl', 'calc-risk-metrics');
    const metricRows = [];
    if (
      riskVisual.state === 'notAllowed' ||
      riskVisual.state === 'minimumVolumeRequired'
    ) {
      if (riskVisual.minimumPositionSize !== null) {
        metricRows.push([
          t('calculator.riskState.minimumPositionLabel'),
          t('calculator.lots', {
            value: formatDecimalValue(riskVisual.minimumPositionSize),
          }),
        ]);
      }
      if (Number.isSafeInteger(riskVisual.minimumLossCents)) {
        metricRows.push([
          t('calculator.riskState.minimumLossLabel'),
          formatMoneyCents(riskVisual.minimumLossCents, currency),
        ]);
      }
      if (
        riskVisual.minimumRiskPercent !== null &&
        riskVisual.minimumRiskPercent !== undefined
      ) {
        metricRows.push([
          t('calculator.riskState.minimumRiskLabel'),
          formatPercentValue(riskVisual.minimumRiskPercent),
        ]);
      }
      if (Number.isSafeInteger(riskVisual.permittedCents)) {
        const permittedMoney = formatMoneyCents(riskVisual.permittedCents, currency);
        metricRows.push([
          t('calculator.riskState.permittedRiskLabel'),
          riskVisual.permittedRiskPercent !== null &&
          riskVisual.permittedRiskPercent !== undefined
            ? `${permittedMoney} (${formatPercentValue(riskVisual.permittedRiskPercent)})`
            : permittedMoney,
        ]);
      }
    } else {
      if (Number.isSafeInteger(riskVisual.lossCents)) {
        metricRows.push([
          t('calculator.riskState.riskLabel'),
          formatMoneyCents(riskVisual.lossCents, currency),
        ]);
      }
      if (riskVisual.riskPercent !== null && riskVisual.riskPercent !== undefined) {
        metricRows.push([
          t('calculator.riskState.riskPercentLabel'),
          formatPercentValue(riskVisual.riskPercent),
        ]);
      }
      if (Number.isSafeInteger(riskVisual.requestedCents)) {
        metricRows.push([
          t('calculator.riskState.requestedLabel'),
          formatMoneyCents(riskVisual.requestedCents, currency),
        ]);
      }
      if (riskVisual.isExcessive && Number.isSafeInteger(riskVisual.excessCents)) {
        metricRows.push([
          t('calculator.riskState.excessLabel'),
          formatMoneyCents(riskVisual.excessCents, currency),
        ]);
      }
      if (riskVisual.state === 'withinBudget' && Number.isSafeInteger(result.riskBudget?.effectiveCents)) {
        metricRows.push([
          t('calculator.budget.effective'),
          formatMoneyCents(result.riskBudget.effectiveCents, currency),
        ]);
      }
    }
    for (const [term, value] of metricRows) {
      const row = createElement('div', 'calc-risk-metric');
      const dt = createElement('dt');
      dt.textContent = term;
      const dd = createElement('dd');
      dd.textContent = value;
      row.append(dt, dd);
      metrics.append(row);
    }
    content.append(metrics);
  }

  banner.append(icon, content);
}

function recalculate() {
  if (!currentModel?.account) {
    return;
  }
  const elements = getRefs();
  const inputs = readFormInputs();
  selectedInstrumentId = inputs.instrumentId || '';
  const instrument =
    currentModel.instruments.find(
      (item) => item.id === selectedInstrumentId,
    ) ?? null;

  renderSpecDetails(instrument);

  const result = calculatePositionPlan({
    account: currentModel.account,
    instrument,
    direction: inputs.direction,
    entryPrice: inputs.entryPrice,
    stopLoss: inputs.stopLoss,
    takeProfit: inputs.takeProfit,
    positionSize: inputs.positionSize,
    riskAmount: inputs.riskAmount,
    riskPercent: inputs.riskPercent,
    riskReward: inputs.riskReward,
    desiredProfit: inputs.desiredProfit,
    desiredStopDistance: inputs.desiredStopDistance,
  });

  const currency = currentModel.account?.currency ?? 'USD';
  const presentation = statusPresentation(result);
  const riskVisual = deriveRiskVisual(result, {
    currency: currentModel?.account?.currency ?? 'USD',
  });

  elements['calc-status-badge'].textContent = presentation.badge;
  elements['calc-status-badge'].dataset.status = presentation.status;
  elements['calc-results-status'].textContent = presentation.message;
  elements['calc-results-status'].dataset.status = presentation.status;

  renderRiskBanner(riskVisual, result);

  const specWarning = elements['calc-spec-warning'];
  if (result.specIssue) {
    specWarning.textContent = translateRuntimeMessage(result.specIssue.message);
    specWarning.hidden = false;
    specWarning.dataset.specCode = result.specIssue.code ?? '';
  } else {
    specWarning.textContent = '';
    specWarning.hidden = true;
    specWarning.removeAttribute('data-spec-code');
  }

  renderResultFields(result, currency, riskVisual);
  renderBudgetSection(result.riskBudget, currency);
  renderIssueSection(
    elements['calc-errors-section'],
    t('calculator.issue.inputErrors'),
    result.errors,
    'error',
    (error) => translateRuntimeMessage(error.message),
  );
  renderIssueSection(
    elements['calc-warnings-section'],
    t('calculator.issue.warnings'),
    result.warnings,
    'warning',
    (warning) => translateRuntimeMessage(warning.message),
  );
  renderIssueSection(
    elements['calc-missing-section'],
    t('calculator.issue.missing'),
    result.missing,
    'missing',
    (item) => translateRuntimeMessage(item.message),
  );
  renderIssueSection(
    elements['calc-suggestions-section'],
    t('calculator.issue.suggestions'),
    result.suggestions,
    'suggestion',
    (item) => translateRuntimeMessage(item.message),
  );
  renderFieldNotes(result, inputs, currency);
  renderInputErrors(result);
}

export function renderCalculator(model) {
  currentModel = model;
  if (!model?.account) {
    return;
  }
  const elements = getRefs();
  updateDailyLossBanner(
    {
      root: elements['calc-daily-loss-banner'],
      icon: elements['calc-daily-loss-icon'],
      kicker: elements['calc-daily-loss-kicker'],
      count: elements['calc-daily-loss-count'],
      title: elements['calc-daily-loss-title'],
      message: elements['calc-daily-loss-message'],
      note: elements['calc-daily-loss-note'],
    },
    model.dailyLoss,
  );
  renderAccountContext(model);
  populateInstrumentSelect(model);
  recalculate();
}

export function bindCalculator() {
  const elements = getRefs();
  const form = elements['calculator-form'];

  form.addEventListener('input', recalculate);
  form.addEventListener('change', recalculate);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    recalculate();
  });

  elements['calc-reset-button'].addEventListener('click', () => {
    const keepInstrumentId = selectedInstrumentId ?? '';
    form.reset();
    elements['calc-instrument'].value = keepInstrumentId;
    selectedInstrumentId = keepInstrumentId;
    recalculate();
  });

  return {
    recalculate,
  };
}
