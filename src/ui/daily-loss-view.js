import { DAILY_LOSS_LIMIT } from '../domain/daily-loss.js';
import { t } from '../i18n/index.js';
import { formatNumber } from './formatters.js';

function setNote(note, text) {
  if (!note) {
    return;
  }
  if (text) {
    note.textContent = text;
    note.hidden = false;
  } else {
    note.textContent = '';
    note.hidden = true;
  }
}

/**
 * Renders the shared daily-loss guard banner used on the dashboard, trade form,
 * and calculator. The visual state is always derived from persisted trades.
 */
export function updateDailyLossBanner(refs, state, options = {}) {
  const { root, icon, kicker, count, title, message, note } = refs ?? {};
  if (!root) {
    return;
  }

  const lossCount =
    Number.isSafeInteger(state?.lossCount) && state.lossCount > 0
      ? state.lossCount
      : 0;
  const limit =
    Number.isSafeInteger(state?.limit) && state.limit > 0
      ? state.limit
      : DAILY_LOSS_LIMIT;
  const locked = Boolean(state?.locked) || lossCount >= limit;
  const formattedLosses = formatNumber(lossCount);
  const formattedLimit = formatNumber(limit);

  if (kicker) {
    kicker.textContent = t('dailyLoss.kicker');
  }
  if (count) {
    count.textContent = `${formattedLosses} / ${formattedLimit}`;
    count.setAttribute(
      'aria-label',
      t('dailyLoss.countAria', {
        losses: formattedLosses,
        limit: formattedLimit,
      }),
    );
  }

  if (locked) {
    root.dataset.state = 'locked';
    if (icon) {
      icon.textContent = '!';
    }
    if (title) {
      title.textContent = t('dailyLoss.lockTitle');
    }
    if (message) {
      message.textContent = t('dailyLoss.lockBody');
    }

    let noteText = t('dailyLoss.otherActionsNote');
    if (options.historical) {
      noteText = t('dailyLoss.historicalNote');
    } else if (options.editing) {
      noteText = t('dailyLoss.editingNote');
    }
    setNote(note, noteText);
    return;
  }

  root.dataset.state = lossCount > 0 ? 'warning' : 'clear';
  if (icon) {
    icon.textContent = lossCount > 0 ? '⚠' : '✓';
  }
  if (title) {
    title.textContent = t('dailyLoss.counterAllowed', {
      losses: formattedLosses,
      limit: formattedLimit,
    });
  }
  if (message) {
    message.textContent =
      lossCount > 0
        ? t('dailyLoss.oneLossHint')
        : t('dailyLoss.clearHint');
  }
  setNote(note, '');
}
