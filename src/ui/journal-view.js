import { t, translateRuntimeMessage } from '../i18n/index.js';
import { ValidationError } from '../calculations/errors.js';
import {
  formatMoneyCents,
  formatNumber,
  formatRiskPercent,
  formatSignedMoneyCents,
  formatWinRatePercent,
} from './formatters.js';
import { createTradeList } from './trade-list.js';
import { updateDailyLossBanner } from './daily-loss-view.js';
import { toLocalDateKey } from '../domain/dates.js';
import { createRegistrationKey } from '../domain/trade.js';

let refs = null;
let currentTradesById = new Map();
let currentCurrency = 'USD';
let currentModel = null;
let syncFormLock = null;

const FORM_FIELDS = [
  'symbol',
  'direction',
  'entryPrice',
  'stopLoss',
  'takeProfit',
  'riskAmount',
  'realizedPnl',
  'result',
  'tradeDate',
];

function getRefs() {
  if (refs) {
    return refs;
  }

  const ids = [
    'journal-view',
    'journal-account-context',
    'journal-total-trades',
    'journal-total-caption',
    'journal-win-loss',
    'journal-win-loss-caption',
    'journal-win-rate',
    'journal-win-rate-caption',
    'journal-net-pnl',
    'journal-net-pnl-caption',
    'journal-loss-streak',
    'journal-loss-streak-caption',
    'journal-count',
    'journal-list-body',
    'empty-journal-template',
    'journal-action-status',
    'trade-entry-title',
    'trade-form',
    'trade-form-submit',
    'trade-form-cancel',
    'trade-form-status',
    'trade-risk-amount',
    'trade-risk-formula',
    'trade-daily-loss-banner',
    'trade-daily-loss-icon',
    'trade-daily-loss-kicker',
    'trade-daily-loss-count',
    'trade-daily-loss-title',
    'trade-daily-loss-message',
    'trade-daily-loss-note',
  ];

  refs = {};
  for (const id of ids) {
    const element = document.getElementById(id);
    if (!element) {
      throw new Error(`Journal markup is missing the "${id}" element.`);
    }
    refs[id] = element;
  }

  return refs;
}

function setText(element, value) {
  element.textContent = value;
}

function setTone(element, cents) {
  element.classList.toggle('is-positive', cents > 0);
  element.classList.toggle('is-negative', cents < 0);
}

function centsToDecimalString(cents) {
  if (!Number.isSafeInteger(cents)) {
    return '';
  }
  const negative = cents < 0;
  const absolute = Math.abs(cents);
  const whole = Math.floor(absolute / 100);
  const fraction = String(absolute % 100).padStart(2, '0');
  return `${negative ? '-' : ''}${whole}.${fraction}`;
}

function renderJournalList(trades, currency) {
  const elements = getRefs();
  setText(
    elements['journal-count'],
    t('common.entries', {
      count: formatNumber(trades.length),
      _count: trades.length,
    }),
  );

  currentTradesById = new Map(
    trades.map((trade) => [trade.id, trade]).filter(([id]) => typeof id === 'string'),
  );
  currentCurrency = currency;

  if (trades.length === 0) {
    const fragment = elements['empty-journal-template'].content.cloneNode(true);
    elements['journal-list-body'].replaceChildren(fragment);
    return;
  }

  const reverseChronological = [...trades].reverse();
  const list = createTradeList(reverseChronological, currency, {
    showActions: true,
  });
  elements['journal-list-body'].replaceChildren(list);
}

function renderRiskPreview(risk, currency) {
  const elements = getRefs();
  setText(
    elements['trade-risk-amount'],
    formatMoneyCents(risk.riskCents, currency),
  );
  const capped = risk.limitApplied
    ? t('journal.riskCapped', {
        amount: formatMoneyCents(risk.riskLimitCents, currency),
      })
    : '';
  setText(
    elements['trade-risk-formula'],
    t('journal.riskFormula', {
      percent: formatRiskPercent(risk.riskBps),
      balance: formatMoneyCents(risk.balanceCents, currency),
      capped,
    }),
  );
}

