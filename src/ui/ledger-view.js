import { t, translateRuntimeMessage } from '../i18n/index.js';
import { ValidationError } from '../calculations/errors.js';
import {
  formatMoneyCents,
  formatNumber,
  formatSignedMoneyCents,
  formatTradeTimestamp,
} from './formatters.js';

let refs = null;

function getRefs() {
  if (refs) {
    return refs;
  }

  const ids = [
    'ledger-count',
    'balance-event-form',
    'ledger-type',
    'ledger-amount',
    'ledger-reason',
    'ledger-submit',
    'ledger-form-status',
    'ledger-list-body',
    'empty-ledger-template',
  ];

  refs = {};
  for (const id of ids) {
    const element = document.getElementById(id);
    if (!element) {
      throw new Error(`Ledger markup is missing the "${id}" element.`);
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

function entryLabel(entry) {
  switch (entry.type) {
    case 'initial_balance':
      return t('ledger.initialBalance');
    case 'trade_pnl':
      if (entry.operation === 'edit') {
        return t('ledger.tradeEditAdjustment');
      }
      if (entry.operation === 'delete') {
        return t('ledger.deletedTradeReversal');
      }
      return t('ledger.realizedTradePnl');
    case 'deposit':
      return t('ledger.deposit');
    case 'withdrawal':
      return t('ledger.withdrawal');
    case 'adjustment':
      return t('ledger.manualAdjustment');
    default:
      return t('ledger.ledgerEntry');
  }
}

function createLedgerRow(entry, currency) {
  const row = createElement('li', 'ledger-row');

  const typeKey =
    typeof entry.type === 'string'
      ? entry.type.replace(/_/g, '-')
      : 'other';
  const badge = createElement(
    'span',
    `ledger-type ledger-type--${typeKey}`,
  );
  badge.textContent = entryLabel(entry);

  const details = createElement('div', 'ledger-details');
  const title = createElement('p', 'ledger-title');
  title.textContent =
    typeof entry.reason === 'string' && entry.reason.trim().length > 0
      ? entry.reason.trim()
      : entryLabel(entry);

  const meta = createElement('p', 'ledger-meta');
  const when = formatTradeTimestamp(entry.occurredAt ?? entry.createdAt);
  const balance = Number.isSafeInteger(entry.balanceAfterCents)
    ? formatMoneyCents(entry.balanceAfterCents, currency)
    : '—';
  meta.textContent = t('ledger.meta', { when, balance });
  details.append(title, meta);

  const amount = createElement('span', 'ledger-amount');
  const amountCents = Number.isSafeInteger(entry.amountCents)
    ? entry.amountCents
    : 0;
  amount.textContent =
    entry.type === 'initial_balance'
      ? formatMoneyCents(amountCents, currency)
      : formatSignedMoneyCents(amountCents, currency);
  if (amountCents > 0) {
    amount.classList.add('is-positive');
  } else if (amountCents < 0) {
    amount.classList.add('is-negative');
  }

  row.append(badge, details, amount);
  return row;
}

export function renderLedger(model) {
  const elements = getRefs();
  const { account, ledgerEntries = [] } = model;
  if (!account) {
    return;
  }
  const currency = account.currency;

  elements['ledger-count'].textContent = t('common.entries', {
    count: formatNumber(ledgerEntries.length),
    _count: ledgerEntries.length,
  });

  if (ledgerEntries.length === 0) {
    const fragment = elements['empty-ledger-template'].content.cloneNode(true);
    elements['ledger-list-body'].replaceChildren(fragment);
    return;
  }

  const list = createElement('ul', 'ledger-list');
  const recent = [...ledgerEntries].reverse();
  for (const entry of recent) {
    list.append(createLedgerRow(entry, currency));
  }
  elements['ledger-list-body'].replaceChildren(list);
}

export function bindLedgerForm({ onSubmit } = {}) {
  const elements = getRefs();
  const form = elements['balance-event-form'];
  const submitButton = elements['ledger-submit'];
  const status = elements['ledger-form-status'];
  const typeSelect = elements['ledger-type'];
  const amountInput = elements['ledger-amount'];
  const reasonInput = elements['ledger-reason'];

  let isSubmitting = false;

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

  const syncReasonRequirement = () => {
    const required = typeSelect.value === 'adjustment';
    reasonInput.required = required;
    reasonInput.placeholder = required
      ? t('ledger.requiredReason')
      : t('ledger.optionalNote');
  };

  const refreshLanguage = () => {
    syncReasonRequirement();
    if (!isSubmitting) {
      submitButton.textContent = t('ledger.recordEvent');
    }
  };

  typeSelect.addEventListener('change', () => {
    clearStatus();
    syncReasonRequirement();
  });

  form.addEventListener('input', () => {
    clearStatus();
    amountInput.removeAttribute('aria-invalid');
    reasonInput.removeAttribute('aria-invalid');
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }
    clearStatus();
    isSubmitting = true;
    submitButton.disabled = true;
    submitButton.textContent = t('common.saving');

    try {
      await onSubmit({
        type: typeSelect.value,
        amount: amountInput.value,
        reason: reasonInput.value,
      });
      form.reset();
      syncReasonRequirement();
      setStatus(t('ledger.recorded'));
      amountInput.focus();
    } catch (error) {
      if (error instanceof ValidationError) {
        if (error.field === 'amount') {
          amountInput.setAttribute('aria-invalid', 'true');
          amountInput.focus();
        } else if (error.field === 'reason') {
          reasonInput.setAttribute('aria-invalid', 'true');
          reasonInput.focus();
        }
      }
      setStatus(
        error instanceof Error && error.message
          ? translateRuntimeMessage(error.message)
          : t('ledger.failed'),
        { error: true },
      );
    } finally {
      isSubmitting = false;
      submitButton.disabled = false;
      submitButton.textContent = t('ledger.recordEvent');
    }
  });

  syncReasonRequirement();

  return {
    reset: () => {
      form.reset();
      syncReasonRequirement();
      clearStatus();
    },
    refreshLanguage,
  };
}
