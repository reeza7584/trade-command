import { t, translateRuntimeMessage } from '../i18n/index.js';
import {
  formatDisplayDate,
  formatLtr,
  formatMoneyCents,
  formatNumber,
  formatRiskPercent,
  formatSignedMoneyCents,
} from './formatters.js';
import { createTradeList } from './trade-list.js';
import { updateDailyLossBanner } from './daily-loss-view.js';

let refs = null;

function getRefs() {
  if (refs) {
    return refs;
  }

  const ids = [
    'app-error',
    'app-error-message',
    'dashboard-loading',
    'dashboard',
    'journal-view',
    'connection-chip',
    'connection-label',
    'current-date',
    'account-name',
    'account-type',
    'closed-balance',
    'currency-note',
    'initial-balance',
    'base-risk',
    'risk-limit',
    'drawdown-limit',
    'risk-badge',
    'risk-amount',
    'risk-formula',
    'today-pnl',
    'today-pnl-caption',
    'total-trades',
    'total-trades-caption',
    'win-loss',
    'win-loss-caption',
    'streak',
    'streak-caption',
    'recent-trades-count',
    'recent-trades-body',
    'empty-trades-template',
    'daily-loss-banner',
    'daily-loss-icon',
    'daily-loss-kicker',
    'daily-loss-count',
    'daily-loss-title',
    'daily-loss-message',
    'daily-loss-note',
  ];

  refs = {};
  for (const id of ids) {
    const element = document.getElementById(id);
    if (!element) {
      throw new Error(`Dashboard markup is missing the "${id}" element.`);
    }
    refs[id] = element;
  }

  return refs;
}

function setTone(element, cents, { positive = 'is-positive', negative = 'is-negative' } = {}) {
  element.classList.toggle(positive, cents > 0);
  element.classList.toggle(negative, cents < 0);
}

function setText(element, value) {
  element.textContent = value;
}

function accountTypeLabel(account) {
  const map = {
    prop: 'accountType.prop',
    personal: 'accountType.personal',
    other: 'accountType.other',
  };
  const primary = account.accountType ?? account.type;
  const primaryKey = typeof primary === 'string' ? map[primary.toLowerCase()] : null;
  const primaryLabel = primaryKey ? t(primaryKey) : (primary ?? '—');
  if (
    account.accountType &&
    account.type &&
    account.type !== account.accountType
  ) {
    const secondaryKey = map[String(account.type).toLowerCase()];
    const secondaryLabel = secondaryKey ? t(secondaryKey) : account.type;
    return `${primaryLabel} · ${secondaryLabel}`;
  }
  return primaryLabel;
}

function renderRecentTrades(trades, currency, recentCount = 5) {
  const elements = getRefs();
  const countLabel = t('common.entries', {
    count: formatNumber(trades.length),
    _count: trades.length,
  });
  setText(elements['recent-trades-count'], countLabel);

  if (trades.length === 0) {
    const fragment = elements['empty-trades-template'].content.cloneNode(true);
    elements['recent-trades-body'].replaceChildren(fragment);
    return;
  }

  const recentTrades = trades.slice(-recentCount).reverse();
  const list = createTradeList(recentTrades, currency);
  elements['recent-trades-body'].replaceChildren(list);
}

export function setCurrentDate(now = new Date()) {
  const elements = getRefs();
  setText(elements['current-date'], formatDisplayDate(now));
  elements['current-date'].dateTime = now.toISOString();
}

export function setConnectionStatus({ state, statusKey, label }) {
  const elements = getRefs();
  elements['connection-chip'].dataset.state = state;
  setText(
    elements['connection-label'],
    statusKey ? t(statusKey) : translateRuntimeMessage(label ?? ''),
  );
}

function hideNonLoadingViews(elements) {
  elements['dashboard'].hidden = true;
  elements['journal-view'].hidden = true;
  for (const id of ['calculator-view', 'instruments-view', 'welcome-view']) {
    const view = document.getElementById(id);
    if (view) {
      view.hidden = true;
    }
  }
  document.querySelector('.app-shell')?.classList.remove('is-empty');
}

export function showDashboardLoading() {
  const elements = getRefs();
  elements['app-error'].hidden = true;
  hideNonLoadingViews(elements);
  elements['dashboard-loading'].hidden = false;
}

export function showFatalError(error) {
  const elements = getRefs();
  elements['dashboard-loading'].hidden = true;
  hideNonLoadingViews(elements);
  elements['app-error'].hidden = false;
  setText(
    elements['app-error-message'],
    error instanceof Error && error.message
      ? translateRuntimeMessage(error.message)
      : t('app.unexpectedError'),
  );
}

