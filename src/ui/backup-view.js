import {
  BACKUP_ERROR_CODES,
  MAX_BACKUP_TEXT_BYTES,
  parseBackupText,
} from '../backup/backup-format.js';
import { getLocale, t } from '../i18n/index.js';
import { downloadTextFile } from './download.js';

const ELEMENT_IDS = [
  'backup-download-button',
  'backup-action-status',
  'restore-file-input',
  'restore-file-button-label',
  'restore-file-name',
  'restore-action-status',
  'export-scope-active',
  'export-scope-all',
  'export-scope-active-label',
  'export-trades-button',
  'export-ledger-button',
  'export-summary-button',
  'export-status',
  'restore-confirm-dialog',
  'restore-confirm-form',
  'restore-confirm-close',
  'restore-confirm-cancel',
  'restore-confirm-button',
  'restore-confirm-status',
  'restore-summary',
];

let refs = null;
let lastModel = null;

function getRefs() {
  if (refs) {
    return refs;
  }
  refs = {};
  for (const id of ELEMENT_IDS) {
    const element = document.getElementById(id);
    if (!element) {
      throw new Error(`Backup markup is missing the "${id}" element.`);
    }
    refs[id] = element;
  }
  return refs;
}

function setStatus(element, message, { error = false } = {}) {
  element.textContent = message;
  element.hidden = false;
  element.classList.toggle('is-error', error);
  element.classList.toggle('is-success', !error);
}

function clearStatus(element) {
  element.hidden = true;
  element.textContent = '';
  element.classList.remove('is-error', 'is-success');
}

function describeBackupError(error) {
  switch (error?.code) {
    case BACKUP_ERROR_CODES.INVALID_JSON:
      return t('backup.errorInvalidJson');
    case BACKUP_ERROR_CODES.UNSUPPORTED_VERSION:
      return t('backup.errorUnsupportedVersion');
    case BACKUP_ERROR_CODES.INVALID_FORMAT:
    case BACKUP_ERROR_CODES.INVALID_DATA:
      return t('backup.errorInvalidData');
    case 'CSV_ACCOUNT_NOT_FOUND':
      return t('backup.errorAccountMissing');
    default:
      return t('backup.restoreFailed');
  }
}

