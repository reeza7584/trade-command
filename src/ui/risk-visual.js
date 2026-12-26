import { t } from '../i18n/index.js';
import { formatMoneyCents, formatPercentValue } from './formatters.js';

export const EXCESSIVE_FIELDS = Object.freeze([
  'potentialLoss',
  'riskPercent',
  'riskAmount',
  'positionSize',
]);

export const RISK_VISUAL_STATES = Object.freeze([
  'withinBudget',
  'exceedsBudget',
  'exceedsRestrictions',
  'notAllowed',
  'minimumVolumeRequired',
  'unavailable',
  'unverified',
]);

export function isExcessiveField(state, field) {
  return (
    (state === 'exceedsBudget' || state === 'exceedsRestrictions') &&
    EXCESSIVE_FIELDS.includes(field)
  );
}

/**
 * Derives the high-visibility risk state from the engine result and the
 * selected account's effective budget. It never changes engine calculations
 * or warnings; it only decides how the result is presented.
 */
export function deriveRiskVisual(result, { currency = 'USD' } = {}) {
  if (!result || typeof result !== 'object') {
    return {
      state: 'unavailable',
      label: t('calculator.riskState.unavailable'),
      message: t('calculator.riskState.unavailableMessage'),
      highlightExcessive: false,
      actualExceeds: false,
      requestExceeds: false,
      isExcessive: false,
    };
  }

  if (result.status === 'unverified' || result.specIssue) {
    return {
      state: 'unverified',
      label: t('calculator.riskState.unverified'),
      message: t('calculator.riskState.unverifiedMessage'),
      highlightExcessive: false,
      actualExceeds: false,
      requestExceeds: false,
      isExcessive: false,
    };
  }
  if (result.status === 'invalid') {
    return {
      state: 'unavailable',
      label: t('calculator.riskState.unavailable'),
      message: t('calculator.riskState.unavailableMessage'),
      highlightExcessive: false,
      actualExceeds: false,
      requestExceeds: false,
      isExcessive: false,
    };
  }

  const budget = result.riskBudget;
  const lossCents = result.values?.potentialLossCents;
  const hasLoss = Number.isSafeInteger(lossCents);
  if (!budget || !hasLoss) {
    return {
      state: 'unavailable',
      label: t('calculator.riskState.unavailable'),
      message: t('calculator.riskState.unavailableMessage'),
      highlightExcessive: false,
      actualExceeds: false,
      requestExceeds: false,
      isExcessive: false,
    };
  }

  const minimumVolumeRisk = result.minimumVolumeRisk;
  const minimumMetrics = {
    minimumPositionSize: minimumVolumeRisk?.minVolume ?? null,
    minimumLossCents: Number.isSafeInteger(
      minimumVolumeRisk?.minPotentialLossCents,
    )
      ? minimumVolumeRisk.minPotentialLossCents
      : null,
    minimumRiskPercent: minimumVolumeRisk?.minRiskPercent ?? null,
    permittedCents: Number.isSafeInteger(minimumVolumeRisk?.permittedCents)
      ? minimumVolumeRisk.permittedCents
      : budget.effectiveCents,
    permittedRiskPercent: minimumVolumeRisk?.permittedRiskPercent ?? null,
  };

  const explicitInputPosition =
    result.sources?.positionSize === 'input';
  const minimumExceedsAllowed =
    Boolean(minimumVolumeRisk?.exceedsBudget) &&
    (!explicitInputPosition || result.volumeBelowMinimum === true);
  const untradableSize =
    Boolean(result.calculatedVolumeBelowMinimum) ||
    (explicitInputPosition && result.volumeBelowMinimum === true);

  if (minimumExceedsAllowed) {
    return {
      state: 'notAllowed',
      label: t('calculator.riskState.notAllowed'),
      message: t('calculator.riskState.notAllowedMessage'),
      highlightExcessive: false,
      actualExceeds: false,
      requestExceeds: false,
      isExcessive: false,
      lossCents,
      riskPercent: result.values.riskPercent,
      ...minimumMetrics,
      budgetCents: budget.effectiveCents,
      currency,
    };
  }

  if (untradableSize) {
    return {
      state: 'minimumVolumeRequired',
      label: t('calculator.riskState.minimumVolumeRequired'),
      message: t('calculator.riskState.minimumVolumeRequiredMessage'),
      highlightExcessive: false,
      actualExceeds: false,
      requestExceeds: false,
      isExcessive: false,
      lossCents,
      riskPercent: result.values.riskPercent,
      ...minimumMetrics,
      budgetCents: budget.effectiveCents,
      currency,
    };
  }

  const warningCodes = new Set((result.warnings ?? []).map((item) => item.code));
  const actualExceeds =
    lossCents > budget.effectiveCents ||
    warningCodes.has('RISK_EXCEEDS_BUDGET');
  const requestExceeds =
    Boolean(budget.requestedExceedsAccount) ||
    warningCodes.has('RISK_REQUEST_EXCEEDS_BUDGET');
  const restriction =
    Boolean(budget.limitApplied) && budget.riskLimitCents > 0;

  if (actualExceeds || requestExceeds) {
    const riskPercentText = result.values.riskPercent
      ? formatPercentValue(result.values.riskPercent)
      : formatPercentValue(
          budget.closedBalanceCents > 0
            ? ((lossCents / budget.closedBalanceCents) * 100).toFixed(2)
            : '0.00',
        );

    let message;
    let excessCents;
    if (actualExceeds) {
      excessCents = Math.max(0, lossCents - budget.effectiveCents);
      message = t(
        restriction
          ? 'calculator.riskState.exceedsRestrictionMessage'
          : 'calculator.riskState.exceedsBudgetMessage',
        {
          loss: formatMoneyCents(lossCents, currency),
          riskPercent: riskPercentText,
          budget: formatMoneyCents(budget.effectiveCents, currency),
          excess: formatMoneyCents(excessCents, currency),
        },
      );
    } else {
      excessCents = Math.max(
        0,
        budget.requestedCents - budget.accountPermittedCents,
      );
      message = t(
        restriction
          ? 'calculator.riskState.requestExceedsRestrictionMessage'
          : 'calculator.riskState.requestExceedsBudgetMessage',
        {
          requested: formatMoneyCents(budget.requestedCents, currency),
          budget: formatMoneyCents(budget.accountPermittedCents, currency),
          effective: formatMoneyCents(budget.effectiveCents, currency),
          loss: formatMoneyCents(lossCents, currency),
        },
      );
    }

    return {
      state: restriction ? 'exceedsRestrictions' : 'exceedsBudget',
      label: t(
        restriction
          ? 'calculator.riskState.exceedsRestrictions'
          : 'calculator.riskState.exceedsBudget',
      ),
      message,
      highlightExcessive: actualExceeds,
      actualExceeds,
      requestExceeds,
      lossCents,
      riskPercent: result.values.riskPercent,
      excessCents,
      requestedCents: requestExceeds ? budget.requestedCents : null,
      budgetCents: budget.effectiveCents,
      currency,
      isExcessive: actualExceeds,
    };
  }

  return {
    state: 'withinBudget',
    label: t('calculator.riskState.withinBudget'),
    message: t('calculator.riskState.withinMessage'),
    highlightExcessive: false,
    actualExceeds: false,
    requestExceeds: false,
    lossCents,
    riskPercent: result.values.riskPercent,
    budgetCents: budget.effectiveCents,
    currency,
    isExcessive: false,
  };
}