function updateJournalDailyLoss({ editing = false, tradeDate = '' } = {}) {
  const elements = getRefs();
  const state = currentModel?.dailyLoss ?? {
    dateKey: currentModel?.todayKey ?? null,
    lossCount: 0,
    limit: 2,
    locked: false,
    remaining: 2,
  };
  const todayKey = currentModel?.todayKey ?? '';
  const isHistorical = Boolean(
    state.locked &&
      !editing &&
      typeof tradeDate === 'string' &&
      tradeDate.length > 0 &&
      todayKey.length > 0 &&
      tradeDate < todayKey,
  );
  const blocked = Boolean(
    state.locked &&
      !editing &&
      (typeof tradeDate !== 'string' ||
        tradeDate.length === 0 ||
        todayKey.length === 0 ||
        tradeDate >= todayKey),
  );

  updateDailyLossBanner(
    {
      root: elements['trade-daily-loss-banner'],
      icon: elements['trade-daily-loss-icon'],
      kicker: elements['trade-daily-loss-kicker'],
      count: elements['trade-daily-loss-count'],
      title: elements['trade-daily-loss-title'],
      message: elements['trade-daily-loss-message'],
      note: elements['trade-daily-loss-note'],
    },
    state,
    { editing, historical: isHistorical },
  );

  return { blocked, state, isHistorical };
}

export function renderJournal(model) {
  const elements = getRefs();
  const { account, risk, trades, summary } = model;
  if (!account) {
    return;
  }
  const currency = account.currency;
  currentModel = model;

  clearActionStatus(elements);
  setText(
    elements['journal-account-context'],
    t('journal.activeAccount', { name: account.name, currency }),
  );

  setText(elements['journal-total-trades'], formatNumber(summary.totalTrades));
  setText(
    elements['journal-total-caption'],
    summary.totalTrades === 0
      ? t('dashboard.journalEmpty')
      : t('journal.breakevenTrades', {
          count: formatNumber(summary.breakeven),
          _count: summary.breakeven,
        }),
  );

  setText(
    elements['journal-win-loss'],
    `${formatNumber(summary.wins)} / ${formatNumber(summary.losses)}`,
  );
  setText(
    elements['journal-win-loss-caption'],
    summary.wins + summary.losses === 0
      ? t('journal.noDecidedTrades')
      : `${t('common.win', {
          count: formatNumber(summary.wins),
          _count: summary.wins,
        })} · ${t('common.loss', {
          count: formatNumber(summary.losses),
          _count: summary.losses,
        })}`,
  );

  setText(
    elements['journal-win-rate'],
    formatWinRatePercent(summary.winRatePercent),
  );
  setText(elements['journal-win-rate-caption'], t('journal.winRateCaption'));

  setText(
    elements['journal-net-pnl'],
    formatSignedMoneyCents(summary.netPnlCents, currency),
  );
  setTone(elements['journal-net-pnl'], summary.netPnlCents);
  setText(
    elements['journal-net-pnl-caption'],
    t('journal.closedBalance', {
      amount: formatMoneyCents(account.closedBalanceCents, currency),
    }),
  );

  const lossStreak = summary.currentLossStreak;
  setText(elements['journal-loss-streak'], formatNumber(lossStreak));
  setText(
    elements['journal-loss-streak-caption'],
    lossStreak === 0
      ? t('journal.noActiveLossStreak')
      : t('journal.consecutiveLosses'),
  );
  elements['journal-loss-streak'].classList.toggle('is-negative', lossStreak > 0);
  elements['journal-loss-streak'].classList.remove('is-positive');

  renderRiskPreview(risk, currency);
  renderJournalList(trades, currency);

  if (typeof syncFormLock === 'function') {
    syncFormLock();
  } else {
    updateJournalDailyLoss({
      editing: false,
      tradeDate: elements['trade-form']?.elements?.tradeDate?.value ?? '',
    });
  }
}

function setActionStatus(elements, message, { error = false } = {}) {
  const status = elements['journal-action-status'];
  status.textContent = message;
  status.hidden = false;
  status.classList.toggle('is-error', error);
  status.classList.toggle('is-success', !error);
}

function clearActionStatus(elements) {
  const status = elements['journal-action-status'];
  status.hidden = true;
  status.textContent = '';
  status.classList.remove('is-error', 'is-success');
}

/**
 * Wires the trade registration/edit form. Guards against double submissions in
 * the UI while the database layer enforces atomicity and duplicate safety.
 */