export function renderDashboard(model) {
  const elements = getRefs();
  const { account, risk, drawdown, trades, summary, todayStat, now } = model;
  if (!account) {
    elements['dashboard'].hidden = true;
    return;
  }
  const currency = account.currency;

  setText(elements['account-name'], account.name);
  setText(elements['account-type'], accountTypeLabel(account));
  setText(
    elements['closed-balance'],
    formatMoneyCents(account.closedBalanceCents, currency),
  );
  setText(
    elements['currency-note'],
    t('dashboard.currencyNote', { currency: formatLtr(currency) }),
  );
  setText(
    elements['initial-balance'],
    formatMoneyCents(account.initialBalanceCents, currency),
  );
  setText(elements['base-risk'], formatRiskPercent(account.riskBps));
  setText(
    elements['risk-limit'],
    risk.riskLimitCents > 0
      ? formatMoneyCents(risk.riskLimitCents, currency)
      : t('dashboard.noCap'),
  );

  if (drawdown && drawdown.drawdownLimitCents > 0) {
    setText(
      elements['drawdown-limit'],
      `${formatMoneyCents(drawdown.drawdownCents, currency)} / ${formatMoneyCents(drawdown.drawdownLimitCents, currency)}`,
    );
    elements['drawdown-limit'].classList.toggle(
      'is-negative',
      drawdown.limitReached,
    );
    elements['drawdown-limit'].title = drawdown.limitBreached
      ? t('dashboard.drawdownExceeded')
      : t('dashboard.remaining', {
          amount: formatMoneyCents(drawdown.remainingCents ?? 0, currency),
        });
  } else {
    setText(elements['drawdown-limit'], t('dashboard.noLimit'));
    elements['drawdown-limit'].classList.remove('is-negative');
    elements['drawdown-limit'].removeAttribute('title');
  }

  setText(
    elements['risk-badge'],
    t('dashboard.riskBadge', { percent: formatRiskPercent(risk.riskBps) }),
  );
  setText(elements['risk-amount'], formatMoneyCents(risk.riskCents, currency));
  const riskCappedNote = risk.limitApplied
    ? t('dashboard.riskCappedNote', {
        amount: formatMoneyCents(risk.riskLimitCents, currency),
      })
    : '';
  setText(
    elements['risk-formula'],
    t('dashboard.riskFormula', {
      balance: formatMoneyCents(risk.balanceCents, currency),
      percent: formatRiskPercent(risk.riskBps),
      amount: formatMoneyCents(risk.riskCents, currency),
      cappedNote: riskCappedNote,
    }),
  );

  const todayPnlCents =
    Number.isSafeInteger(todayStat?.realizedPnlCents) && todayStat.realizedPnlCents !== 0
      ? todayStat.realizedPnlCents
      : 0;
  const todayTradeCount =
    Number.isSafeInteger(todayStat?.tradeCount) && todayStat.tradeCount > 0
      ? todayStat.tradeCount
      : 0;

  setText(
    elements['today-pnl'],
    formatSignedMoneyCents(todayPnlCents, currency),
  );
  setTone(elements['today-pnl'], todayPnlCents);
  setText(
    elements['today-pnl-caption'],
    todayTradeCount === 0
      ? t('dashboard.todayNoTrades')
      : t('dashboard.todayClosed', {
          count: formatNumber(todayTradeCount),
          _count: todayTradeCount,
        }),
  );

  setText(elements['total-trades'], formatNumber(summary.totalTrades));
  const breakdown = `${t('common.win', {
    count: formatNumber(summary.wins),
    _count: summary.wins,
  })} · ${t('common.loss', {
    count: formatNumber(summary.losses),
    _count: summary.losses,
  })}`;
  setText(
    elements['total-trades-caption'],
    summary.totalTrades === 0
      ? t('dashboard.journalEmpty')
      : summary.breakeven > 0
        ? `${breakdown} · ${formatNumber(summary.breakeven)} ${t('common.beShort')}`
        : breakdown,
  );

  setText(
    elements['win-loss'],
    `${formatNumber(summary.wins)} / ${formatNumber(summary.losses)}`,
  );
  setText(elements['win-loss-caption'], t('dashboard.winsLossesCaption'));

  const streak = summary.currentStreak;
  if (streak.result === null) {
    setText(elements['streak'], '—');
    setText(elements['streak-caption'], t('dashboard.noClosedTradesYet'));
    elements['streak'].classList.remove('is-positive', 'is-negative');
  } else if (streak.result === 'win') {
    setText(
      elements['streak'],
      t('common.win', {
        count: formatNumber(streak.count),
        _count: streak.count,
      }),
    );
    setText(elements['streak-caption'], t('dashboard.consecutiveWins'));
    elements['streak'].classList.add('is-positive');
    elements['streak'].classList.remove('is-negative');
  } else if (streak.result === 'loss') {
    setText(
      elements['streak'],
      t('common.loss', {
        count: formatNumber(streak.count),
        _count: streak.count,
      }),
    );
    setText(elements['streak-caption'], t('dashboard.consecutiveLosses'));
    elements['streak'].classList.add('is-negative');
    elements['streak'].classList.remove('is-positive');
  } else {
    setText(
      elements['streak'],
      t('dashboard.streakBreakeven', { count: formatNumber(streak.count) }),
    );
    setText(elements['streak-caption'], t('dashboard.consecutiveBreakeven'));
    elements['streak'].classList.remove('is-positive', 'is-negative');
  }

  updateDailyLossBanner(
    {
      root: elements['daily-loss-banner'],
      icon: elements['daily-loss-icon'],
      kicker: elements['daily-loss-kicker'],
      count: elements['daily-loss-count'],
      title: elements['daily-loss-title'],
      message: elements['daily-loss-message'],
      note: elements['daily-loss-note'],
    },
    model.dailyLoss,
  );

  renderRecentTrades(trades, currency);
  setCurrentDate(now);

  elements['app-error'].hidden = true;
  elements['dashboard-loading'].hidden = true;
  elements['dashboard'].hidden = false;
}
