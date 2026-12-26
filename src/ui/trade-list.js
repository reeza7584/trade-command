import { t } from '../i18n/index.js';
import {
  formatDecimalValue,
  formatLtr,
  formatMoneyCents,
  formatSignedMoneyCents,
  formatTradeDate,
  formatTradeTimestamp,
} from './formatters.js';

function createElement(tagName, className) {
  const element = document.createElement(tagName);
  if (className) {
    element.className = className;
  }
  return element;
}

function getResultKey(trade) {
  if (trade.result === 'win' || trade.result === 'loss' || trade.result === 'breakeven') {
    return trade.result;
  }
  return 'breakeven';
}

function createTradeRow(trade, currency, { showActions = false } = {}) {
  const row = createElement(
    'li',
    showActions ? 'trade-row trade-row--actions' : 'trade-row',
  );
  const resultKey = getResultKey(trade);

  const result = createElement(
    'span',
    `trade-result trade-result--${resultKey}`,
  );
  result.textContent = t(`common.${resultKey}`);

  const details = createElement('div', 'trade-details');
  const title = createElement('p', 'trade-title');

  if (typeof trade.symbol === 'string' && trade.symbol.trim().length > 0) {
    const symbol = createElement('span', 'trade-symbol');
    symbol.textContent = formatLtr(trade.symbol.trim());
    title.append(symbol);
  } else {
    const fallback = createElement('span', 'trade-symbol');
    fallback.textContent =
      typeof trade.notes === 'string' && trade.notes.trim().length > 0
        ? trade.notes.trim()
        : t('trade.closedTrade');
    title.append(fallback);
  }

  if (trade.direction === 'buy' || trade.direction === 'sell') {
    const direction = createElement(
      'span',
      `trade-direction trade-direction--${trade.direction}`,
    );
    direction.textContent = t(`common.${trade.direction}`);
    title.append(direction);
  }

  const meta = createElement('p', 'trade-meta');
  const metaParts = [];
  if (typeof trade.tradeDate === 'string') {
    metaParts.push(formatTradeDate(trade.tradeDate));
  } else if (typeof trade.closedAt === 'string') {
    metaParts.push(formatTradeTimestamp(trade.closedAt));
  }
  if (typeof trade.entryPrice === 'string') {
    metaParts.push(t('trade.entry', { price: formatDecimalValue(trade.entryPrice) }));
  }
  if (Number.isSafeInteger(trade.riskAmountCents)) {
    metaParts.push(
      t('trade.risk', {
        amount: formatMoneyCents(trade.riskAmountCents, currency),
      }),
    );
  }
  meta.textContent =
    metaParts.length > 0 ? metaParts.join(' · ') : t('trade.dateNotRecorded');

  details.append(title, meta);

  const pnl = createElement('span', 'trade-pnl');
  pnl.textContent = formatSignedMoneyCents(trade.netPnlCents, currency);
  if (trade.netPnlCents > 0) {
    pnl.classList.add('is-positive');
  } else if (trade.netPnlCents < 0) {
    pnl.classList.add('is-negative');
  }

  row.append(result, details, pnl);

  if (showActions) {
    const actions = createElement('div', 'trade-actions');
    const editButton = createElement('button', 'text-button');
    editButton.type = 'button';
    editButton.dataset.action = 'edit';
    editButton.dataset.tradeId = trade.id;
    editButton.textContent = t('trade.edit');
    editButton.setAttribute(
      'aria-label',
      t('trade.editAria', {
        symbol: formatLtr(trade.symbol ?? t('trade.closedSymbol')),
      }),
    );

    const deleteButton = createElement(
      'button',
      'text-button text-button--danger',
    );
    deleteButton.type = 'button';
    deleteButton.dataset.action = 'delete';
    deleteButton.dataset.tradeId = trade.id;
    deleteButton.textContent = t('trade.delete');
    deleteButton.setAttribute(
      'aria-label',
      t('trade.deleteAria', {
        symbol: formatLtr(trade.symbol ?? t('trade.closedSymbol')),
      }),
    );

    actions.append(editButton, deleteButton);
    row.append(actions);
  }

  return row;
}

export function createTradeList(trades, currency, options = {}) {
  const list = createElement('ul', 'trade-list');
  for (const trade of trades) {
    list.append(createTradeRow(trade, currency, options));
  }
  return list;
}
