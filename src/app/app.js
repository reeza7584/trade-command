import {
  calculateAccountDrawdown,
  calculateAccountRisk,
} from '../calculations/risk-engine.js';
import { backupFilename } from '../backup/backup-format.js';
import { buildCsvExport } from '../backup/csv.js';
import {
  createAccount,
  ensureActiveAccount,
  getAccount,
  listAccounts,
  setActiveAccount,
  updateAccount,
} from '../db/accounts.js';
import {
  createBackupFromDatabase,
  readAllData,
  restoreBackupToDatabase,
} from '../db/backup.js';
import { getDailyStat } from '../db/daily-stats.js';
import { openDatabase } from '../db/idb.js';
import {
  copyInstrumentToProvider,
  createInstrument,
  deleteInstrument,
  listInstruments,
  updateInstrument,
} from '../db/instruments.js';
import {
  listLedgerEntriesForAccount,
  recordBalanceEvent,
} from '../db/ledger.js';
import {
  deleteTrade,
  editTrade,
  listTradesForAccount,
  registerTrade,
} from '../db/trades.js';
import { getDailyLossState } from '../domain/daily-loss.js';
import { toLocalDateKey } from '../domain/dates.js';
import {
  applyDocumentLanguage,
  applyStaticTranslations,
  getLanguage,
  setLanguage,
  t,
} from '../i18n/index.js';
import { summarizeJournal } from '../journal/trade-stats.js';
import {
  bindAccountControls,
  renderAccountControls,
} from '../ui/account-view.js';
import {
  bindBackupControls,
  renderBackupView,
} from '../ui/backup-view.js';
import {
  bindCalculator,
  renderCalculator,
} from '../ui/calculator-view.js';
import {
  renderDashboard,
  setConnectionStatus,
  setCurrentDate,
  showDashboardLoading,
  showFatalError,
} from '../ui/dashboard-view.js';
import {
  bindInstrumentActions,
  renderInstruments,
} from '../ui/instrument-view.js';
import {
  bindJournalActions,
  bindTradeForm,
  renderJournal,
} from '../ui/journal-view.js';
import { bindLedgerForm, renderLedger } from '../ui/ledger-view.js';
import { bindInstallHelp } from '../ui/install-help-view.js';
import {
  bindWelcomeAction,
  hideWelcomeView,
  showWelcomeView,
} from '../ui/welcome-view.js';
import { initInstallExperience } from './install.js';
import { initPwa } from './pwa.js';
import { initViewportCss } from './viewport.js';

const VIEW_META = Object.freeze({
  overview: {
    eyebrowKey: 'route.overview.eyebrow',
    titleKey: 'route.overview.title',
    documentTitleKey: 'route.overview.documentTitle',
  },
  journal: {
    eyebrowKey: 'route.journal.eyebrow',
    titleKey: 'route.journal.title',
    documentTitleKey: 'route.journal.documentTitle',
  },
  calculator: {
    eyebrowKey: 'route.calculator.eyebrow',
    titleKey: 'route.calculator.title',
    documentTitleKey: 'route.calculator.documentTitle',
  },
  instruments: {
    eyebrowKey: 'route.instruments.eyebrow',
    titleKey: 'route.instruments.title',
    documentTitleKey: 'route.instruments.documentTitle',
  },
});

const ROUTES = Object.freeze([
  'overview',
  'journal',
  'calculator',
  'instruments',
]);