export function bindTradeForm({
  onSubmit,
  onUpdate,
  getNow = () => new Date(),
} = {}) {
  const elements = getRefs();
  const form = elements['trade-form'];
  const submitButton = elements['trade-form-submit'];
  const cancelButton = elements['trade-form-cancel'];
  const title = elements['trade-entry-title'];
  const status = elements['trade-form-status'];

  let isSubmitting = false;
  let editingTradeId = null;
  let registrationKey = createRegistrationKey();

  const setStatus = (message, { error = false } = {}) => {
    status.textContent = message;
    status.hidden = false;
    status.classList.toggle('is-error', error);
    status.classList.toggle('is-success', !error);
  };

  const clearStatus = () => {
    status.hidden = true;
    status.textContent = '';
    status.classList.remove('is-error', 'is-success');
  };

  const clearFieldError = (field) => {
    const errorElement = form.querySelector(`[data-error-for="${field}"]`);
    if (errorElement) {
      errorElement.hidden = true;
      errorElement.textContent = '';
    }
    for (const input of form.querySelectorAll(`[name="${field}"]`)) {
      input.removeAttribute('aria-invalid');
    }
  };

  const clearErrors = () => {
    for (const field of FORM_FIELDS) {
      clearFieldError(field);
    }
    clearStatus();
  };

  const showFieldError = (field, message) => {
    const errorElement = form.querySelector(`[data-error-for="${field}"]`);
    if (errorElement) {
      errorElement.textContent = message;
      errorElement.hidden = false;
    }
    const inputs = form.querySelectorAll(`[name="${field}"]`);
    for (const input of inputs) {
      input.setAttribute('aria-invalid', 'true');
    }
    inputs[0]?.focus();
  };

  const updateSubmitLabel = () => {
    if (isSubmitting) {
      submitButton.textContent = t('common.saving');
    } else {
      submitButton.textContent = editingTradeId
        ? t('journal.updateTrade')
        : t('journal.saveTrade');
    }
  };

  const refreshLabels = () => {
    title.textContent = editingTradeId
      ? t('journal.editClosedTrade')
      : t('journal.recordClosedTrade');
    cancelButton.textContent = t('journal.cancelEdit');
    updateSubmitLabel();
  };

  const syncLock = () => {
    const tradeDate = form.elements.tradeDate?.value ?? '';
    const editing = editingTradeId !== null;
    const { blocked } = updateJournalDailyLoss({ editing, tradeDate });
    const shouldDisable = isSubmitting || blocked;
    submitButton.disabled = shouldDisable;
    submitButton.dataset.locked = blocked ? 'true' : 'false';
    submitButton.setAttribute('aria-disabled', shouldDisable ? 'true' : 'false');
    if (blocked) {
      submitButton.title = t('dailyLoss.lockTitle');
    } else {
      submitButton.removeAttribute('title');
    }
    return blocked;
  };

  const setSubmitting = (value) => {
    isSubmitting = value;
    updateSubmitLabel();
    form.setAttribute('aria-busy', value ? 'true' : 'false');
    syncLock();
  };

  const setDefaultDate = () => {
    const dateInput = form.elements.tradeDate;
    if (dateInput) {
      dateInput.value = toLocalDateKey(getNow());
    }
  };

  const readValues = () => {
    const data = new FormData(form);
    const read = (name) => {
      const value = data.get(name);
      return typeof value === 'string' ? value : '';
    };

    return {
      symbol: read('symbol'),
      direction: read('direction'),
      entryPrice: read('entryPrice'),
      stopLoss: read('stopLoss'),
      takeProfit: read('takeProfit'),
      riskAmount: read('riskAmount'),
      realizedPnl: read('realizedPnl'),
      result: read('result'),
      tradeDate: read('tradeDate'),
      registrationKey,
    };
  };

  const resetFields = () => {
    form.reset();
    setDefaultDate();
    registrationKey = createRegistrationKey();
    syncLock();
  };

  const setMode = (trade) => {
    editingTradeId = trade?.id ?? null;
    const isEditing = editingTradeId !== null;
    title.textContent = isEditing
      ? t('journal.editClosedTrade')
      : t('journal.recordClosedTrade');
    cancelButton.hidden = !isEditing;
    refreshLabels();
    syncLock();
  };

  const cancelEdit = () => {
    if (isSubmitting) {
      return;
    }
    setMode(null);
    resetFields();
    clearErrors();
  };

  const startEdit = (trade) => {
    if (!trade || typeof trade.id !== 'string') {
      return;
    }
    clearErrors();
    setMode(trade);

    const setValue = (name, value) => {
      const field = form.elements[name];
      if (field && 'value' in field) {
        field.value = value ?? '';
      }
    };

    setValue('symbol', trade.symbol ?? '');
    setValue('entryPrice', trade.entryPrice ?? '');
    setValue('stopLoss', trade.stopLoss ?? '');
    setValue('takeProfit', trade.takeProfit ?? '');
    setValue('riskAmount', centsToDecimalString(trade.riskAmountCents));
    setValue('realizedPnl', centsToDecimalString(trade.netPnlCents));
    setValue('tradeDate', trade.tradeDate ?? toLocalDateKey(getNow()));

    for (const input of form.querySelectorAll('input[name="direction"]')) {
      input.checked = input.value === trade.direction;
    }
    for (const input of form.querySelectorAll('input[name="result"]')) {
      input.checked = input.value === trade.result;
    }

    syncLock();
    form.elements.symbol?.focus();
  };

  syncFormLock = syncLock;
  setDefaultDate();
  refreshLabels();
  syncLock();

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    clearErrors();
    setSubmitting(true);

    try {
      const values = readValues();
      if (editingTradeId) {
        if (typeof onUpdate !== 'function') {
          throw new Error(t('journal.editUnavailable'));
        }
        await onUpdate(editingTradeId, values);
        setMode(null);
        resetFields();
        clearErrors();
        setStatus(t('journal.updated'));
      } else {
        await onSubmit(values);
        resetFields();
        clearErrors();
        setStatus(t('journal.saved'));
      }
      form.elements.symbol?.focus();
    } catch (error) {
      if (
        error instanceof ValidationError &&
        error.field &&
        FORM_FIELDS.includes(error.field)
      ) {
        showFieldError(error.field, translateRuntimeMessage(error.message));
      } else if (error?.code === 'DUPLICATE_TRADE') {
        setStatus(
          translateRuntimeMessage(
            error.message ?? 'This trade submission was already saved.',
          ),
          { error: true },
        );
      } else if (error?.code === 'DAILY_TRADE_LOCK') {
        setStatus(t('dailyLoss.lockBody'), { error: true });
        syncLock();
      } else {
        setStatus(
          error instanceof Error && error.message
            ? translateRuntimeMessage(error.message)
            : t('journal.saveFailed'),
          { error: true },
        );
      }
    } finally {
      setSubmitting(false);
    }
  });

  cancelButton.addEventListener('click', () => {
    cancelEdit();
  });

  form.addEventListener('input', () => {
    clearErrors();
    syncLock();
  });

  form.addEventListener('change', () => {
    clearErrors();
    syncLock();
  });

  return {
    startEdit,
    cancelEdit,
    reset: cancelEdit,
    isEditing: () => editingTradeId !== null,
    refreshLanguage: refreshLabels,
  };
}

