import { t } from '../i18n/index.js';

const PLATFORM_NOTE_KEYS = Object.freeze({
  android: 'install.platform.android',
  ios: 'install.platform.ios',
  desktop: 'install.platform.desktop',
  other: 'install.platform.other',
});

export function platformNoteKey(platform) {
  return PLATFORM_NOTE_KEYS[platform] ?? PLATFORM_NOTE_KEYS.other;
}

export function bindInstallHelp({ install } = {}) {
  const elements = {};
  for (const id of [
    'install-help-button',
    'install-help-dialog',
    'install-help-close',
    'install-help-done',
    'install-platform-note',
    'install-app-button',
    'install-action-status',
  ]) {
    const element = document.getElementById(id);
    if (!element) {
      throw new Error(`Install help markup is missing the "${id}" element.`);
    }
    elements[id] = element;
  }

  const dialog = elements['install-help-dialog'];
  const installButton = elements['install-app-button'];
  const status = elements['install-action-status'];
  const platformNote = elements['install-platform-note'];
  let busy = false;

  const clearStatus = () => {
    status.hidden = true;
    status.textContent = '';
    status.classList.remove('is-error', 'is-success');
  };

  const setStatus = (message, { error = false } = {}) => {
    status.textContent = message;
    status.hidden = false;
    status.classList.toggle('is-error', error);
    status.classList.toggle('is-success', !error);
  };

  const updateAvailability = () => {
    const installed = install?.isInstalled?.() === true;
    const canInstall = install?.canInstall?.() === true && !installed;
    installButton.hidden = !canInstall;
    installButton.disabled = !canInstall || busy;
    return installed;
  };

  const refreshLanguage = () => {
    const platform = install?.getPlatform?.() ?? 'other';
    platformNote.textContent = t(platformNoteKey(platform));
    if (busy) {
      return;
    }
    if (!status.hidden) {
      clearStatus();
    }
    const installed = updateAvailability();
    if (installed && dialog.open) {
      setStatus(t('install.installed'));
    }
  };

  const openDialog = () => {
    clearStatus();
    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else {
      dialog.setAttribute('open', '');
    }
    // Refresh after opening so an already-installed app shows its status.
    refreshLanguage();
    dialog.scrollTop = 0;
  };

  const closeDialog = () => {
    if (typeof dialog.close === 'function' && dialog.open) {
      dialog.close();
    } else {
      dialog.removeAttribute('open');
    }
  };

  elements['install-help-button'].addEventListener('click', openDialog);
  elements['install-help-close'].addEventListener('click', closeDialog);
  elements['install-help-done'].addEventListener('click', closeDialog);
  dialog.addEventListener('click', (event) => {
    // Clicking the dimmed backdrop (the dialog element itself) closes it.
    if (event.target === dialog) {
      closeDialog();
    }
  });
  dialog.addEventListener('close', clearStatus);

  installButton.addEventListener('click', async () => {
    if (busy) {
      return;
    }
    if (!install?.canInstall?.()) {
      setStatus(t('install.promptUnavailable'), { error: true });
      return;
    }
    busy = true;
    installButton.disabled = true;
    clearStatus();
    try {
      const result = await install.promptInstall();
      if (result?.outcome === 'accepted') {
        setStatus(t('install.installedNow'));
      } else if (result?.outcome === 'dismissed') {
        setStatus(t('install.promptDismissed'));
      } else if (result?.outcome === 'failed') {
        setStatus(t('install.promptFailed'), { error: true });
      } else {
        setStatus(t('install.promptUnavailable'), { error: true });
      }
    } finally {
      busy = false;
      updateAvailability();
    }
  });

  return {
    open: openDialog,
    close: closeDialog,
    refreshLanguage,
  };
}
