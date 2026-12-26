import { t, translateRuntimeMessage } from '../i18n/index.js';
import { ValidationError } from '../calculations/errors.js';
import {
  formatDecimalValue,
  formatInstrumentSource,
  formatLtr,
  formatNumber,
  formatTradeTimestamp,
} from './formatters.js';

const SPEC_FIELDS = [
  'provider',
  'symbol',
  'instrumentType',
  'contractSize',
  'tickSize',
  'tickValue',
  'quoteCurrency',
  'profitCurrency',
  'conversionCurrency',
  'conversionRate',
  'minVolume',
  'maxVolume',
  'volumeStep',
  'pricePrecision',
  'source',
  'verificationStatus',
  'notes',
];

let refs = null;
let currentInstruments = [];

function getRefs() {
  if (refs) {
    return refs;
  }

  const ids = [
    'instruments-view',
    'instrument-new-button',
    'instrument-count',
    'instrument-action-status',
    'instrument-list-body',
    'empty-instruments-template',
    'instrument-dialog',
    'instrument-form',
    'instrument-dialog-kicker',
    'instrument-dialog-title',
    'instrument-form-submit',
    'instrument-form-cancel',
    'instrument-dialog-close',
    'instrument-form-status',
    'instrument-copy-dialog',
    'instrument-copy-form',
    'instrument-copy-summary',
    'instrument-copy-provider',
    'instrument-copy-submit',
    'instrument-copy-cancel',
    'instrument-copy-close',
    'instrument-copy-status',
  ];

  refs = {};
  for (const id of ids) {
    const element = document.getElementById(id);
    if (!element) {
      throw new Error(`Instrument markup is missing the "${id}" element.`);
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

function typeLabel(type) {
  const key = `instrumentType.${type}`;
  const translated = t(key);
  return translated === key ? t('instrumentType.other') : translated;
}

function statusLabel(status) {
  return status === 'verified' ? t('common.verified') : t('common.unverified');
}

function appendFact(list, label, value) {
  const row = createElement('div', 'instrument-fact');
  const term = createElement('dt');
  term.textContent = label;
  const detail = createElement('dd');
  detail.textContent = value;
  row.append(term, detail);
  list.append(row);
}

function createInstrumentCard(instrument) {
  const card = createElement('li', 'instrument-card');
  card.dataset.instrumentId = instrument.id;

  const head = createElement('div', 'instrument-card-head');
  const identity = createElement('div');
  const symbol = createElement('p', 'instrument-symbol');
  symbol.textContent = formatLtr(instrument.symbol);
  const provider = createElement('p', 'instrument-provider');
  provider.textContent = `${instrument.provider} · ${typeLabel(instrument.instrumentType)}`;
  identity.append(symbol, provider);

  const verified = instrument.verificationStatus === 'verified';
  const status = createElement(
    'span',
    `instrument-status ${verified ? 'instrument-status--verified' : 'instrument-status--unverified'}`,
  );
  status.textContent = statusLabel(instrument.verificationStatus);
  head.append(identity, status);

  const facts = createElement('dl', 'instrument-facts');
  appendFact(facts, t('instrument.contractSize'), formatDecimalValue(instrument.contractSize));
  appendFact(facts, t('instrument.tickSize'), formatDecimalValue(instrument.tickSize));
  appendFact(
    facts,
    t('instrument.tickValue'),
    t('instrument.tickValueValue', {
      value: formatDecimalValue(instrument.tickValue),
      currency: formatLtr(instrument.profitCurrency),
    }),
  );
  appendFact(facts, t('instrument.quoteCurrency'), formatLtr(instrument.quoteCurrency));
  appendFact(facts, t('instrument.profitCurrency'), formatLtr(instrument.profitCurrency));
  appendFact(
    facts,
    t('instrument.conversion'),
    instrument.conversionCurrency && instrument.conversionRate
      ? t('instrument.conversionValue', {
          from: formatLtr(instrument.profitCurrency),
          rate: formatDecimalValue(instrument.conversionRate),
          to: formatLtr(instrument.conversionCurrency),
        })
      : t('instrument.conversionNotSet'),
  );
  appendFact(
    facts,
    t('instrument.volumeRange'),
    t('instrument.volumeRangeValue', {
      min: formatDecimalValue(instrument.minVolume),
      max: formatDecimalValue(instrument.maxVolume),
    }),
  );
  appendFact(
    facts,
    t('instrument.volumeStep'),
    t('instrument.volumeStepValue', { step: formatDecimalValue(instrument.volumeStep) }),
  );
  appendFact(
    facts,
    t('instrument.pricePrecision'),
    t('instrument.pricePrecisionValue', {
      precision: formatNumber(instrument.pricePrecision),
    }),
  );
  appendFact(facts, t('instrument.source'), formatInstrumentSource(instrument.source));
  if (instrument.notes) {
    appendFact(facts, t('instrument.notes'), instrument.notes);
  }
  if (verified && instrument.verifiedAt) {
    appendFact(
      facts,
      t('instrument.verifiedAt'),
      formatTradeTimestamp(instrument.verifiedAt),
    );
  }

  const actions = createElement('div', 'instrument-actions');
  const editButton = createElement('button', 'text-button');
  editButton.type = 'button';
  editButton.dataset.instrumentAction = 'edit';
  editButton.dataset.instrumentId = instrument.id;
  editButton.textContent = t('instrument.edit');

  const copyButton = createElement('button', 'text-button');
  copyButton.type = 'button';
  copyButton.dataset.instrumentAction = 'copy';
  copyButton.dataset.instrumentId = instrument.id;
  copyButton.textContent = t('instrument.copy');

  const deleteButton = createElement('button', 'text-button text-button--danger');
  deleteButton.type = 'button';
  deleteButton.dataset.instrumentAction = 'delete';
  deleteButton.dataset.instrumentId = instrument.id;
  deleteButton.textContent = t('instrument.delete');

  actions.append(editButton, copyButton, deleteButton);
  card.append(head, facts, actions);
  return card;
}

export function renderInstruments(model) {
  const elements = getRefs();
  const instruments = Array.isArray(model.instruments) ? model.instruments : [];
  currentInstruments = instruments;

  elements['instrument-count'].textContent = t('instrument.count', {
    count: formatNumber(instruments.length),
    _count: instruments.length,
  });

  const body = elements['instrument-list-body'];
  if (instruments.length === 0) {
    const template = elements['empty-instruments-template'];
    body.replaceChildren(template.content.cloneNode(true));
    return;
  }

  const list = createElement('ul', 'instrument-list');
  for (const instrument of instruments) {
    list.append(createInstrumentCard(instrument));
  }
  body.replaceChildren(list);
}

function openDialog(dialog) {
  if (typeof dialog.showModal === 'function') {
    if (!dialog.open) {
      dialog.showModal();
    }
  } else {
    dialog.setAttribute('open', '');
  }
}

function closeDialog(dialog) {
  if (typeof dialog.close === 'function') {
    if (dialog.open) {
      dialog.close();
    }
  } else {
    dialog.removeAttribute('open');
  }
}

function clearStatusElement(status) {
  status.hidden = true;
  status.textContent = '';
  status.classList.remove('is-error', 'is-success');
}

function setStatusElement(status, message, { error = false } = {}) {
  status.textContent = message;
  status.hidden = false;
  status.classList.toggle('is-error', error);
  status.classList.toggle('is-success', !error);
}

function clearFieldError(form, field) {
  const errorElement = form.querySelector(`[data-error-for="${field}"]`);
  if (errorElement) {
    errorElement.hidden = true;
    errorElement.textContent = '';
  }
  const input = form.elements.namedItem(field);
  if (input && typeof input.removeAttribute === 'function') {
    input.removeAttribute('aria-invalid');
  }
}

function showFieldError(form, field, message) {
  const errorElement = form.querySelector(`[data-error-for="${field}"]`);
  if (errorElement) {
    errorElement.textContent = message;
    errorElement.hidden = false;
  }
  const input = form.elements.namedItem(field);
  if (input && typeof input.setAttribute === 'function') {
    input.setAttribute('aria-invalid', 'true');
    if (typeof input.focus === 'function') {
      input.focus();
    }
  }
}

function clearFormErrors(form) {
  for (const field of SPEC_FIELDS) {
    clearFieldError(form, field);
  }
}

function readSpecForm(form) {
  const data = new FormData(form);
  const result = {};
  for (const field of SPEC_FIELDS) {
    const value = data.get(field);
    result[field] = typeof value === 'string' ? value : '';
  }
  return result;
}

function populateForm(form, instrument) {
  for (const field of SPEC_FIELDS) {
    const input = form.elements.namedItem(field);
    if (!input) {
      continue;
    }
    const value = instrument[field];
    input.value =
      field === 'pricePrecision'
        ? String(value ?? '')
        : typeof value === 'string'
          ? value
          : '';
  }
}

export function bindInstrumentActions({
  onCreate,
  onUpdate,
  onDelete,
  onCopy,
} = {}) {
  const elements = getRefs();
  const form = elements['instrument-form'];
  const dialog = elements['instrument-dialog'];
  const submitButton = elements['instrument-form-submit'];
  const formStatus = elements['instrument-form-status'];
  const copyForm = elements['instrument-copy-form'];
  const copyDialog = elements['instrument-copy-dialog'];
  const copySubmit = elements['instrument-copy-submit'];
  const copyStatus = elements['instrument-copy-status'];
  const actionStatus = elements['instrument-action-status'];

  let mode = 'create';
  let editingId = null;
  let copyingId = null;
  let isBusy = false;
  let isCopyBusy = false;

  const setBusy = (value) => {
    isBusy = value;
    submitButton.disabled = value;
    submitButton.textContent = value
      ? t('common.saving')
      : mode === 'edit'
        ? t('instrument.saveChanges')
        : t('instrument.saveSpecification');
    form.setAttribute('aria-busy', value ? 'true' : 'false');
  };

  const setCopyBusy = (value) => {
    isCopyBusy = value;
    copySubmit.disabled = value;
    copySubmit.textContent = value
      ? t('instrument.copying')
      : t('instrument.copyAsUnverified');
    copyForm.setAttribute('aria-busy', value ? 'true' : 'false');
  };

  const refreshLanguage = () => {
    elements['instrument-new-button'].textContent = t('instrument.addTitle');
    elements['instrument-form-cancel'].textContent = t('common.cancel');
    elements['instrument-copy-cancel'].textContent = t('common.cancel');
    if (!dialog.open) {
      elements['instrument-dialog-kicker'].textContent = t('instrument.kicker');
      elements['instrument-dialog-title'].textContent = t('instrument.addTitle');
    }
    if (!isBusy) {
      submitButton.textContent =
        mode === 'edit'
          ? t('instrument.saveChanges')
          : t('instrument.saveSpecification');
    }
    if (!isCopyBusy) {
      copySubmit.textContent = t('instrument.copyAsUnverified');
    }
  };

  const openCreate = () => {
    mode = 'create';
    editingId = null;
    form.reset();
    clearFormErrors(form);
    clearStatusElement(formStatus);
    elements['instrument-dialog-kicker'].textContent = t('instrument.kicker');
    elements['instrument-dialog-title'].textContent = t('instrument.addTitle');
    form.elements.namedItem('instrumentType').value = 'forex';
    form.elements.namedItem('verificationStatus').value = 'unverified';
    submitButton.textContent = t('instrument.saveSpecification');
    openDialog(dialog);
    form.elements.namedItem('provider')?.focus();
  };

  const openEdit = (instrument) => {
    if (!instrument) {
      return;
    }
    mode = 'edit';
    editingId = instrument.id;
    form.reset();
    clearFormErrors(form);
    clearStatusElement(formStatus);
    elements['instrument-dialog-kicker'].textContent = t('instrument.kicker');
    elements['instrument-dialog-title'].textContent = t('instrument.editTitle', {
      provider: instrument.provider,
      symbol: instrument.symbol,
    });
    populateForm(form, instrument);
    submitButton.textContent = t('instrument.saveChanges');
    openDialog(dialog);
    form.elements.namedItem('provider')?.focus();
  };

  const openCopy = (instrument) => {
    if (!instrument) {
      return;
    }
    copyingId = instrument.id;
    copyForm.reset();
    clearFieldError(copyForm, 'provider');
    clearStatusElement(copyStatus);
    elements['instrument-copy-summary'].textContent = t('instrument.copySummary', {
      symbol: instrument.symbol,
      provider: instrument.provider,
      type: typeLabel(instrument.instrumentType),
    });
    copySubmit.textContent = t('instrument.copyAsUnverified');
    openDialog(copyDialog);
    elements['instrument-copy-provider']?.focus();
  };

  elements['instrument-new-button'].addEventListener('click', openCreate);

  elements['instrument-list-body'].addEventListener('click', async (event) => {
    const button = event.target.closest('[data-instrument-action]');
    if (!button) {
      return;
    }
    const instrumentId = button.dataset.instrumentId;
    const instrument = currentInstruments.find(
      (item) => item.id === instrumentId,
    );
    if (!instrument) {
      return;
    }
    const action = button.dataset.instrumentAction;
    if (action === 'edit') {
      openEdit(instrument);
      return;
    }
    if (action === 'copy') {
      openCopy(instrument);
      return;
    }
    if (action === 'delete') {
      const confirmed = window.confirm(
        t('instrument.deleteConfirm', {
          provider: instrument.provider,
          symbol: instrument.symbol,
        }),
      );
      if (!confirmed) {
        return;
      }
      if (typeof onDelete !== 'function') {
        setStatusElement(actionStatus, t('instrument.deleteUnavailable'), {
          error: true,
        });
        return;
      }
      button.disabled = true;
      clearStatusElement(actionStatus);
      try {
        await onDelete(instrumentId);
        setStatusElement(
          actionStatus,
          t('instrument.deleted', {
            provider: instrument.provider,
            symbol: instrument.symbol,
          }),
        );
      } catch (error) {
        button.disabled = false;
        setStatusElement(
          actionStatus,
          error instanceof Error && error.message
            ? translateRuntimeMessage(error.message)
            : t('instrument.deleteFailed'),
          { error: true },
        );
      }
    }
  });

  elements['instrument-dialog-close'].addEventListener('click', () =>
    closeDialog(dialog),
  );
  elements['instrument-form-cancel'].addEventListener('click', () =>
    closeDialog(dialog),
  );
  dialog.addEventListener('close', () => {
    clearFormErrors(form);
    clearStatusElement(formStatus);
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (isBusy) {
      return;
    }
    clearFormErrors(form);
    clearStatusElement(formStatus);
    const input = readSpecForm(form);
    const currentMode = mode;
    setBusy(true);

    try {
      if (currentMode === 'create') {
        if (typeof onCreate !== 'function') {
          throw new Error(t('instrument.addUnavailable'));
        }
        await onCreate(input);
      } else {
        if (typeof onUpdate !== 'function') {
          throw new Error(t('instrument.updateUnavailable'));
        }
        await onUpdate(editingId, input);
      }
      closeDialog(dialog);
      clearStatusElement(actionStatus);
      const provider = input.provider.trim();
      const symbol = input.symbol.trim().toUpperCase();
      setStatusElement(
        actionStatus,
        currentMode === 'create'
          ? t('instrument.added', { provider, symbol })
          : t('instrument.updated', { provider, symbol }),
      );
    } catch (error) {
      if (
        error instanceof ValidationError &&
        typeof error.field === 'string' &&
        SPEC_FIELDS.includes(error.field)
      ) {
        showFieldError(form, error.field, translateRuntimeMessage(error.message));
      } else {
        setStatusElement(
          formStatus,
          error instanceof Error && error.message
            ? translateRuntimeMessage(error.message)
            : t('instrument.saveFailed'),
          { error: true },
        );
      }
    } finally {
      setBusy(false);
    }
  });

  form.addEventListener('input', () => {
    clearFormErrors(form);
    clearStatusElement(formStatus);
  });

  elements['instrument-copy-close'].addEventListener('click', () =>
    closeDialog(copyDialog),
  );
  elements['instrument-copy-cancel'].addEventListener('click', () =>
    closeDialog(copyDialog),
  );
  copyDialog.addEventListener('close', () => {
    clearFieldError(copyForm, 'provider');
    clearStatusElement(copyStatus);
  });

  copyForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (isCopyBusy) {
      return;
    }
    clearFieldError(copyForm, 'provider');
    clearStatusElement(copyStatus);
    const provider = elements['instrument-copy-provider'].value;
    setCopyBusy(true);
    try {
      if (typeof onCopy !== 'function') {
        throw new Error(t('instrument.copyUnavailable'));
      }
      await onCopy(copyingId, provider);
      closeDialog(copyDialog);
      clearStatusElement(actionStatus);
      setStatusElement(
        actionStatus,
        t('instrument.copied', { provider: provider.trim() }),
      );
    } catch (error) {
      if (
        error instanceof ValidationError &&
        error.field === 'provider'
      ) {
        showFieldError(copyForm, 'provider', translateRuntimeMessage(error.message));
      } else {
        setStatusElement(
          copyStatus,
          error instanceof Error && error.message
            ? translateRuntimeMessage(error.message)
            : t('instrument.copyFailed'),
          { error: true },
        );
      }
    } finally {
      setCopyBusy(false);
    }
  });

  copyForm.addEventListener('input', () => {
    clearFieldError(copyForm, 'provider');
    clearStatusElement(copyStatus);
  });

  refreshLanguage();

  return {
    openCreate,
    openEdit,
    openCopy,
    refreshLanguage,
  };
}
