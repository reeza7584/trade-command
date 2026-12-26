/**
 * English source strings for TRADE COMMAND.
 * All runtime translations live under src/i18n and are bundled locally.
 */
export const en = {
  'meta.description':
    'TRADE COMMAND — an offline-first trading capital and discipline manager.',
  skipLink: 'Skip to main content',

  'route.overview.eyebrow': 'Workspace',
  'route.overview.title': 'Overview',
  'route.overview.documentTitle': 'Overview · TRADE COMMAND',
  'route.journal.eyebrow': 'Trade log',
  'route.journal.title': 'Journal',
  'route.journal.documentTitle': 'Journal · TRADE COMMAND',
  'route.calculator.eyebrow': 'Position planning',
  'route.calculator.title': 'Calculator',
  'route.calculator.documentTitle': 'Calculator · TRADE COMMAND',
  'route.instruments.eyebrow': 'Instrument specifications',
  'route.instruments.title': 'Instruments',
  'route.instruments.documentTitle': 'Instruments · TRADE COMMAND',
  'route.welcome.eyebrow': 'Welcome',
  'route.welcome.title': 'Get started',
  'route.welcome.documentTitle': 'Welcome · TRADE COMMAND',

  'sidebar.aria': 'Application sidebar',
  'sidebar.brandAria': 'TRADE COMMAND overview',
  'sidebar.tagline': 'Capital & discipline',
  'sidebar.noteTitle': 'Local by design',
  'sidebar.noteText': 'Data stays on this device. No broker connection, ever.',
  'nav.aria': 'Primary',
  'nav.workspace': 'Workspace',
  'nav.overview': 'Overview',
  'nav.journal': 'Journal',
  'nav.calculator': 'Calculator',
  'nav.instruments': 'Instruments',

  'header.accountControlsAria': 'Account controls',
  'header.activeAccount': 'Active account',
  'header.newAccount': 'New account',
  'header.accountSettings': 'Account settings',
  'header.languageLabel': 'Language',
  'header.languageEnglish': 'English',
  'header.languagePersian': 'فارسی',

  'pwa.offlineWorking': 'Offline · working locally',
  'pwa.offlineCacheUnavailable': 'Offline · cache unavailable',
  'pwa.offline': 'Offline',
  'pwa.ready': 'Offline ready',
  'pwa.localOnly': 'Local only',
  'pwa.preparing': 'Preparing offline mode',

  'app.loadingAria': 'Loading local account data',
  'app.loadingText': 'Loading your local account data…',
  'app.errorTitle': 'TRADE COMMAND could not start',
  'app.unexpectedError':
    'An unexpected error occurred while opening local data.',
  'app.selectedAccountMissing':
    'The selected account could not be found in local storage.',
  'app.updatedInAnotherTab':
    'Local data was updated in another tab. Reload TRADE COMMAND to continue.',

  'common.unknownDate': 'Unknown date',
  'common.notAvailable': 'Not available',
  'common.saving': 'Saving…',
  'common.cancel': 'Cancel',
  'common.optional': 'Optional',
  'common.notProvided': 'Not provided',
  'common.noneConfigured': 'None configured',
  'common.verified': 'Verified',
  'common.unverified': 'Unverified',
  'common.buy': 'Buy',
  'common.sell': 'Sell',
  'common.win': 'Win',
  'common.loss': 'Loss',
  'common.breakeven': 'Breakeven',
  'common.entries_one': '{count} entry',
  'common.entries_other': '{count} entries',
  'common.trades_one': '{count} trade',
  'common.trades_other': '{count} trades',
  'common.win_one': '{count} win',
  'common.win_other': '{count} wins',
  'common.loss_one': '{count} loss',
  'common.loss_other': '{count} losses',
  'common.beShort': 'BE',

  'accountType.prop': 'Prop',
  'accountType.personal': 'Personal',
  'accountType.other': 'Other',

  'dashboard.currencyNote': '{currency} · latest closed-trade balance',
  'dashboard.noCap': 'No cap',
  'dashboard.noLimit': 'No limit',
  'dashboard.drawdownExceeded': 'Drawdown limit exceeded',
  'dashboard.remaining': 'Remaining {amount}',
  'dashboard.riskBadge': '{percent} risk',
  'dashboard.riskFormula': '{balance} × {percent} = {amount}{cappedNote}',
  'dashboard.riskCappedNote': ' · capped by {amount} risk limit',
  'dashboard.todayNoTrades': 'No closed trades today',
  'dashboard.todayClosed_one': '{count} closed trade today',
  'dashboard.todayClosed_other': '{count} closed trades today',
  'dashboard.journalEmpty': 'Journal is empty',
  'dashboard.winsLossesCaption': 'Wins / losses',
  'dashboard.noClosedTradesYet': 'No closed trades yet',
  'dashboard.consecutiveWins': 'Consecutive wins',
  'dashboard.consecutiveLosses': 'Consecutive losses',
  'dashboard.consecutiveBreakeven': 'Consecutive breakeven trades',
  'dashboard.streakBreakeven': '{count} breakeven',

  'dailyLoss.kicker': 'Daily loss guard',
  'dailyLoss.counterAllowed':
    'Daily losses: {losses} / {limit} — Trading allowed.',
  'dailyLoss.countAria': 'Daily losses {losses} of {limit}',
  'dailyLoss.clearHint':
    'Two losing trades on the same local calendar day lock new trade registration for this account until the next calendar day.',
  'dailyLoss.oneLossHint':
    'One more losing trade today will lock new trade registration for this account until the next calendar day.',
  'dailyLoss.lockTitle': 'DAILY TRADING LOCK ACTIVE',
  'dailyLoss.lockBody':
    'You have reached two losing trades today. New trade registration is disabled until the next calendar day.',
  'dailyLoss.otherActionsNote':
    'Editing or deleting existing trades and recording balance events remain available. To record a completed trade from an earlier day, choose that date first.',
  'dailyLoss.editingNote':
    'Editing an existing trade remains allowed while the lock is active.',
  'dailyLoss.historicalNote':
    'A date before today is selected. Recording earlier completed trades remains allowed.',

  'journal.activeAccount': 'Active account: {name} · {currency}',
  'journal.breakevenTrades_one': '{count} breakeven trade',
  'journal.breakevenTrades_other': '{count} breakeven trades',
  'journal.noDecidedTrades': 'No decided trades yet',
  'journal.winRateCaption': 'Wins ÷ closed trades',
  'journal.closedBalance': 'Closed balance {amount}',
  'journal.noActiveLossStreak': 'No active loss streak',
  'journal.consecutiveLosses': 'Consecutive losses',
  'journal.nextTradeRisk': 'Next trade risk',
  'journal.riskFormula': '{percent} of {balance} closed balance{capped}',
  'journal.riskCapped': ' · capped at {amount}',
  'journal.recordClosedTrade': 'Record closed trade',
  'journal.editClosedTrade': 'Edit closed trade',
  'journal.saveTrade': 'Save trade',
  'journal.updateTrade': 'Update trade',
  'journal.cancelEdit': 'Cancel edit',
  'journal.editUnavailable': 'Editing trades is not available right now.',
  'journal.saved': 'Trade saved. Closed balance and next-trade risk updated.',
  'journal.updated':
    'Trade updated. Closed balance and journal stats refreshed.',
  'journal.deleted':
    'Trade deleted. Closed balance and journal stats refreshed.',
  'journal.saveFailed': 'The trade could not be saved. No changes were applied.',
  'journal.deleteFailed':
    'The trade could not be deleted. No changes were applied.',
  'journal.deleteConfirm': 'Delete {label}{pnl}? This cannot be undone.',
  'journal.deleteConfirmSymbol': '{symbol} trade',
  'journal.deleteConfirmThis': 'this trade',

  'trade.closedTrade': 'Closed trade',
  'trade.entry': 'Entry {price}',
  'trade.risk': 'Risk {amount}',
  'trade.dateNotRecorded': 'Date not recorded',
  'trade.edit': 'Edit',
  'trade.delete': 'Delete',
  'trade.editAria': 'Edit {symbol} trade',
  'trade.deleteAria': 'Delete {symbol} trade',
  'trade.closedSymbol': 'closed',

  'ledger.initialBalance': 'Initial balance',
  'ledger.tradeEditAdjustment': 'Trade edit adjustment',
  'ledger.deletedTradeReversal': 'Deleted trade reversal',
  'ledger.realizedTradePnl': 'Realized trade P/L',
  'ledger.deposit': 'Deposit',
  'ledger.withdrawal': 'Withdrawal',
  'ledger.manualAdjustment': 'Manual adjustment',
  'ledger.ledgerEntry': 'Ledger entry',
  'ledger.meta': '{when} · Balance {balance}',
  'ledger.requiredReason': 'Required reason for this adjustment',
  'ledger.optionalNote': 'Optional note',
  'ledger.recordEvent': 'Record event',
  'ledger.recorded':
    'Balance event recorded. Closed balance and ledger updated.',
  'ledger.failed':
    'The balance event could not be recorded. No changes were applied.',

  'account.kickerSetup': 'Account setup',
  'account.kickerActive': 'Active account',
  'account.newTitle': 'New account',
  'account.settingsTitle': 'Account settings',
  'account.balanceNote':
    'Initial balance {initial} · current closed balance {current}. Balances change only through trades and ledger events.',
  'account.create': 'Create account',
  'account.saveSettings': 'Save settings',
  'account.createUnavailable': 'Account creation is not available right now.',
  'account.settingsUnavailable':
    'Account settings are not available right now.',
  'account.saveFailed': 'The account could not be saved. No changes were applied.',

  'instrumentType.forex': 'Forex',
  'instrumentType.metal': 'Metal',
  'instrumentType.index': 'Index',
  'instrumentType.crypto': 'Crypto',
  'instrumentType.other': 'Other',

  'calculator.context':
    'Active account: {name} · {currency} · closed balance {balance} · base risk {risk}',
  'calculator.accountRisk': '{percent} · {amount}{limitSuffix}',
  'calculator.limitSuffix': ' (limit)',
  'calculator.specEmpty':
    'No instrument specification selected. Open Instruments to add and verify contract data before calculating a position.',
  'calculator.specSummary':
    '{provider} · {symbol} · {type} · tick {tickSize} = {tickValue} {profitCurrency} · volume {min}–{max} (step {step}) · {precision} price decimals',
  'calculator.specProvider': 'Provider',
  'calculator.specSymbol': 'Symbol',
  'calculator.specType': 'Type',
  'calculator.specVerification': 'Verification',
  'calculator.specContractSize': 'Contract size',
  'calculator.specTickSize': 'Tick size',
  'calculator.specTickValue': 'Tick value',
  'calculator.specTickValueValue': '{value} {currency} per 1.00 lot',
  'calculator.specQuoteCurrency': 'Quote currency',
  'calculator.specProfitCurrency': 'Profit currency',
  'calculator.specAccountConversion': 'Account conversion',
  'calculator.specConversionNotRequired':
    'Not required (profit currency matches {currency})',
  'calculator.specConversion': '1 {from} = {rate} {to}',
  'calculator.specNotProvided': 'Not provided',
  'calculator.specVolumeLimits': 'Volume limits',
  'calculator.specVolumeLimitsValue': '{min} – {max} lots',
  'calculator.specVolumeStep': 'Volume step',
  'calculator.specVolumeStepValue': '{step} lots',
  'calculator.specPricePrecision': 'Price precision',
  'calculator.specPricePrecisionValue': '{precision} decimals',
  'calculator.specSource': 'Source',
  'calculator.specNotes': 'Notes',
  'calculator.specVerifiedAt': 'Verified at',
  'calculator.chooseSpec': 'Choose a specification',
  'calculator.noSpecsSaved': 'No specifications saved',
  'calculator.instrumentHintHas':
    'Select a saved specification. Unverified specifications never produce exact results.',
  'calculator.instrumentHintNone':
    'No specifications are saved yet. Add broker contract data in the Instruments view before calculating.',
  'calculator.sources.input': 'You entered',
  'calculator.sources.calculated': 'Calculated',
  'calculator.sources.budget': 'Budget rule',
  'calculator.sources.unavailable': 'Not available',
  'calculator.budgetSource.riskAmount': 'Risk amount input',
  'calculator.budgetSource.riskPercent': 'Risk percent input',
  'calculator.budgetSource.accountDefault': 'Account default',
  'calculator.limitedBy.requestedLimit':
    'Account per-trade risk limit (requested risk was capped)',
  'calculator.limitedBy.requestedBase':
    'Account base risk percentage (requested risk was capped)',
  'calculator.limitedBy.explicitAmount':
    'Explicit risk amount input (within account budget)',
  'calculator.limitedBy.explicitPercent':
    'Explicit risk percentage input (within account budget)',
  'calculator.limitedBy.riskLimit': 'Account per-trade risk limit',
  'calculator.limitedBy.baseRisk': 'Account base risk percentage',
  'calculator.field.entryPrice': 'Entry price',
  'calculator.field.stopLoss': 'Stop loss',
  'calculator.field.takeProfit': 'Take profit',
  'calculator.field.positionSize': 'Position size',
  'calculator.field.riskInCurrency': 'Risk in {currency}',
  'calculator.field.riskPercent': 'Risk % of closed balance',
  'calculator.field.potentialLoss': 'Potential loss ({currency})',
  'calculator.field.potentialProfit': 'Potential profit ({currency})',
  'calculator.field.riskReward': 'Risk-to-reward ratio',
  'calculator.field.stopDistance': 'Stop distance',
  'calculator.field.targetDistance': 'Target distance',
  'calculator.field.effectiveBudget': 'Effective risk budget ({currency})',
  'calculator.lots': '{value} lots',
  'calculator.ratio': '1 : {value}',
  'calculator.budget.title': 'Effective risk budget',
  'calculator.budget.closedBalance': 'Closed balance (latest closed trade)',
  'calculator.budget.accountBaseRisk': 'Account base risk',
  'calculator.budget.perTradeRiskLimit': 'Per-trade risk limit',
  'calculator.budget.accountPermitted': 'Account permitted budget',
  'calculator.budget.limitedByRiskLimit': '{amount} (limited by risk limit)',
  'calculator.budget.requested': 'Requested risk',
  'calculator.budget.requestedValue': '{amount} ({source})',
  'calculator.budget.effective': 'Effective risk budget',
  'calculator.budget.restrictionApplied': 'Restriction applied',
  'calculator.issue.inputErrors': 'Input errors',
  'calculator.issue.warnings': 'Warnings',
  'calculator.issue.missing': 'Additional information needed',
  'calculator.issue.suggestions': 'Optional next step',
  'calculator.note.entered': 'You entered this value.',
  'calculator.note.calculated': 'Calculated: {value}',
  'calculator.note.calculatedLots': 'Calculated: {value} lots',
  'calculator.note.requiredPlan': 'Required to calculate a plan.',
  'calculator.note.stopOptional':
    'Optional — enter a price or a desired stop distance.',
  'calculator.note.targetOptional':
    'Optional — enter a price, desired profit, or risk-to-reward ratio.',
  'calculator.note.sizeOptional':
    'Optional — sized from the effective risk budget when possible.',
  'calculator.note.riskAmountPercent':
    'Optional — budget from risk percent: {amount}',
  'calculator.note.riskAmountAccount':
    'Optional — using account budget {amount}',
  'calculator.note.riskAmountDefault':
    'Optional — defaults to the account risk budget.',
  'calculator.note.riskPercentResult':
    'Resulting risk: {percent} of closed balance.',
  'calculator.note.riskPercentOptional':
    'Optional override of the account base risk percentage.',
  'calculator.note.riskRewardCalculated': 'Calculated: 1 : {ratio}',
  'calculator.note.riskRewardOptional':
    'Optional — needs a stop or target distance to solve the other side.',
  'calculator.note.desiredProfitOptional':
    'Optional — can solve take profit or position size.',
  'calculator.note.desiredStopOptional':
    'Optional — can replace a stop-loss price.',
  'calculator.status.ready': 'Ready',
  'calculator.status.calculated': 'Calculated',
  'calculator.status.checkInputs': 'Check inputs',
  'calculator.status.specRequired': 'Specification required',
  'calculator.status.needsMoreInput': 'Needs more input',
  'calculator.status.okWithWarnings':
    'Calculated with warnings. Review the warnings below before using this plan.',
  'calculator.status.okMessage':
    'Calculated from your inputs using the active account and selected specification.',
  'calculator.status.invalidMessage':
    'Some inputs are invalid or conflict. No calculated result is shown until they are corrected.',
  'calculator.status.incompleteMissing':
    'Additional information is needed: {fields}.',
  'calculator.status.incompleteGeneric':
    'Additional information is needed to determine a unique trade plan.',
  'calculator.status.specFallback':
    'Specification required / calculation unverified.',
  'calculator.missingField.entryPrice': 'entry price',
  'calculator.missingField.stopLoss': 'stop loss',
  'calculator.missingField.takeProfit': 'take profit',
  'calculator.missingField.positionSize': 'position size',
  'calculator.missingField.riskAmount': 'risk amount',
  'calculator.missingField.riskPercent': 'risk percent',
  'calculator.missingField.riskReward': 'risk-to-reward ratio',
  'calculator.missingField.desiredProfit': 'desired profit',
  'calculator.missingField.desiredStopDistance': 'desired stop distance',
  'calculator.riskState.withinBudget': 'WITHIN BUDGET',
  'calculator.riskState.exceedsBudget': 'EXCEEDS ACCOUNT RISK BUDGET',
  'calculator.riskState.exceedsRestrictions':
    'EXCEEDS ADDITIONAL ACCOUNT RESTRICTIONS',
  'calculator.riskState.unavailable': 'CALCULATION UNAVAILABLE',
  'calculator.riskState.unverified': 'SPECIFICATION UNVERIFIED',
  'calculator.riskState.withinMessage':
    "Planned risk is within the selected account's permitted risk budget.",
  'calculator.riskState.exceedsBudgetMessage':
    'Potential loss {loss} ({riskPercent} of closed balance) exceeds the permitted risk budget of {budget} by {excess}.',
  'calculator.riskState.exceedsRestrictionMessage':
    'Potential loss {loss} ({riskPercent} of closed balance) exceeds the additional account restriction (permitted budget {budget}) by {excess}.',
  'calculator.riskState.requestExceedsBudgetMessage':
    'Requested risk {requested} exceeds the permitted risk budget of {budget}. The plan uses the effective budget of {effective} and shows a potential loss of {loss}.',
  'calculator.riskState.requestExceedsRestrictionMessage':
    'Requested risk {requested} exceeds the additional account restriction (permitted budget {budget}). The plan uses the effective budget of {effective} and shows a potential loss of {loss}.',
  'calculator.riskState.unavailableMessage':
    'No calculated trade plan is available yet. Enter valid inputs and select a verified specification.',
  'calculator.riskState.unverifiedMessage':
    'The selected specification is unverified or incomplete, so risk cannot be enforced.',
  'calculator.riskState.notAllowed': 'TRADE NOT ALLOWED',
  'calculator.riskState.notAllowedMessage':
    'Minimum tradable position exceeds the permitted risk. The stop distance is too large for the configured risk budget.',
  'calculator.riskState.minimumVolumeRequired': 'MINIMUM VOLUME REQUIRED',
  'calculator.riskState.minimumVolumeRequiredMessage':
    'The calculated position size is below the minimum tradable volume. Increase the risk budget or reduce the stop distance, or enter the minimum position size manually.',
  'calculator.riskState.minimumPositionLabel': 'Minimum position size',
  'calculator.riskState.minimumLossLabel': 'Minimum possible loss',
  'calculator.riskState.minimumRiskLabel': 'Minimum possible risk',
  'calculator.riskState.permittedRiskLabel': 'Permitted risk',
  'calculator.riskState.excessiveFlag': 'Excessive risk',
  'calculator.riskState.riskLabel': 'Potential loss',
  'calculator.riskState.riskPercentLabel': 'Risk %',
  'calculator.riskState.excessLabel': 'Excess',
  'calculator.riskState.requestedLabel': 'Requested risk',

  'instrument.contractSize': 'Contract size',
  'instrument.tickSize': 'Tick size',
  'instrument.tickValue': 'Tick value',
  'instrument.tickValueValue': '{value} {currency}',
  'instrument.quoteCurrency': 'Quote currency',
  'instrument.profitCurrency': 'Profit currency',
  'instrument.conversion': 'Conversion',
  'instrument.conversionValue': '1 {from} = {rate} {to}',
  'instrument.conversionNotSet':
    'Not set (required only when profit currency differs from account currency)',
  'instrument.volumeRange': 'Volume range',
  'instrument.volumeRangeValue': '{min} – {max} lots',
  'instrument.volumeStep': 'Volume step',
  'instrument.volumeStepValue': '{step} lots',
  'instrument.pricePrecision': 'Price precision',
  'instrument.pricePrecisionValue': '{precision} decimals',
  'instrument.source': 'Source',
  'instrument.notes': 'Notes',
  'instrument.verifiedAt': 'Verified at',
  'instrument.edit': 'Edit',
  'instrument.copy': 'Copy to provider',
  'instrument.delete': 'Delete',
  'instrument.count_one': '{count} specification',
  'instrument.count_other': '{count} specifications',
  'instrument.kicker': 'Instrument specification',
  'instrument.addTitle': 'Add specification',
  'instrument.editTitle': 'Edit {provider} {symbol}',
  'instrument.saveSpecification': 'Save specification',
  'instrument.saveChanges': 'Save changes',
  'instrument.copying': 'Copying…',
  'instrument.copyAsUnverified': 'Copy as unverified',
  'instrument.copySummary':
    'Copy {symbol} ({provider}, {type}) contract terms to a new provider.',
  'instrument.deleteConfirm':
    'Delete the {provider} {symbol} specification? Accounts and trades are not affected.',
  'instrument.deleteUnavailable':
    'Deleting specifications is not available right now.',
  'instrument.deleted': 'Deleted {provider} {symbol}.',
  'instrument.deleteFailed': 'The specification could not be deleted.',
  'instrument.addUnavailable':
    'Adding specifications is not available right now.',
  'instrument.updateUnavailable':
    'Updating specifications is not available right now.',
  'instrument.added': 'Added {provider} {symbol}.',
  'instrument.updated': 'Updated {provider} {symbol}.',
  'instrument.saveFailed':
    'The specification could not be saved. No changes were applied.',
  'instrument.copyUnavailable':
    'Copying specifications is not available right now.',
  'instrument.copied':
    'Copied specification to {provider} as Unverified. Review and verify it before use.',
  'instrument.copiedSource': 'Copied from {provider} {symbol}: {source}',
  'instrument.copyFailed':
    'The specification could not be copied. No changes were applied.',

  'backup.scopeActiveAccount': 'Active account only ({account})',
  'backup.preparingBackup': 'Preparing local backup…',
  'backup.backupDownloaded': 'Backup downloaded as {file}.',
  'backup.backupFailed': 'The backup could not be created. No data was changed.',
  'backup.preparingCsv': 'Preparing CSV export…',
  'backup.csvDownloaded': 'CSV downloaded as {file}.',
  'backup.csvFailed': 'The CSV export could not be created. No data was changed.',
  'backup.errorAccountMissing':
    'The selected account is not available. Refresh and try again.',
  'backup.chooseFile': 'Choose backup file',
  'backup.noFileChosen': 'No file chosen',
  'backup.errorFileTooLarge': 'This backup file is too large to open safely.',
  'backup.errorInvalidJson': 'This file is not valid JSON. No data was changed.',
  'backup.errorUnsupportedVersion':
    'This backup version is not supported by this app. No data was changed.',
  'backup.errorInvalidData':
    'This backup is incomplete or contains invalid or conflicting data. No data was changed.',
  'backup.restoreFailed':
    'The backup could not be restored. Existing local data was not changed.',
  'backup.restoring': 'Validating and replacing local data…',
  'backup.restored':
    'Backup restored: {accounts} accounts and {trades} trades are now active.',
  'backup.summaryExported': 'Exported',
  'backup.summaryAppVersion': 'App version',
  'backup.summaryAccounts': 'Accounts',
  'backup.summaryTrades': 'Trades',
  'backup.summaryLedgerEntries': 'Ledger entries',
  'backup.summaryInstruments': 'Instrument specifications',
  'backup.summaryDailyStats': 'Daily statistics',
  'backup.summaryLanguage': 'Restored language',
  'backup.languageEnglish': 'English',
  'backup.languagePersian': 'Persian',

  'plan.followed': 'Plan followed',
  'plan.violated': 'Plan violation',
  'plan.notRecorded': 'Plan status not recorded',
  'calculator.resultCount': '{populated} of {total} values',

  'install.platform.android':
    'Detected: Android. In Chrome, use the menu or the install button below.',
  'install.platform.ios':
    'Detected: iPhone or iPad. In Safari, use Share → Add to Home Screen.',
  'install.platform.desktop':
    'Detected: desktop browser. On a phone, open this page in Chrome (Android) or Safari (iOS).',
  'install.platform.other':
    'Open this page in Chrome on Android or Safari on iOS to install it.',
  'install.installed': 'TRADE COMMAND is running as an installed app.',
  'install.installedNow':
    'Installed. You can now open TRADE COMMAND from your home screen.',
  'install.promptUnavailable':
    'If no install prompt appears, use your browser menu → Install app or Add to Home screen.',
  'install.promptDismissed':
    'Installation was not completed. You can try again from the browser menu.',
  'install.promptFailed':
    'The install prompt could not be opened. Use your browser menu to install.',
};
