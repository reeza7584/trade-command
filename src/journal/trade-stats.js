import { ValidationError } from '../calculations/errors.js';

const VALID_RESULTS = new Set(['win', 'loss', 'breakeven']);

function analyzeTrades(trades) {
  if (!Array.isArray(trades)) {
    throw new ValidationError('trades', 'Trades must be provided as an array.');
  }

  let wins = 0;
  let losses = 0;
  let breakeven = 0;
  let netPnlCents = 0;
  let streakResult = null;
  let streakCount = 0;
  let lossStreak = 0;

  for (const [index, trade] of trades.entries()) {
    if (trade === null || typeof trade !== 'object' || Array.isArray(trade)) {
      throw new ValidationError(`trades[${index}]`, 'Each trade must be an object.');
    }

    const { result, netPnlCents: pnlCents } = trade;

    if (!VALID_RESULTS.has(result)) {
      throw new ValidationError(
        `trades[${index}].result`,
        'Trade result must be "win", "loss", or "breakeven".',
      );
    }

    if (typeof pnlCents !== 'number' || !Number.isSafeInteger(pnlCents)) {
      throw new ValidationError(
        `trades[${index}].netPnlCents`,
        'Trade net P/L must be a safe integer number of cents.',
      );
    }

    const nextNet = netPnlCents + pnlCents;
    if (!Number.isSafeInteger(nextNet)) {
      throw new ValidationError(
        'trades',
        'Total realized P/L exceeds the safe integer range.',
      );
    }
    netPnlCents = nextNet === 0 ? 0 : nextNet;

    if (result === 'win') {
      wins += 1;
    } else if (result === 'loss') {
      losses += 1;
    } else {
      breakeven += 1;
    }

    if (streakResult === result) {
      streakCount += 1;
    } else {
      streakResult = result;
      streakCount = 1;
    }

    if (result === 'loss') {
      lossStreak += 1;
    } else {
      lossStreak = 0;
    }
  }

  return {
    totalTrades: trades.length,
    wins,
    losses,
    breakeven,
    netPnlCents,
    streakResult,
    streakCount,
    lossStreak,
  };
}

/**
 * Summarizes closed trades supplied in chronological order.
 * Keeps the original Milestone 1 summary shape for compatibility.
 */
export function summarizeTrades(trades = []) {
  const analysis = analyzeTrades(trades);

  return {
    totalTrades: analysis.totalTrades,
    wins: analysis.wins,
    losses: analysis.losses,
    netPnlCents: analysis.netPnlCents,
    currentStreak: {
      result: analysis.streakResult,
      count: analysis.streakCount,
    },
  };
}

/**
 * Full journal statistics for the trade journal view.
 * Win rate is wins divided by all closed trades (breakeven included).
 */
export function summarizeJournal(trades = []) {
  const analysis = analyzeTrades(trades);
  const winRatePercent =
    analysis.totalTrades === 0
      ? 0
      : Math.round((analysis.wins / analysis.totalTrades) * 1000) / 10;

  return {
    totalTrades: analysis.totalTrades,
    wins: analysis.wins,
    losses: analysis.losses,
    breakeven: analysis.breakeven,
    winRatePercent,
    netPnlCents: analysis.netPnlCents,
    currentStreak: {
      result: analysis.streakResult,
      count: analysis.streakCount,
    },
    currentLossStreak: analysis.lossStreak,
  };
}