function getRoute() {
  const hash = window.location.hash.replace(/^#/, '');
  return ROUTES.includes(hash) ? hash : 'overview';
}

function applyRoute(route, { reveal = true, empty = false } = {}) {
  const meta = empty
    ? {
        eyebrowKey: 'route.welcome.eyebrow',
        titleKey: 'route.welcome.title',
        documentTitleKey: 'route.welcome.documentTitle',
      }
    : (VIEW_META[route] ?? VIEW_META.overview);

  const eyebrow = document.getElementById('page-eyebrow');
  const title = document.getElementById('page-title');
  if (eyebrow) {
    eyebrow.textContent = t(meta.eyebrowKey);
  }
  if (title) {
    title.textContent = t(meta.titleKey);
  }
  document.title = t(meta.documentTitleKey);

  const activeRoute = empty ? null : route;
  for (const link of document.querySelectorAll('[data-view-link]')) {
    const active = link.dataset.viewLink === activeRoute;
    link.classList.toggle('is-active', active);
    if (active) {
      link.setAttribute('aria-current', 'page');
    } else {
      link.removeAttribute('aria-current');
    }
  }

  if (!reveal) {
    return;
  }

  if (empty) {
    showWelcomeView();
    return;
  }

  hideWelcomeView();
  const dashboard = document.getElementById('dashboard');
  const journal = document.getElementById('journal-view');
  const calculator = document.getElementById('calculator-view');
  const instruments = document.getElementById('instruments-view');
  if (dashboard) {
    dashboard.hidden = route !== 'overview';
  }
  if (journal) {
    journal.hidden = route !== 'journal';
  }
  if (calculator) {
    calculator.hidden = route !== 'calculator';
  }
  if (instruments) {
    instruments.hidden = route !== 'instruments';
  }
}

/**
 * Loads everything the dashboard, journal, and ledger need for the active (or
 * requested) account from local storage. Every record is scoped to one
 * account so switching accounts never mixes data.
 */
export async function loadDashboardData(
  db,
  now = new Date(),
  { accountId } = {},
) {
  let account;
  if (accountId) {
    account = await getAccount(db, accountId);
    if (account === undefined) {
      throw new Error('The selected account could not be found in local storage.');
    }
  } else {
    account = await ensureActiveAccount(db, { now: () => now });
  }

  const todayKey = toLocalDateKey(now);
  if (!account) {
    // Fresh installs have zero accounts. Return a safe empty model so the UI
    // can show the first-run welcome screen without seeding or faking data.
    const [accounts, instruments] = await Promise.all([
      listAccounts(db),
      listInstruments(db),
    ]);
    return {
      account: null,
      accounts,
      risk: null,
      drawdown: null,
      trades: [],
      ledgerEntries: [],
      instruments,
      summary: summarizeJournal([]),
      todayStat: undefined,
      todayKey,
      dailyLoss: getDailyLossState([], todayKey),
      now,
    };
  }

  const [accounts, trades, todayStat, ledgerEntries, instruments] =
    await Promise.all([
      listAccounts(db),
      listTradesForAccount(db, account.id),
      getDailyStat(db, account.id, todayKey),
      listLedgerEntriesForAccount(db, account.id),
      listInstruments(db),
    ]);

  const risk = calculateAccountRisk(account);
  const drawdown = calculateAccountDrawdown(account);
  const summary = summarizeJournal(trades);
  const dailyLoss = getDailyLossState(trades, todayKey);

  return {
    account,
    accounts,
    risk,
    drawdown,
    trades,
    ledgerEntries,
    instruments,
    summary,
    todayStat,
    todayKey,
    dailyLoss,
    now,
  };
}

function millisecondsUntilNextLocalDay(now = new Date()) {
  const next = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    0,
    0,
    0,
    100,
  );
  return Math.max(1000, next.getTime() - now.getTime());
}