/**
 * Wires edit/delete actions in the journal trade list. Deletion requires an
 * explicit confirmation before the callback is invoked.
 */
export function bindJournalActions({
  onEdit,
  onDelete,
  confirmDelete = (trade) => {
    const label = trade.symbol
      ? t('journal.deleteConfirmSymbol', { symbol: trade.symbol })
      : t('journal.deleteConfirmThis');
    const pnl = Number.isSafeInteger(trade.netPnlCents)
      ? ` (${formatSignedMoneyCents(trade.netPnlCents, currentCurrency)})`
      : '';
    return window.confirm(t('journal.deleteConfirm', { label, pnl }));
  },
} = {}) {
  const elements = getRefs();
  const listBody = elements['journal-list-body'];
  let isBusy = false;

  listBody.addEventListener('click', async (event) => {
    const button = event.target.closest?.('button[data-action]');
    if (!button || isBusy) {
      return;
    }
    const tradeId = button.dataset.tradeId;
    const trade = currentTradesById.get(tradeId);
    if (!trade) {
      return;
    }

    if (button.dataset.action === 'edit') {
      if (typeof onEdit === 'function') {
        onEdit(trade);
      }
      return;
    }

    if (button.dataset.action === 'delete') {
      if (!confirmDelete(trade)) {
        return;
      }
      isBusy = true;
      clearActionStatus(elements);
      button.disabled = true;
      try {
        await onDelete(tradeId);
        setActionStatus(elements, t('journal.deleted'));
      } catch (error) {
        setActionStatus(
          elements,
          error instanceof Error && error.message
            ? translateRuntimeMessage(error.message)
            : t('journal.deleteFailed'),
          { error: true },
        );
      } finally {
        isBusy = false;
        button.disabled = false;
      }
    }
  });
}