function formatBackupTimestamp(isoTimestamp) {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) {
    return String(isoTimestamp ?? '');
  }
  return new Intl.DateTimeFormat(getLocale(), {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

function renderConfirmSummary(backup) {
  const elements = getRefs();
  const summary = elements['restore-summary'];
  const rows = [
    [t('backup.summaryExported'), formatBackupTimestamp(backup.exportedAt)],
    [t('backup.summaryAppVersion'), backup.appVersion],
    [t('backup.summaryAccounts'), backup.data.accounts.length],
    [t('backup.summaryTrades'), backup.data.trades.length],
    [t('backup.summaryLedgerEntries'), backup.data.ledgerEntries.length],
    [t('backup.summaryInstruments'), backup.data.instruments.length],
    [t('backup.summaryDailyStats'), backup.data.dailyStats.length],
    [
      t('backup.summaryLanguage'),
      backup.preferences.language === 'fa'
        ? t('backup.languagePersian')
        : t('backup.languageEnglish'),
    ],
  ];

  const nodes = rows.map(([label, value]) => {
    const wrapper = document.createElement('div');
    const term = document.createElement('dt');
    term.textContent = label;
    const detail = document.createElement('dd');
    detail.textContent = String(value);
    wrapper.append(term, detail);
    return wrapper;
  });
  summary.replaceChildren(...nodes);
}

function setRestoreFileDisplay(fileName) {
  const elements = getRefs();
  elements['restore-file-button-label'].textContent = t('backup.chooseFile');
  const nameElement = elements['restore-file-name'];
  if (fileName) {
    nameElement.dataset.fileName = fileName;
    nameElement.textContent = fileName;
  } else {
    delete nameElement.dataset.fileName;
    nameElement.textContent = t('backup.noFileChosen');
  }
}

/**
 * Re-renders localized dynamic labels for the active account context.
 */
export function renderBackupView(model) {
  lastModel = model ?? null;
  const elements = getRefs();
  const accountName = model?.account?.name ?? '—';
  elements['export-scope-active-label'].textContent = t(
    'backup.scopeActiveAccount',
    { account: accountName },
  );
  setRestoreFileDisplay(elements['restore-file-name'].dataset.fileName ?? null);
}

export function bindBackupControls({
  onDownloadBackup,
  onRestore,
  onExportCsv,
} = {}) {
  const elements = getRefs();
  const dialog = elements['restore-confirm-dialog'];
  const form = elements['restore-confirm-form'];
  let pendingBackup = null;
  let busy = false;

  const setBusy = (value) => {
    busy = value;
    elements['backup-download-button'].disabled = value;
    elements['export-trades-button'].disabled = value;
    elements['export-ledger-button'].disabled = value;
    elements['export-summary-button'].disabled = value;
    elements['restore-file-input'].disabled = value;
    elements['restore-file-button-label'].setAttribute(
      'aria-disabled',
      value ? 'true' : 'false',
    );
    elements['export-scope-active'].disabled = value;
    elements['export-scope-all'].disabled = value;
    elements['restore-confirm-button'].disabled = value;
    elements['restore-confirm-cancel'].disabled = value;
    elements['restore-confirm-close'].disabled = value;
    form.setAttribute('aria-busy', value ? 'true' : 'false');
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

  const discardPending = () => {
    pendingBackup = null;
    elements['restore-file-input'].value = '';
    setRestoreFileDisplay(null);
    clearStatus(elements['restore-confirm-status']);
  };

  const cancelPending = () => {
    discardPending();
    closeDialog();
  };

  const selectedScope = () =>
    elements['export-scope-all'].checked ? 'all' : 'active';

  elements['backup-download-button'].addEventListener('click', async () => {
    if (busy) {
      return;
    }
    const status = elements['backup-action-status'];
    clearStatus(status);
    if (typeof onDownloadBackup !== 'function') {
      setStatus(status, t('backup.backupFailed'), { error: true });
      return;
    }
    setBusy(true);
    setStatus(status, t('backup.preparingBackup'));
    try {
      const file = await onDownloadBackup();
      downloadTextFile(file);
      setStatus(
        status,
        t('backup.backupDownloaded', { file: file.filename }),
      );
    } catch {
      setStatus(status, t('backup.backupFailed'), { error: true });
    } finally {
      setBusy(false);
    }
  });

  const exportHandlers = {
    'export-trades-button': 'trades',
    'export-ledger-button': 'ledger',
    'export-summary-button': 'summary',
  };
  for (const [buttonId, kind] of Object.entries(exportHandlers)) {
    elements[buttonId].addEventListener('click', async () => {
      if (busy) {
        return;
      }
      const status = elements['export-status'];
      clearStatus(status);
      if (typeof onExportCsv !== 'function') {
        setStatus(status, t('backup.csvFailed'), { error: true });
        return;
      }
      const scope = selectedScope();
      const accountId =
        scope === 'active' ? lastModel?.account?.id ?? null : null;
      if (scope === 'active' && !accountId) {
        setStatus(status, t('backup.errorAccountMissing'), { error: true });
        return;
      }
      setBusy(true);
      setStatus(status, t('backup.preparingCsv'));
      try {
        const file = await onExportCsv({ kind, scope, accountId });
        downloadTextFile(file);
        setStatus(status, t('backup.csvDownloaded', { file: file.filename }));
      } catch (error) {
        setStatus(status, describeBackupError(error), { error: true });
      } finally {
        setBusy(false);
      }
    });
  }

  elements['restore-file-input'].addEventListener('change', async () => {
    const input = elements['restore-file-input'];
    const status = elements['restore-action-status'];
    clearStatus(status);
    clearStatus(elements['restore-confirm-status']);
    pendingBackup = null;

    const file = input.files?.[0];
    if (!file) {
      setRestoreFileDisplay(null);
      return;
    }
    setRestoreFileDisplay(file.name);
    if (typeof file.size === 'number' && file.size > MAX_BACKUP_TEXT_BYTES) {
      setStatus(status, t('backup.errorFileTooLarge'), { error: true });
      input.value = '';
      setRestoreFileDisplay(null);
      return;
    }

    try {
      const text = await file.text();
      const backup = parseBackupText(text);
      pendingBackup = backup;
      renderConfirmSummary(backup);
      openDialog();
    } catch (error) {
      setStatus(status, describeBackupError(error), { error: true });
      input.value = '';
      setRestoreFileDisplay(null);
    }
  });

  elements['restore-confirm-close'].addEventListener('click', cancelPending);
  elements['restore-confirm-cancel'].addEventListener('click', cancelPending);
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    if (!busy) {
      cancelPending();
    }
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (busy || !pendingBackup) {
      return;
    }
    const confirmStatus = elements['restore-confirm-status'];
    const restoreStatus = elements['restore-action-status'];
    clearStatus(confirmStatus);
    clearStatus(restoreStatus);
    if (typeof onRestore !== 'function') {
      setStatus(confirmStatus, t('backup.restoreFailed'), { error: true });
      return;
    }

    setBusy(true);
    setStatus(confirmStatus, t('backup.restoring'));
    try {
      const result = await onRestore(pendingBackup);
      const restoredAccounts = result?.counts?.accounts ?? 0;
      const restoredTrades = result?.counts?.trades ?? 0;
      discardPending();
      closeDialog();
      setStatus(
        restoreStatus,
        t('backup.restored', {
          accounts: restoredAccounts,
          trades: restoredTrades,
        }),
      );
    } catch (error) {
      setStatus(confirmStatus, describeBackupError(error), { error: true });
    } finally {
      setBusy(false);
    }
  });

  return {
    refreshLanguage() {
      for (const statusId of [
        'backup-action-status',
        'restore-action-status',
        'export-status',
        'restore-confirm-status',
      ]) {
        clearStatus(elements[statusId]);
      }
      if (pendingBackup) {
        renderConfirmSummary(pendingBackup);
      }
      renderBackupView(lastModel);
    },
  };
}