export async function startApp() {
  const initialLanguage = getLanguage();
  applyDocumentLanguage(initialLanguage);
  applyStaticTranslations(document, initialLanguage);
  const languageSelect = document.getElementById('language-select');
  if (languageSelect) {
    languageSelect.value = initialLanguage;
  }

  showDashboardLoading();
  setCurrentDate(new Date());
  const pwa = initPwa({ onStatus: setConnectionStatus });
  const viewportCss = initViewportCss();
  let installHelp = null;
  const installExperience = initInstallExperience({
    onChange: () => installHelp?.refreshLanguage?.(),
  });
  installHelp = bindInstallHelp({ install: installExperience });
  installExperience.refresh();

  let db;
  let model = null;
  let modelReady = false;
  let handleLanguageChange = null;
  applyRoute(getRoute(), { reveal: false });

  const handleRouteChange = () => {
    applyRoute(getRoute(), { reveal: modelReady, empty: !model?.account });
    window.scrollTo?.({ top: 0, left: 0, behavior: 'auto' });
  };
  window.addEventListener('hashchange', handleRouteChange);

  try {
    db = await openDatabase({
      onVersionChange: () => {
        showFatalError(
          new Error(
            'Local data was updated in another tab. Reload TRADE COMMAND to continue.',
          ),
        );
      },
    });

    model = await loadDashboardData(db, new Date());

    const renderAll = (nextModel) => {
      model = nextModel;
      renderAccountControls(model);
      if (!model.account) {
        // A completely empty database shows only the first-run welcome screen.
        showWelcomeView();
        return;
      }
      hideWelcomeView();
      renderDashboard(model);
      renderJournal(model);
      renderLedger(model);
      renderCalculator(model);
      renderInstruments(model);
      renderBackupView(model);
    };

    const refresh = async () => {
      const nextModel = await loadDashboardData(db, new Date());
      renderAll(nextModel);
      applyRoute(getRoute(), { reveal: true, empty: !nextModel.account });
      return nextModel;
    };

    const requireAccountId = () => {
      if (!model.account?.id) {
        throw new Error('An account is required.');
      }
      return model.account.id;
    };

    // Unlock the daily guard automatically when the local calendar day changes,
    // even if the app stays open across midnight or resumes from sleep.
    let rolloverTimer = null;
    const checkDayRollover = () => {
      if (toLocalDateKey(new Date()) === model.todayKey) {
        return;
      }
      void refresh().catch((error) => {
        console.error('[TRADE COMMAND] Daily refresh failed:', error);
      });
    };
    const scheduleRollover = () => {
      rolloverTimer = window.setTimeout(() => {
        checkDayRollover();
        scheduleRollover();
      }, millisecondsUntilNextLocalDay());
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        checkDayRollover();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', checkDayRollover);
    scheduleRollover();

    bindCalculator();
    const instrumentActions = bindInstrumentActions({
      onCreate: async (input) => {
        await createInstrument(db, input, { now: () => new Date() });
        await refresh();
      },
      onUpdate: async (instrumentId, input) => {
        await updateInstrument(db, instrumentId, input, {
          now: () => new Date(),
        });
        await refresh();
      },
      onDelete: async (instrumentId) => {
        await deleteInstrument(db, instrumentId, { now: () => new Date() });
        await refresh();
      },
      onCopy: async (instrumentId, provider) => {
        await copyInstrumentToProvider(db, instrumentId, provider, {
          now: () => new Date(),
        });
        await refresh();
      },
    });

    renderAll(model);

    const tradeForm = bindTradeForm({
      onSubmit: async (input) => {
        await registerTrade(db, input, {
          now: () => new Date(),
          accountId: requireAccountId(),
        });
        await refresh();
      },
      onUpdate: async (tradeId, input) => {
        await editTrade(db, tradeId, input, {
          now: () => new Date(),
          accountId: requireAccountId(),
        });
        await refresh();
      },
    });

    bindJournalActions({
      onEdit: (trade) => {
        tradeForm.startEdit(trade);
      },
      onDelete: async (tradeId) => {
        await deleteTrade(db, tradeId, {
          now: () => new Date(),
          accountId: requireAccountId(),
        });
        await refresh();
      },
    });

    const ledgerForm = bindLedgerForm({
      onSubmit: async (input) => {
        await recordBalanceEvent(db, requireAccountId(), input, {
          now: () => new Date(),
        });
        await refresh();
      },
    });

    const accountControls = bindAccountControls({
      onSwitch: async (accountId) => {
        await setActiveAccount(db, accountId, { now: () => new Date() });
        tradeForm.reset();
        ledgerForm.reset();
        await refresh();
      },
      onCreate: async (input) => {
        await createAccount(db, input, { now: () => new Date() });
        tradeForm.reset();
        ledgerForm.reset();
        await refresh();
      },
      onUpdate: async (accountId, input) => {
        await updateAccount(db, accountId, input, { now: () => new Date() });
        await refresh();
      },
    });

    bindWelcomeAction(() => {
      accountControls.openCreate();
    });

    const backupControls = bindBackupControls({
      onDownloadBackup: async () => {
        const backup = await createBackupFromDatabase(db, {
          now: () => new Date(),
          language: getLanguage(),
        });
        return {
          content: backup.text,
          filename: backupFilename(new Date(backup.document.exportedAt)),
          mimeType: 'application/json;charset=utf-8',
        };
      },
      onExportCsv: async ({ kind, accountId }) => {
        const snapshot = await readAllData(db);
        const csv = buildCsvExport(kind, snapshot, {
          accountId,
          now: new Date(),
        });
        return {
          content: csv.content,
          filename: csv.filename,
          mimeType: csv.mimeType,
        };
      },
      onRestore: async (backup) => {
        const result = await restoreBackupToDatabase(db, backup, {
          now: () => new Date(),
        });
        if (backup.preferences.language !== getLanguage()) {
          if (languageSelect) {
            languageSelect.value = backup.preferences.language;
          }
          handleLanguageChange?.();
        }
        tradeForm.reset();
        ledgerForm.reset();
        await refresh();
        return result;
      },
    });

    handleLanguageChange = () => {
      const normalized = setLanguage(languageSelect?.value ?? getLanguage());
      if (languageSelect) {
        languageSelect.value = normalized;
      }
      applyDocumentLanguage(normalized);
      applyStaticTranslations(document, normalized);
      for (const id of [
        'instrument-action-status',
        'journal-action-status',
        'ledger-form-status',
        'account-form-status',
      ]) {
        const status = document.getElementById(id);
        if (status) {
          status.hidden = true;
          status.textContent = '';
          status.classList.remove('is-error', 'is-success');
        }
      }
      renderAll(model);
      accountControls.refreshLanguage?.();
      tradeForm.refreshLanguage?.();
      ledgerForm.refreshLanguage?.();
      instrumentActions.refreshLanguage?.();
      backupControls.refreshLanguage?.();
      installHelp?.refreshLanguage?.();
      setCurrentDate(new Date());
      pwa?.refresh?.();
      applyRoute(getRoute(), { reveal: modelReady, empty: !model?.account });
    };
    languageSelect?.addEventListener('change', handleLanguageChange);

    modelReady = true;
    applyRoute(getRoute(), { reveal: true, empty: !model?.account });

    window.addEventListener(
      'pagehide',
      () => {
        window.removeEventListener('hashchange', handleRouteChange);
        languageSelect?.removeEventListener('change', handleLanguageChange);
        document.removeEventListener(
          'visibilitychange',
          handleVisibilityChange,
        );
        window.removeEventListener('focus', checkDayRollover);
        if (rolloverTimer !== null) {
          window.clearTimeout(rolloverTimer);
        }
        installExperience?.dispose?.();
        viewportCss?.dispose?.();
        pwa?.dispose?.();
        db.close();
      },
      { once: true },
    );
  } catch (error) {
    console.error('[TRADE COMMAND] Startup failed:', error);
    showFatalError(error);
    try {
      db?.close();
    } catch {
      // Ignore close errors during startup failure.
    }
  }
}
