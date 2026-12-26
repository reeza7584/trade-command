import { t, translateRuntimeMessage } from '../i18n/index.js';
import { ValidationError } from '../calculations/errors.js';
import { formatLtr, formatMoneyCents } from './formatters.js';

let refs = null;
let lastActiveAccountId = null;
let lastActiveAccount = null;

const FORM_FIELDS = [
  'name',
  'accountType',
  'currency',
  'initialBalance',
  'riskPercent',
  'riskLimit',
  'drawdownLimit',
];

function getRefs() {
  if (refs) {
    return refs;
  }

  const ids = [
    'account-select',
    'account-new-button',
    'account-settings-button',
    'account-dialog',
    'account-form',
    'account-dialog-title',
    'account-dialog-kicker',
    'account-form-submit',
    'account-form-cancel',
    'account-dialog-close',
    'account-form-status',
    'account-initial-field',
    'account-initial-input',
    'account-balance-note-field',
    'account-balance-note',
  ];

  refs = {};
  for (const id of ids) {
    const element = document.getElementById(id);
    if (!element) {
      throw new Error(`Account markup is missing the "${id}" element.`);
    }
    refs[id] = element;
  }

  return refs;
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

function bpsToPercentString(bps) {
  if (!Number.isSafeInteger(bps) || bps < 0) {
    return '';
  }
  const whole = Math.floor(bps / 100);
  const fraction = String(bps % 100).padStart(2, '0');
  return `${whole}.${fraction}`;
}

export function renderAccountControls(model) {
  const elements = getRefs();
  const { accounts, account } = model;
  const select = elements['account-select'];

  const options = accounts.map((item) => {
    const option = document.createElement('option');
    option.value = item.id;
    option.textContent = `${item.name} · ${formatLtr(item.currency)}`;
    return option;
  });
  select.replaceChildren(...options);
  select.disabled = accounts.length === 0;
  if (account?.id) {
    select.value = account.id;
    lastActiveAccountId = account.id;
    lastActiveAccount = account;
  }
  elements['account-settings-button'].disabled = !account;
  elements['account-new-button'].disabled = false;
}

function setStatus(elements, message, { error = false } = {}) {
  const status = elements['account-form-status'];
  status.textContent = message;
  status.hidden = false;
  status.classList.toggle('is-error', error);
  status.classList.toggle('is-success', !error);
}

function clearStatus(elements) {
  const status = elements['account-form-status'];
  status.hidden = true;
  status.textContent = '';
  status.classList.remove('is-error', 'is-success');
}

function clearFieldError(form, field) {
  const errorElement = form.querySelector(`[data-error-for="${field}"]`);
  if (errorElement) {
    errorElement.hidden = true;
    errorElement.textContent = '';
  }
  for (const input of form.querySelectorAll(`[name="${field}"]`)) {
    input.removeAttribute('aria-invalid');
  }
}

function showFieldError(form, field, message) {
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
}

export function bindAccountControls({
  onSwitch,
  onCreate,
  onUpdate,
} = {}) {
  const elements = getRefs();
  const select = elements['account-select'];
  const dialog = elements['account-dialog'];
  const form = elements['account-form'];
  const submitButton = elements['account-form-submit'];

  let mode = 'create';
  let editingAccountId = null;
  let isBusy = false;

  const refreshLanguage = () => {
    elements['account-new-button'].textContent = t('header.newAccount');
    elements['account-settings-button'].textContent = t('header.accountSettings');
    if (!dialog.open) {
      elements['account-dialog-kicker'].textContent = t(
        mode === 'edit' ? 'account.kickerActive' : 'account.kickerSetup',
      );
      elements['account-dialog-title'].textContent = t(
        mode === 'edit' ? 'account.settingsTitle' : 'account.newTitle',
      );
    }
    elements['account-form-cancel'].textContent = t('common.cancel');
    submitButton.textContent = isBusy
      ? t('common.saving')
      : mode === 'edit'
        ? t('account.saveSettings')
        : t('account.create');
    if (mode === 'edit' && lastActiveAccount) {
      setBalanceNote(lastActiveAccount);
    }
  };

  const setBalanceNote = (account) => {
    elements['account-balance-note'].textContent = t('account.balanceNote', {
      initial: formatMoneyCents(account.initialBalanceCents, account.currency),
      current: formatMoneyCents(account.closedBalanceCents, account.currency),
    });
  };

  const clearErrors = () => {
    for (const field of FORM_FIELDS) {
      clearFieldError(form, field);
    }
    clearStatus(elements);
  };

  const openDialog = () => {
    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else {
      dialog.setAttribute('open', '');
    }
  };

  const closeDialog = () => {
    if (typeof dialog.close === 'function') {
      if (dialog.open) {
        dialog.close();
      }
    } else {
      dialog.removeAttribute('open');
    }
  };

  const setBusy = (value) => {
    isBusy = value;
    submitButton.disabled = value;
    submitButton.textContent = value
      ? t('common.saving')
      : mode === 'edit'
        ? t('account.saveSettings')
        : t('account.create');
    form.setAttribute('aria-busy', value ? 'true' : 'false');
  };

  const readValue = (data, name) => {
    const value = data.get(name);
    return typeof value === 'string' ? value : '';
  };

  const openCreate = () => {
    mode = 'create';
    editingAccountId = null;
    form.reset();
    clearErrors();
    elements['account-dialog-kicker'].textContent = t('account.kickerSetup');
    elements['account-dialog-title'].textContent = t('account.newTitle');
    elements['account-initial-field'].hidden = false;
    elements['account-initial-input'].disabled = false;
    elements['account-initial-input'].required = true;
    elements['account-balance-note-field'].hidden = true;
    form.elements.currency.value = 'USD';
    form.elements.accountType.value = 'Prop';
    form.elements.riskPercent.value = '';
    submitButton.textContent = t('account.create');
    openDialog();
    form.elements.name?.focus();
  };

  const openEdit = (account) => {
    if (!account) {
      return;
    }
    mode = 'edit';
    editingAccountId = account.id;
    form.reset();
    clearErrors();
    elements['account-dialog-kicker'].textContent = t('account.kickerActive');
    elements['account-dialog-title'].textContent = t('account.settingsTitle');
    elements['account-initial-field'].hidden = true;
    elements['account-initial-input'].disabled = true;
    elements['account-initial-input'].required = false;
    elements['account-balance-note-field'].hidden = false;
    setBalanceNote(account);
    form.elements.name.value = account.name ?? '';
    form.elements.accountType.value = account.accountType ?? 'Other';
    form.elements.currency.value = account.currency ?? 'USD';
    form.elements.riskPercent.value = bpsToPercentString(account.riskBps);
    form.elements.riskLimit.value =
      account.riskLimitCents > 0
        ? centsToDecimalString(account.riskLimitCents)
        : '';
    form.elements.drawdownLimit.value =
      account.drawdownLimitCents > 0
        ? centsToDecimalString(account.drawdownLimitCents)
        : '';
    submitButton.textContent = t('account.saveSettings');
    openDialog();
    form.elements.name?.focus();
  };

  select.addEventListener('change', async () => {
    const nextId = select.value;
    if (!nextId || typeof onSwitch !== 'function') {
      return;
    }
    select.disabled = true;
    try {
      await onSwitch(nextId);
    } catch (error) {
      console.error('[TRADE COMMAND] Could not switch accounts:', error);
      if (lastActiveAccountId) {
        select.value = lastActiveAccountId;
      }
    } finally {
      select.disabled = false;
    }
  });

  elements['account-new-button'].addEventListener('click', openCreate);
  elements['account-settings-button'].addEventListener('click', () => {
    openEdit(lastActiveAccount);
  });

  elements['account-dialog-close'].addEventListener('click', closeDialog);
  elements['account-form-cancel'].addEventListener('click', closeDialog);
  dialog.addEventListener('close', () => {
    clearErrors();
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (isBusy) {
      return;
    }
    clearErrors();
    setBusy(true);

    try {
      const data = new FormData(form);
      const payload = {
        name: readValue(data, 'name'),
        accountType: readValue(data, 'accountType'),
        currency: readValue(data, 'currency'),
        riskPercent: readValue(data, 'riskPercent'),
        riskLimit: readValue(data, 'riskLimit'),
        drawdownLimit: readValue(data, 'drawdownLimit'),
      };

      if (mode === 'create') {
        payload.initialBalance = readValue(data, 'initialBalance');
        if (typeof onCreate !== 'function') {
          throw new Error(t('account.createUnavailable'));
        }
        await onCreate(payload);
      } else {
        if (typeof onUpdate !== 'function') {
          throw new Error(t('account.settingsUnavailable'));
        }
        await onUpdate(editingAccountId, payload);
      }

      closeDialog();
    } catch (error) {
      if (
        error instanceof ValidationError &&
        error.field &&
        FORM_FIELDS.includes(error.field)
      ) {
        showFieldError(form, error.field, translateRuntimeMessage(error.message));
      } else {
        setStatus(
          elements,
          error instanceof Error && error.message
            ? translateRuntimeMessage(error.message)
            : t('account.saveFailed'),
          { error: true },
        );
      }
    } finally {
      setBusy(false);
    }
  });

  form.addEventListener('input', clearErrors);
  form.addEventListener('change', clearErrors);

  refreshLanguage();

  return {
    openCreate,
    openEdit,
    refreshLanguage,
  };
}
