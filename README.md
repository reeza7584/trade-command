# TRADE COMMAND

An offline-first, responsive **trading capital and discipline manager** built with
vanilla HTML, CSS, JavaScript (ES modules), IndexedDB, and a service worker.

> **Safety boundary:** TRADE COMMAND is a local record-keeping and risk-planning
> tool. It does not execute trades, connect to a broker, or place/block broker
> orders. It ships with no live prices and no instrument specifications.

---

## Milestone 5.2 — Public GitHub Pages Deployment (2026-12-26)

### Live deployment

- **Public app URL:** https://reeza7584.github.io/trade-command/
- **Public source repository:** https://github.com/reeza7584/trade-command
- **Hosting configuration:** GitHub Pages from the existing repository, `master`
  branch, root `/` (`legacy` build), with **HTTPS enforced** and no custom
  domain (`CNAME`). The `http://` URL and the bare `/trade-command` path
  redirect to the HTTPS trailing-slash URL.
- **No app-code changes:** no new deploy repository, GitHub Actions workflow,
  Capacitor/APK/IPA, native wrapper, trading-logic change, schema change, or
  Windows installer rebuild was added. All manifest, asset, and service-worker
  paths remain relative, so the live service-worker scope is `/trade-command/`.

### Pre-publication security audit

Before the repository was made public, the complete Git history and repository
contents were audited: **130 reachable Git objects** (109 blobs, 19 trees,
2 commits), **1 branch** (`master`), **0 tags**, and **109 tracked files**
(104 text files plus 5 binary icon assets: four PNGs and one ICO). No
unreachable objects or extra refs were found.

- **0** private keys, API keys/tokens (GitHub, AWS, Google, OpenAI, Slack),
  JWTs/bearer tokens, authenticated URLs, connection strings, cookies, or
  credential/secret assignments.
- **0** personal trading records, account data, databases, backups/exports,
  browser profiles, logs, or installers in the repository or history.
- **0** local workstation usernames, absolute user-profile paths, phone
  numbers, or card-like data; the only email-shaped value is the GitHub
  noreply commit identity (`168338265+reeza7584@users.noreply.github.com`).
- `.env` references occur only in `.gitignore` and documentation;
  `%LOCALAPPDATA%` occurs only in historical Windows documentation
  (`%LOCALAPPDATA%\Programs\TRADE COMMAND` and
  `%LOCALAPPDATA%\TRADE COMMAND\Profile`), not as a current workstation path or
  secret.
- Git config, refs, remote tree, and working tree matched expectations; local
  personal data lives outside the repository and `.gitignore` continues to
  exclude personal databases, backups, exports, credentials, profiles, logs,
  and installers.
- **Result: clean.** Repository visibility was changed from private to public
  only after the audit passed.

### Deployment verification

- **Anonymous GitHub access:** repository page and API return `200`;
  `private=false`, `visibility=public`, `default_branch=master`,
  `has_pages=true`. Pages metadata reports `status=built`,
  `build_type=legacy`, `source=master:/`, `public=true`, `https_enforced=true`.
- **HTTPS and MIME checks:** the live site returns `200` with valid TLS
  (`ssl_verify_result=0`), `Strict-Transport-Security`, and correct content
  types (`text/html; charset=utf-8`, `application/manifest+json; charset=utf-8`,
  `application/javascript; charset=utf-8`, `text/css; charset=utf-8`,
  `image/png`, `image/svg+xml`, `image/vnd.microsoft.icon`).
- **Automated tests:** `node --test` — **174 passed, 0 failed, 0 skipped**.
- **Public-HTTPS browser verification**
  (`..\trade-command-dist\verification\verify-public-pages.mjs` →
  `..\trade-command-dist\verification\public-pages-result.json`):
  **`pass: true`, 44/44 checks** in fresh headless Chrome profiles against
  `https://reeza7584.github.io/trade-command/`.
  - Secure context (`https:` + `isSecureContext`), manifest (`start_url` and
    `scope` `./`), icons, asset requests all under `/trade-command/`, service
    worker registration/scope, and cache `trade-command-shell-v11` with exactly
    **71 entries**.
  - Clean first run: welcome view visible, dashboard hidden, and zero accounts,
    trades, ledger entries, daily stats, or instruments in IndexedDB.
  - Install-help UI, 320 px dialog fit/touch targets, synthetic
    `beforeinstallprompt`, account creation, four routes, trade entry and
    persistence, JSON backup download/restore, offline reload from cache,
    cached route navigation, Persian RTL, and iPhone/iPad UA scenarios.
  - Public HTTPS offline reload succeeds with a single v11 cache, controlled
    service worker, and no requests outside `/trade-command/`.

### Milestone 5.2 limitations

- Verification uses headless Chrome with Android/iPhone/iPad UA and device
  emulation; no physical Android/iOS device, real iOS Safari, app-store
  install, or real tap/notch/keyboard interaction was tested.
- The public repository exposes all **109 tracked files** by design (source,
  tests, docs, scripts, launcher). Personal data, databases, backups, browser
  profiles, credentials, and installers remain excluded from Git.
- GitHub Pages (`legacy` builder) rebuilds on each push to `master`; updates
  can take a minute or more to propagate, and Pages availability, TLS, and edge
  caching are controlled by GitHub. There is no CI workflow, custom domain, or
  separate staging environment.
- App data remains local per browser profile/origin/device with no cloud sync.
  Clearing browser data deletes local records; use JSON backup/restore. The
  existing Windows installer was not rebuilt.

---

## Milestone 5.1 — Cross-Platform Mobile PWA (Android & iOS)

### Implemented

- **Mobile shell and install metadata** (`index.html`,
  `manifest.webmanifest`, `assets/icons/icon-180.png`) — `viewport-fit=cover`
  with zoom left enabled, mobile/apple web-app capable tags, theme color,
  Apple title/status-bar metadata, telephone-number detection disabled, and a
  generated 180×180 `apple-touch-icon`. The manifest keeps relative
  `id`/`start_url`/`scope` (`./`), standalone display, 192/512 icons, and a
  maskable icon.
- **Mobile-safe responsive styling** (`styles/mobile.css`) — safe-area insets,
  `100dvh` and visual-viewport variables, horizontal overflow guards, 44–56 px
  touch targets, 16 px mobile form fields (preventing iOS focus zoom), scroll
  margins for keyboard-visible fields, dialog scrolling/fit above the on-screen
  keyboard, and RTL/Persian mobile navigation refinements.
- **Visual viewport handling** (`src/app/viewport.js`) — publishes
  `--visual-viewport-height` and `--visual-viewport-top` from the browser
  visual viewport and cleans up all resize/orientation/scroll listeners on
  dispose; wired in `src/app/app.js`.
- **Install lifecycle** (`src/app/install.js`) — detects Android, iOS/iPadOS
  (including desktop-class iPad UA with touch points), and desktop; tracks
  standalone/installed mode; captures a single-use `beforeinstallprompt` event;
  prompts with accepted/dismissed/failed outcomes; tracks `appinstalled` and
  display-mode changes; cleans up all listeners. Nothing leaves the device.
- **Bilingual install & offline help** (`src/ui/install-help-view.js`,
  `index.html`, `src/i18n/en.js`, `src/i18n/fa.js`, `src/i18n/static-fa.js`) —
  an **Install & offline help** dialog with platform guidance, Android Chrome
  steps, iPhone/iPad Safari Share → Add to Home Screen steps, an optional
  **Install app** button when the browser offers a prompt, offline/data and
  backup guidance, and localized Persian RTL text.
- **Subpath/static-host readiness** (`scripts/serve.mjs`) — optional `BASE_PATH`
  support (for example `BASE_PATH=/trade-command`) and redirect from the bare
  base path to the trailing-slash URL. All app, manifest, icon, and worker
  references stay relative so the app works at a domain root or static-host
  subpath.
- **Offline support** (`sw.js`) — cache version bumped to
  `trade-command-shell-v11`, precaching the new mobile CSS, install/viewport
  modules, install-help view, and Apple touch icon.

No Capacitor, APK, IPA, native wrapper, or macOS/Xcode work was added. IndexedDB
schema v3 / data v2, backup format, trading logic, and user data are unchanged.

### Install on a phone (Android & iOS)

TRADE COMMAND installs as a **PWA** directly from the browser; no APK, IPA,
app store, or native wrapper is used. Installation and offline caching require
a secure context: an **HTTPS** URL (or `http://localhost` on the same device).

**Android (Chrome):**

1. Open the HTTPS address of the app in Chrome.
2. Wait for the first load to finish and the status chip to show **Offline
   ready** (or `آماده آفلاین` in Persian).
3. Tap the three-dot menu **⋮** → **Install app** / **Add to Home screen**, then
   confirm. If Chrome offers the install prompt directly, the in-app **Install &
   offline help** dialog also shows an **Install app** button.
4. Launch TRADE COMMAND from the home-screen icon; it opens in standalone mode.

**iPhone and iPad (Safari):**

1. Open the HTTPS address in **Safari** (not an in-app browser or another
   browser).
2. Tap the **Share** button in the browser toolbar.
3. Tap **Add to Home Screen**, then **Add**.
4. Launch TRADE COMMAND from the home-screen icon. On iOS, the Install button in
   the in-app help dialog is not shown because Safari does not expose the
   `beforeinstallprompt` event; the Share instructions are the supported path.

The **Install & offline help** button is always available in the top bar and
explains both platforms, offline behavior, and local-data notes in English and
Persian (RTL).

### Mobile layout, safe areas, and keyboard notes

- Layout is tested from **320 px** upward with phone/tablet breakpoints, no
  horizontal overflow, and touch targets of at least **44 px** (navigation rows
  56 px, icon buttons 44–48 px).
- `styles/mobile.css` uses `env(safe-area-inset-*)` with `viewport-fit=cover`
  for notches, rounded corners, and home indicators, plus `100dvh` fallbacks
  for older browsers.
- `src/app/viewport.js` publishes `--visual-viewport-height` and
  `--visual-viewport-top` so mobile dialogs fit and scroll above the on-screen
  keyboard; focused fields get scroll margins, and form fields use 16 px text
  on touch devices to avoid automatic iOS zoom.
- Both English LTR and Persian RTL layouts are supported on mobile; the mobile
  bottom navigation stays centered in RTL.
- Mobile keyboard, notch, and standalone display behavior were verified only
  with headless Chrome device/UA emulation; physical device verification is
  listed under limitations below.

### Free HTTPS static hosting and subpath deployment

For a separate static-only host, only the static app files are needed:
`index.html`, `manifest.webmanifest`, `sw.js`, `assets/`, `styles/`, and
`src/`. The public GitHub Pages deployment uses the existing exposed repository
directly from the `master` root, so all tracked files are public by design; do
**not** track personal backup files, databases, or trading data (see
`.gitignore`).

- **Root or subpath:** `manifest.webmanifest` uses relative
  `id`/`start_url`/`scope` (`./`), `index.html` references assets relatively
  (`./...`), and `sw.js` registers with relative scope `./`. The app can
  therefore be served at a domain root or a static-host project subpath (for
  example `https://reeza7584.github.io/trade-command/`), where its
  service-worker scope becomes `/trade-command/`.
- **Free static hosts:** GitHub Pages, Cloudflare Pages, Netlify, or similar
  free HTTPS static hosting can serve the files as-is. No History API routing
  or server rewrites are needed. HTTPS with a publicly trusted certificate is
  required for service workers and installability.
- **Local subpath verification:** `scripts/serve.mjs` supports an optional
  `BASE_PATH` for local testing:

  ```powershell
  $env:PORT = "4189"
  $env:BASE_PATH = "/trade-command"
  node scripts/serve.mjs
  # open http://localhost:4189/trade-command/
  ```

  A bare `/trade-command` request redirects (`308`) to `/trade-command/`.
- **Public deployment (Milestone 5.2):** the app is live at
  **https://reeza7584.github.io/trade-command/** via GitHub Pages from the
  public repository's `master` branch root, with HTTPS enforced. Never commit
  personal JSON backups, databases, or browser profile data.

### Mobile verification summary

- `node --test` — **174 passed, 0 failed, 0 skipped** (including 9 new
  `tests/mobile-pwa.test.js` tests).
- Browser emulation (headless Chrome via Chrome DevTools Protocol,
  `..\trade-command-dist\verification\verify-mobile-pwa.mjs` →
  `mobile-pwa-result.json`): **PASS**, 43/43 checks. Covers Android Chrome
  emulation at 320/360/390/412 px, iPhone/iPad UA emulation, English/Persian
  RTL, install-help dialog fit and touch targets, first-account creation,
  all four routes, trade entry, IndexedDB persistence, JSON backup download and
  restore, Service Worker cache `trade-command-shell-v11` (71 entries), offline
  reload, cached route navigation, and `/trade-command/` subpath deployment with
  service-worker scope and offline reload.
- Physical iOS/Android devices, real iOS Safari, notches/on-screen keyboards,
  and real device installation were not available, so those remain unverified;
  public HTTPS deployment was verified separately in Milestone 5.2 (44/44
  public-HTTPS checks passing).

### Mobile limitations

- Installable PWA behavior requires a secure context (HTTPS or localhost) and
  one successful online load; offline use and installability are not available
  from `file://` or plain-HTTP LAN addresses.
- Storage is local per browser profile/origin/device. On iPhone/iPad, Safari
  and the home-screen app may keep separate storage, so use JSON backup/restore
  to move or recover data. Clearing browser data or deleting the installed app
  can delete local records; keep JSON backups current.
- Browser verification used headless Chrome device/UA emulation, not physical
  Android/iOS hardware. On real iOS Safari, `beforeinstallprompt` is not
  available, so the in-app Install button stays hidden and the Share → Add to
  Home Screen instructions guide installation instead.
- The scripts require modern browsers (current Chrome/Edge, Safari/iOS 15.4+
  for `<dialog>` and service-worker behavior); older browsers fall back to a
  non-modal dialog and may lack full safe-area or dynamic-viewport support.
- The existing Windows installer in `..\trade-command-dist\output` was
  built before Milestone 5.1 and was not rebuilt by this milestone; it remains
  functional for Windows but does not include the new mobile files.
  `packaging\build.ps1` has been updated to include `icon-180.png`, so a future
  rebuild will package the complete Milestone 5.1 app. Windows source behavior
  and automated tests remain passing.

---

## Post-4.1 fix — calculator minimum-volume risk status

- **Minimum tradable position evaluated before risk status**
  (`src/calculations/position-engine.js`) — the engine now computes the actual
  loss and risk percentage at the instrument's minimum volume, flags
  calculated volumes below the minimum, and returns `minimumVolumeRisk`
  (minimum volume, minimum possible loss, minimum possible risk, permitted
  risk, and exact exceeds-budget comparison). Existing formulas, outputs, and
  warnings are preserved.
- **No false green status** (`src/ui/risk-visual.js`, `src/ui/calculator-view.js`,
  `styles/calculator.css`, `src/i18n/en.js`, `src/i18n/fa.js`) — when the
  minimum tradable position exceeds the effective risk budget, the calculator
  shows a prominent red `TRADE NOT ALLOWED` banner instead of
  `WITHIN BUDGET`. It displays the reason
  `Minimum tradable position exceeds the permitted risk.`, explains that the
  stop distance is too large for the configured risk budget, and lists the
  minimum position size, minimum possible loss, minimum possible risk, and
  permitted risk. Automatically calculated zero/below-minimum volume is never
  treated as safe; manual positions exceeding the budget keep the red
  `EXCEEDS ACCOUNT RISK BUDGET` warning with actual loss and risk percentage.
  Safe plans remain green `WITHIN BUDGET`. English and Persian are supported.
- **Offline support** — service worker cache bumped (currently
  `trade-command-shell-v11` after Milestone 5.1).

### Post-4.1 fix limitations

- No new limitations. The fix only adds minimum-volume risk assessment and
  presentation; database, backup/restore, journal, and daily-loss behavior are
  unchanged.

---

## Milestone 4.1 — Daily Two-Loss Trading Lock

### Implemented

- **Derived, per-account daily loss guard** (`src/domain/daily-loss.js`) —
  `DAILY_LOSS_LIMIT = 2`. For the active local calendar day
  (`toLocalDateKey`), the guard counts the account's persisted trades whose
  stored `netPnlCents < 0` and whose stored `tradeDate` (falling back to the
  `closedAt` day for legacy records) equals that local day. The count starts at
  zero each local day, allows unlimited trades before the limit, is never reset
  or reduced by wins or breakeven trades, is independent per account, and is
  always recalculated from stored trades after edits, deletions, date changes,
  reloads, restores, and account switches. No persisted counter, IndexedDB
  schema change, or data-version change was needed (database stays v3, data
  version 2).
- **Atomic database enforcement** (`src/db/trades.js`) — `registerTrade()`
  re-reads the account's trades inside the same serialized `readwrite`
  transaction, after the duplicate `registrationKey` check, and throws
  `DailyTradeLockError` (`code: 'DAILY_TRADE_LOCK'`, stable English message)
  before writing the trade, balance, daily stats, or ledger entry when the
  account has reached two losses for the active registration day. Concurrent or
  repeated submissions cannot bypass or double-count the limit, and a rejected
  registration aborts with no partial writes. `editTrade()` and `deleteTrade()`
  are not lock-blocked and immediately recalculate the derived state.
- **Historical/backdated completed trades vs. new registration** — TRADE COMMAND
  records completed trades only; there is no order or open-position lifecycle
  and each trade stores one `tradeDate` calendar date. A registration whose
  `tradeDate` is strictly before the active local day is treated as recording
  an already-completed historical trade: it remains allowed while locked and
  counts only on its own historical date. A registration dated today (or later)
  is treated as new trade registration on the locked day and is rejected at the
  domain/database layer. The lock banner explains how to record an earlier
  completed trade by choosing its date first, so the rule never silently
  prevents historical entry.
- **Clear, localized warning UI** (`src/ui/daily-loss-view.js`,
  `styles/daily-loss.css`, `index.html`) — the dashboard, trade-entry panel, and
  calculator show a shared derived banner: neutral/teal `0 / 2`, amber
  `Daily losses: 1 / 2 — Trading allowed.` after the first loss, and a prominent
  red `DAILY TRADING LOCK ACTIVE` with
  `You have reached two losing trades today. New trade registration is disabled until the next calendar day.`
  after the second. Persian shows `محدودیت روزانه معاملات فعال شد` and
  `امروز دو معامله زیان‌ده ثبت کرده‌اید. ثبت معامله جدید تا شروع روز بعد غیرفعال است.`
  with RTL layout and Persian digits. The trade form blocks new same-day/future
  submissions while locked (disabled button with a distinct not-allowed style
  and a localized error if submitted programmatically), stays usable for edits
  and backdated dates, and updates when the selected date, account, or language
  changes. The calculator remains usable and shows the lock notice. Banners and
  button state refresh after reload, restore, account switch, and local-day
  rollover (timer plus visibility/focus check).
- **Unblocked non-registration workflows** — while locked, existing trades
  remain editable and deletable; ledger deposits/withdrawals/adjustments,
  account creation/settings, instrument management, journal viewing,
  backup/restore, CSV export, and the calculator all remain available.
- **Offline support** — new module and stylesheet are precached by the service
  worker (current cache version `trade-command-shell-v11` after Milestone 5.1;
  introduced as `trade-command-shell-v7` in Milestone 4.1).

### Milestone 4.1 limitations

- The data model has no open-position, opened-at, or closed-at lifecycle and no
  independent "historical entry" flag; each trade has only a calendar
  `tradeDate`. A trade that was opened before the lock but closed on the locked
  day therefore cannot be distinguished from a new same-day completed trade
  without a schema/data-model extension (intentionally out of scope).
  Historical/backdated completed trades (date before today) are explicitly
  supported and explained in the UI.
- The daily lock depends on the device's local calendar timezone; changing the
  device timezone or clock changes which local date is active. This local-first
  app has no server time authority.
- The lock is a local registration guard inside TRADE COMMAND only. It does not
  and cannot block broker orders or trading outside this app.
- If a future workflow introduces open trades, daily-loss counting should be
  extended to include only closed losing trades using explicit close timestamps.

---

## Milestone 4 — Backup, Restore & Data Export

### Implemented

- **Complete local JSON backup** (`src/backup/backup-format.js`,
  `src/db/backup.js`) — one click downloads a deterministic, versioned JSON file
  named `trade-command-backup-YYYY-MM-DD.json` containing every account (active
  and non-active), per-account risk settings and limits, all trades, all ledger
  entries, daily statistics, instrument specifications with verification
  metadata, all `appState` records, and the language preference. Stored IDs,
  relationships, exact decimal price strings, integer cent/basis-point values,
  timestamps, currencies, and user text are preserved unchanged. The envelope
  records `format`, `formatVersion`, `exportedAt`, `appVersion`, and
  database schema/data versions.
- **Safe, atomic full-replacement restore** — a selected backup is parsed with
  `JSON.parse` only (never evaluated) and the entire document is validated before
  any database write: supported format/schema/data versions, required envelope
  and store fields, valid accounts/trades/instruments/ledger entries, unique
  account IDs/names, trade IDs/registration keys, instrument IDs and
  provider+symbol pairs, ledger IDs, daily-stat keys, and app-state keys,
  account references, trade-to-ledger ownership, required initial-balance
  entries, ledger-to-closed-balance reconciliation, daily statistics matching
  stored trades, and a valid active account. All stores are cleared and
  repopulated inside one IndexedDB `readwrite` transaction so a validation,
  constraint, or write failure aborts and leaves existing data unchanged.
  Restore never merges backup accounts or trades with existing data.
- **Destructive restore confirmation** — choosing a valid backup opens a
  localized confirmation dialog that explains all local data will be replaced
  and shows a summary (export timestamp, app version, record counts, restored
  language). The restore only runs after explicit confirmation; cancel, Escape,
  or close discards the pending file with no changes.
- **CSV exports** (`src/backup/csv.js`) — separate exports for **trades**,
  **account ledger**, and **account summary/report** with either the active
  account or all accounts. Each file uses UTF-8 with a BOM, CRLF line endings,
  fixed machine-readable headers, RFC-style quoting for commas/quotes/line
  breaks, ISO dates, and exact decimal money/percentage formatting. Every column
  is prefixed `stored_` (read directly from saved records) or `calculated_`
  (derived from records, e.g. journal totals, win rate, net P/L, ledger count,
  recomputed ledger balance, and balance difference/match flag).
- **Backup & Export UI** — a responsive, light-theme section on the Overview
  dashboard (`#backup-export`, `styles/backup.css`, `src/ui/backup-view.js`,
  `src/ui/download.js`) with full English/Persian localization, RTL/LTR support,
  inline success/error status messages, and local-only file downloads. After a
  restore the app re-reads all data, refreshes every view, and applies the
  restored language preference.
- **Offline support** — all new modules and styles are precached by the service
  worker (`trade-command-shell-v6`).

### Milestone 4 limitations

- Restore is intentionally full replacement; there is no merge mode, automatic
  backup before restore, or partial account import.
- Backups and exports are generated locally in the browser only. There is no
  cloud sync, scheduled backup, encryption, or password protection; users
  should store backup files somewhere safe.
- CSV files are exports only; CSV import is not implemented.
- Existing accounts remain non-deletable/archivable (unchanged from earlier
  milestones), so restoring an older backup is the only way to remove accounts.

---

## Milestone 3.1 — Risk Visual Enforcement, Account-Specific Risk & Persian/English Localization

### Implemented

- **Account-specific base risk configuration** — every account keeps its own
  `riskBps` and optional `riskLimitCents`. New accounts must explicitly enter a
  base risk percentage (the form starts empty; no universal percentage is
  assumed or prefilled). Base risk can be edited later from **Account settings**
  and immediately updates the risk budget, calculator outputs, and warnings for
  that account only. Existing accounts, including seeded Zora FX (`0.50%`),
  retain their stored risk settings; no schema migration was needed.
- **Visual risk enforcement in the calculator** (`src/ui/risk-visual.js`,
  `src/ui/calculator-view.js`, `styles/calculator.css`) — the results panel
  renders one of five distinct, labelled states with icons in addition to color:
  - `WITHIN BUDGET` — calm green confirmation; no red highlighting.
  - `EXCEEDS ACCOUNT RISK BUDGET` — red banner at the top of the results panel
    showing actual potential loss, risk %, effective budget, and excess amount;
    potential loss, risk %, risk amount, and contributing position size are
    highlighted in red with an **⚠ Excessive risk** flag.
  - `EXCEEDS ADDITIONAL ACCOUNT RESTRICTIONS` — distinct state when the
    account's per-trade risk limit caps the effective budget or the requested
    risk exceeds the account budget; excessive amounts are highlighted red.
  - `CALCULATION UNAVAILABLE` — invalid or incomplete inputs.
  - `SPECIFICATION UNVERIFIED` — missing, incomplete, unverified, or
    unconvertible specification.
- **Immediate, non-blocking feedback** — risk state and warnings are derived
  from the actual calculated plan values (not just the manually entered risk
  percentage), update on every input or account change, and never block a
  calculation. Existing engine formulas, restriction logic, and warnings are
  unchanged.
- **Full Persian/English localization** (`src/i18n/`) — a persistent language
  selector in the main header switches the entire interface between English
  (LTR) and Persian/Farsi (RTL) from every page. The centralized dictionary
  (`en.js`/`fa.js`, exact key parity), static HTML map (`static-fa.js`), and
  runtime-message translator (`runtime-fa.js`) cover navigation, forms, buttons,
  labels, warnings, settings, reports, calculator, instruments, journal, ledger,
  and dialogs. Switching language never modifies or deletes trading data.
- **Persian typography and mixed-direction formatting** — `styles/i18n.css`
  provides RTL layout overrides, a local Persian font stack, and language
  selector styling. Financial numbers, prices, percentages, lots, and currencies
  are formatted with Persian digits/percent sign and Unicode LTR isolates
  (`src/ui/formatters.js`), keeping symbols such as `XAUUSD`, `EURUSD`, and
  `BTCUSD` readable in LTR order. Domain/engine messages remain English for
  backward compatibility and are translated only at the UI boundary, with a
  localized generic fallback for unknown messages.
- **Offline-first localization** — the language choice is stored in
  `localStorage` under `trade-command.language` (no IndexedDB schema change) and
  is restored after reload/offline. All localization modules and styles are
  precached by the service worker (`trade-command-shell-v5`).

### Milestone 3.1 limitations

- Localization covers the application UI and app-generated messages. User-entered
  data (account names, instrument source/notes, ledger reasons, symbols) is
  displayed as entered and is never machine-translated.
- Dates and numbers use the browser's built-in `Intl` Persian formatting; the
  calendar remains Gregorian (localized month/day names) rather than the Solar
  Hijri calendar.

---

## Milestone 3 — Flexible Position Calculation Engine

### Implemented

- **One unified position calculator** (`#calculator`) — a single interface where
  every relevant input is visible together: instrument specification, Buy/Sell
  direction, entry price, stop loss, take profit, position size, risk amount,
  risk percentage, risk-to-reward ratio, desired profit, and desired stop
  distance. Enter any subset of known variables; the engine solves every
  missing variable that is mathematically determined by those inputs.
- **Deterministic, UI-independent engine** (`src/calculations/position-engine.js`)
  — pure function `calculatePositionPlan(input)` returning status
  (`ok`, `incomplete`, `invalid`, `unverified`), values, sources
  (`input`/`calculated`/`unavailable`), risk budget, errors, warnings, missing
  inputs, and suggestions. All arithmetic uses exact `BigInt` rationals
  (`src/calculations/decimal.js`); floating point is never used for financial
  values.
- **Required scenarios A–H** — sizing from entry/SL/risk budget; permitted SL
  from entry/volume/risk; profit and max stop from entry/volume/TP; full
  monetary risk/profit/R:R from entry/SL/TP/volume; max size from account risk
  when entry/SL/TP are known; required TP from desired profit; TP from R:R;
  SL from R:R. Over-specified conflicts (mismatched risk amount/percent,
  desired stop distance, desired profit, or R:R) are rejected with field-level
  errors.
- **Instrument specification management** (`#instruments`) — add, edit,
  delete, list, and copy specifications per provider and symbol. Fields:
  provider, symbol, instrument type (`forex`, `metal`, `index`, `crypto`,
  `other`), contract size, tick size, tick value, quote currency, profit
  currency, optional conversion currency + rate, min/max/step volume, price
  precision, source, verification status, and notes. **No specifications are
  seeded or fabricated.** Unverified specs never produce exact calculations;
  copying a spec to another provider always creates it as **Unverified**.
- **Account-integrated risk budget** — the active account's latest
  `closedBalanceCents`, base risk `riskBps`, and optional `riskLimitCents`
  determine the permitted budget. Explicit risk amount or risk percentage
  overrides are capped at the account budget with a warning; the results area
  shows the effective budget and which restriction applied. Floating P/L is
  never used.
- **Exact price/volume handling** — volume is rounded **down** to the volume
  step and capped at max volume (with actual risk recomputed); calculated stop
  distance is floored to price precision so risk stays within budget; calculated
  target distance is ceiled so the target is met or exceeded. Min/max volume,
  rounding, budget, and spec warnings are always shown.
- **Explicit missing/unverified states** — missing entry price, position size,
  stop, or target is explained field by field with a `NON_UNIQUE_SOLUTION`
  warning; missing/unverified/incomplete specs and missing currency conversion
  produce a clear **"Specification required / calculation unverified"** state.
- **Costs disclaimer** — results state that spread, commission, slippage, swap,
  gaps, and execution conditions can change realized results and that the
  displayed potential loss is not a guaranteed maximum loss.

### Position calculation formulas

Let `k = (tickValue ÷ tickSize) × conversionRate` be the account-currency value
of a 1.0 price-unit move for 1.00 lot (profit currency converted explicitly to
the account currency when they differ).

```text
riskAmount     = positionSize × stopDistance × k
potentialProfit= positionSize × targetDistance × k
positionSize   = effectiveRiskBudget ÷ (stopDistance × k)   (from risk budget)
stopDistance   = effectiveRiskBudget ÷ (positionSize × k)   (max permitted stop)
targetDistance = desiredProfit ÷ (positionSize × k)         (from desired profit)
targetDistance = riskReward × stopDistance                  (from R:R)
stopDistance   = targetDistance ÷ riskReward                (from R:R)
riskPercent    = riskAmount ÷ closedBalance × 100
riskReward     = targetDistance ÷ stopDistance
stopPrice      = entry − stopDistance (Buy) | entry + stopDistance (Sell)
targetPrice    = entry + targetDistance (Buy) | entry − targetDistance (Sell)
```

Rounding rules:

- Calculated position size: floor to `volumeStep`, then cap at the largest
  valid step multiple ≤ `maxVolume`; actual risk is recomputed from the rounded
  volume.
- Calculated stop distance: floor to `pricePrecision` decimal places (moves the
  stop closer to entry so risk does not exceed budget).
- Calculated target distance: ceil to `pricePrecision` decimal places (moves
  the target away from entry so desired profit / R:R is met or exceeded).
- Monetary outputs are rounded half-up to cents only for display/storage; exact
  rationals are compared against budgets to decide warnings.

### Warnings and invalid-input handling

- Warnings: `RISK_REQUEST_EXCEEDS_BUDGET`, `RISK_EXCEEDS_BUDGET`,
  `VOLUME_ROUNDED`, `VOLUME_BELOW_MINIMUM`, `VOLUME_ABOVE_MAXIMUM`,
  `VOLUME_CAPPED_AT_MAXIMUM`, `STOP_ROUNDED`, `TARGET_ROUNDED`,
  `RISK_REWARD_ROUNDED`, `PROFIT_DIFFERS_FROM_DESIRED`,
  `NON_UNIQUE_SOLUTION`, plus spec states `MISSING_SPEC`, `UNVERIFIED_SPEC`,
  `INCOMPLETE_SPEC`, `MISSING_CONVERSION`.
- Invalid inputs rejected with field-level errors: non-positive or malformed
  prices/volumes/risk, wrong-side or equal stop/target, price precision
  overflow, volume not aligned to the volume step, conflicting over-specified
  values, calculated stop/target at or below zero, invalid/missing account, and
  missing or wrong-target currency conversion.

---

## Milestone 2.1 — Multi-Account Architecture & Journal Management

### Implemented

- **Independent accounts** — create accounts with a user-defined name, type
  (`Prop`, `Personal`, or `Other`), base currency, initial balance, base risk
  percentage, optional per-trade risk limit, and optional drawdown limit. Every
  account has its own balance, trades, daily statistics, journal summary, and
  ledger. Duplicate account names are rejected case-insensitively.
- **Active account selection** — the active account is persisted in the
  `appState` store and restored on reload. Switching accounts reloads the
  dashboard, journal, risk preview, ledger, and trade form for that account only.
- **First-run account behavior (updated after Milestone 4.1)** — a fresh
  database now starts with **zero accounts** and shows the welcome screen to
  create the first account; no example or default account is seeded in
  production. Existing databases with accounts are never overwritten, and
  legacy **Zora FX** records (for example from older installations or
  migrations) remain preserved. Production source contains no seeding helper;
  legacy migration tests use `tests/helpers/legacy-fixture.js`.
- **Safe account settings editing** — name, account type, currency, base risk,
  risk limit, and drawdown limit can be edited. Initial and closed balances can
  never be edited directly; they change only through trades and ledger events.
- **Account ledger** — an append-only `ledgerEntries` store records:
  - `initial_balance`
  - `trade_pnl` (registration, edit deltas, and deletion reversals)
  - `deposit`
  - `withdrawal` (stored as a negative amount)
  - `adjustment` (manual balance correction with a required reason)
- **Balance reconciliation** — each account's `closedBalanceCents` is kept equal
  to the sum of its ledger entries inside the same readwrite transaction.
  `reconcileAccountLedger()` detects mismatches and can repair the account
  balance from the ledger. Deposits and withdrawals never affect wins, losses,
  win rate, realized P/L, or daily trade statistics. Floating P/L remains
  excluded from closed balance and risk.
- **Dynamic risk limits** — `calculateAccountRisk()` caps the calculated risk by
  the account's positive `riskLimitCents` when configured (0 = no cap).
  `calculateAccountDrawdown()` reports drawdown from the account's high-water
  `peakBalanceCents` against its optional drawdown limit.
- **Journal trade editing and deletion** — edit or delete a trade from the
  journal list with a destructive-action confirmation. Edits preserve the trade
  id, account, registration key, and creation timestamp, apply only the realized
  P/L delta, move daily statistics when the trade date changes, and append a
  ledger adjustment. Deletions reverse the trade's realized P/L, rebuild or
  remove daily stats, and append a reversal ledger entry. Both operations are
  atomic, duplicate-safe, rollback-safe, and reject changes that would make the
  closed balance negative.
- **Strict account isolation** — edit/delete calls reject trade ids belonging to
  another account with `TradeNotFoundError` and leave all records untouched.
- **IndexedDB v1 → v2 migration** — schema version 2 adds `ledgerEntries` and
  `appState` stores without dropping or resetting existing data. A post-open
  data migration normalizes legacy accounts, backfills initial and trade P/L
  ledger entries, adds a reconciling adjustment if a legacy stored balance
  differs from its ledger sum, and sets an active account when missing. The
  migration is idempotent and runs in a single transaction that rolls back on
  failure.
- **UI additions** — topbar account selector, New account and Account settings
  dialogs, account context line in the journal, overview risk/drawdown limit
  fields, balance-event ledger panel, journal Edit/Delete row actions with
  confirmation, and responsive light styling.
- **Milestone 2.1 tests** — multiple account creation and validation, account
  switching and isolation, account-specific risk/drawdown, Zora FX migration,
  deposit/withdrawal/adjustment accounting, reconciliation and repair, trade
  editing/deletion, cross-account protection, injected-write rollback, and
  journal statistics after edits/deletions.

### Current limitations

- Account deletion/archiving is not implemented. Accounts can be renamed,
  reconfigured, and switched, but existing ledger history is retained.
- Changing an account's base currency changes its display currency only; stored
  integer minor units are not converted.
- Accounts are independent; there is no consolidated cross-account reporting.
- CSV files are export-only; CSV import is not implemented (JSON backup/restore
  is available in Milestone 4).
- Position size/lot calculator, broker connectivity, automated trading, and live
  market data remain out of scope.

---

## Milestone 2 — Trade Registration & Journal

### Implemented

- **Trade registration form** — fast responsive entry for symbol, Buy/Sell
  direction, entry price, stop loss, take profit, risk amount, realized P/L,
  Win/Loss/Breakeven result, and trade date. Validates required fields, decimal
  precision, result/P-L consistency, and stop-loss/take-profit sides of entry.
  No position size, lot size, or contract specification is inferred.
- **Atomic trade persistence** — one IndexedDB readwrite transaction re-reads
  the latest account balance, adds the trade, updates `closedBalanceCents` by
  realized P/L only, updates the trade day's `dailyStats` record, and appends a
  ledger entry. Any validation, duplicate, or write failure rolls back every
  change.
- **Duplicate submission prevention** — the form disables while saving, and the
  trade store's unique `registrationKey` index rejects repeated submissions.
- **Trade journal** — reverse chronological list showing symbol, Buy/Sell,
  result, realized P/L, and date, plus statistics: total trades, wins/losses,
  win rate, total realized P/L, and current consecutive loss streak.
- **Dynamic risk integration** — the journal and overview both recalculate the
  next-trade risk from the latest closed balance (for example `$1,000` → `$5.00`,
  `$980` → `$4.90`).
- **Milestone 2 tests** — trade validation, atomic balance updates, profit and
  loss handling, duplicate rejection, rollback consistency, journal statistics,
  reload persistence, and dynamic risk after trades.

### Deliberately deferred to later milestones

- Position size / lot calculator and contract-specification management.
- JSON export/import UI and conflict handling.
- Psychology/discipline rule engine (folder and scope note only).
- Broker integration, automated trading, and live market data.

---

## Milestone 1 — Foundation

### Implemented

- **Responsive app shell and dashboard** — light visual theme, desktop sidebar,
  tablet/mobile navigation, accessible focus states, reduced-motion support,
  loading skeletons, and a clear local-storage error state.
- **Initial account configuration (superseded)** — the original Milestone 1
  build seeded a **Zora FX** (`Two-Step Classic`, USD 1,000, 0.5% base risk)
  account on a fresh install. That production seeding was later removed: fresh
  installs now start empty with a first-account welcome screen, while existing
  legacy Zora FX data is preserved.
- **IndexedDB foundation** — original schema v1 object stores for accounts,
  trades, instrument specifications, and daily statistics; seed logic never
  overwrote an existing account.
- **Dynamic risk engine** — integer-cent and basis-point math; risk is derived
  only from the latest closed-trade balance (`closedBalanceCents`), never from
  `initialBalanceCents` or formatted display values.
- **Journal read-side summary** — overall totals, realized P/L, win/loss counts,
  and current consecutive win/loss streak from closed trades.
- **PWA foundation** — web app manifest, generated icons, service-worker
  precache of the complete app shell, and honest offline-readiness status.
- **Automated tests** — Node.js built-in test runner (`node:test`).

---

## Requirements

- **Windows 10/11** (PowerShell commands below).
- **Node.js 20.11 or newer** — verified on Node.js `v26.13.1`.
- A modern browser with **ES modules, IndexedDB, and service workers**
  (current Chrome, Edge, Firefox, or Safari).
- **No npm install is required** — the project has zero runtime dependencies.

---

## Run on Windows

Open PowerShell:

```powershell
cd trade-command
node scripts/serve.mjs
```

Open **http://localhost:4173** in your browser. Press `Ctrl+C` to stop the
server.

Useful alternatives:

```powershell
# Run the full test suite
node --test

# Run with npm (use npm.cmd if PowerShell blocks npm.ps1 script execution)
npm.cmd start
npm.cmd test

# Use a different port
$env:PORT = "4174"; node scripts/serve.mjs

# Verify a static-host subpath locally (opens at http://localhost:4173/trade-command/)
$env:BASE_PATH = "/trade-command"; node scripts/serve.mjs

# Regenerate PWA icons (only needed if you change scripts/generate-icons.mjs)
node scripts/generate-icons.mjs
```

### Install on Android or iOS (no APK/IPA)

Public HTTPS app: **https://reeza7584.github.io/trade-command/**.

- **Android (Chrome):** open the app once from HTTPS or localhost, then use
  Chrome's menu → **Install app** / **Add to Home screen** (or the in-app
  **Install & offline help** dialog → **Install app** when Chrome offers the
  prompt).
- **iPhone/iPad (Safari):** open from HTTPS, tap **Share → Add to Home Screen
  → Add**. Safari does not expose an install prompt; the in-app help dialog
  explains these steps in English and Persian.
- No Capacitor, native wrapper, APK, IPA, or macOS/Xcode build is required.
  Installability requires a secure context (HTTPS or localhost) and one online
  load; local storage stays on the device and per browser profile/origin.

> **PowerShell note:** if you see `npm.ps1 cannot be loaded because running
> scripts is disabled`, use `node ...` directly or `npm.cmd ...` as shown above.

### Why a local server?

ES modules, service workers, and installable PWAs do not run from `file://`.
The included `scripts/serve.mjs` is a small zero-dependency static server with
path-traversal protection, correct MIME types, and no-store dev headers.

Service workers require a secure context: **http://localhost** and HTTPS work.
If you open the app from another device over a plain-HTTP LAN address, the
dashboard still works, but offline caching/PWA installation will not activate.

---

## Verify the offline PWA behavior

1. Open **https://reeza7584.github.io/trade-command/** (or
   **http://localhost:4173** locally) and wait for the status chip to read
   **Offline ready**.
2. Open browser DevTools → **Application**:
   - **Service Workers** shows `sw.js` as activated.
   - **Cache Storage** contains `trade-command-shell-v11` with the app shell.
3. In DevTools → **Network**, select **Offline** (or stop the Node server), then
   reload. The dashboard must still load from cache, show your IndexedDB data,
   and display **Offline · working locally**.
4. Return online; the chip returns to **Offline ready** without a reload.

The server is needed for the first load, PWA installation/cache population, and
delivering updates. Once the app reports **Offline ready** (and optionally
installed), you can stop the dev server and keep using it offline with local data.

> **Update note:** the app checks for a new `sw.js` on startup, when returning
> online, when becoming visible, and every 15 minutes (`updateViaCache: 'none'`).
> A new service worker skips waiting and takes control, the page reloads once
> into the new shell, and old `trade-command-shell-*` caches are removed without
> touching IndexedDB or localStorage. When changing app shell files, bump
> `CACHE_NAME` in `sw.js` (currently `trade-command-shell-v11`); the asset test
> checks that `PRECACHE_PATHS` covers the entire module graph.

---

## Project structure

```text
trade-command/
├── index.html                    # App shell, dashboard, journal, calculator, instruments, dialogs
├── manifest.webmanifest          # Installable PWA metadata
├── sw.js                         # Offline app-shell service worker (cache v11)
├── package.json                  # Scripts only; no dependencies
├── .gitignore
├── README.md
├── assets/
│   └── icons/
│       ├── icon.svg              # Favicon / vector mark
│       ├── icon-180.png          # Apple touch icon
│       ├── icon-192.png
│       ├── icon-512.png
│       └── icon-maskable-512.png
├── scripts/
│   ├── serve.mjs                 # Zero-dependency local static server (supports BASE_PATH)
│   └── generate-icons.mjs        # Pure-Node PNG/ICO icon generator
├── styles/
│   ├── tokens.css                # Design tokens (colors, spacing, type)
│   ├── base.css                  # Reset, accessibility, reduced motion
│   ├── shell.css                 # App shell, sidebar/topbar, responsive nav
│   ├── dashboard.css             # Cards, stats, panels, skeletons, breakpoints
│   ├── journal.css               # Trade form, journal stats/list, responsive layout
│   ├── accounts.css              # Account controls, dialog, trade actions, ledger
│   ├── calculator.css            # Unified calculator inputs, results, risk states
│   ├── backup.css                # Backup, restore, and CSV export section
│   ├── daily-loss.css            # Daily loss guard banners and locked submit style
│   ├── welcome.css               # Empty first-run welcome screen
│   ├── i18n.css                  # RTL layout, Persian typography, language selector
│   ├── instruments.css           # Specification list, dialogs, form layout
│   └── mobile.css                # Safe areas, touch targets, keyboard viewport, mobile PWA
├── src/
│   ├── main.js                   # Entry point
│   ├── app/
│   │   ├── app.js                # Bootstrap, routing, active-account loading, wiring
│   │   ├── install.js            # Install prompt, platform/standalone detection
│   │   ├── viewport.js           # Visual-viewport CSS variables
│   │   ├── pwa.js                # Service-worker registration + status
│   │   └── version.js            # Application version recorded in backups
│   ├── calculations/
│   │   ├── errors.js             # ValidationError
│   │   ├── decimal.js            # Exact BigInt rational/decimal arithmetic
│   │   ├── money.js              # Exact decimal-string → cents / bps parsing
│   │   ├── position-engine.js    # Flexible position/sizing solver + warnings
│   │   └── risk-engine.js        # Dynamic risk, risk cap, drawdown calculation
│   ├── domain/
│   │   ├── account.js            # Account types, validation, defaults, id helpers
│   │   ├── daily-loss.js         # Derived per-account two-loss daily guard + lock error
│   │   ├── dates.js              # Local YYYY-MM-DD day keys
│   │   ├── instrument.js         # Instrument spec validation/normalization/ids
│   │   ├── ledger.js             # Ledger entry/event validation + id helpers
│   │   └── trade.js              # Trade validation, normalization, id helpers
│   ├── backup/
│   │   ├── values.js             # Exact cent/decimal and sort helpers
│   │   ├── backup-format.js      # Envelope creation, strict validation, parsing, filename
│   │   └── csv.js                # Trades/ledger/summary CSV builders, BOM + escaping
│   ├── db/
│   │   ├── schema.js             # DB name/version, stores, indexes, schema upgrade
│   │   ├── transaction.js        # Transaction/request helpers + database errors
│   │   ├── idb.js                # IndexedDB open + post-open data migration
│   │   ├── migrations.js         # Idempotent v1 → v2 account/ledger backfill
│   │   ├── accounts.js           # Account CRUD, active selection, seed helper
│   │   ├── trades.js             # Atomic register/edit/delete + account isolation
│   │   ├── ledger.js             # Balance events, ledger reads, reconciliation
│   │   ├── instruments.js        # Instrument CRUD, provider/symbol uniqueness, copy-unverified
│   │   ├── daily-stats.js        # Daily-stat reads, recompute and delta helpers
│   │   └── backup.js             # Full-snapshot backup and atomic restore transaction
│   ├── i18n/
│   │   ├── index.js              # Language state, t(), static/runtime translation, RTL/LTR
│   │   ├── en.js                 # English dictionary (source keys)
│   │   ├── fa.js                 # Persian dictionary (exact key parity)
│   │   ├── static-fa.js          # Static index.html string translations
│   │   └── runtime-fa.js         # Domain/engine runtime message translations
│   ├── journal/
│   │   └── trade-stats.js        # Realized P/L, win rate, counts, streaks
│   ├── psychology/
│   │   └── README.md             # Planned psychology-rule scope
│   └── ui/
│       ├── formatters.js         # Locale-aware currency/percent/date/LTR formatting
│       ├── risk-visual.js        # Pure risk visual state/excessive-field derivation
│       ├── trade-list.js         # Shared safe DOM trade row/list rendering
│       ├── daily-loss-view.js    # Shared daily loss guard banner renderer
│       ├── dashboard-view.js     # Dashboard rendering incl. limits
│       ├── journal-view.js       # Journal stats/list, trade form, edit/delete actions
│       ├── calculator-view.js    # Unified calculator form + results rendering
│       ├── instrument-view.js    # Spec list + add/edit/copy/delete dialogs
│       ├── account-view.js       # Account selector + create/settings dialog
│       ├── ledger-view.js        # Ledger event form + entry list
│       ├── backup-view.js        # Backup/download/restore/CSV UI controller
│       ├── welcome-view.js       # Empty first-run welcome screen
│       ├── install-help-view.js  # Bilingual install & offline help dialog
│       └── download.js           # Local Blob download trigger
└── tests/
    ├── helpers/fake-indexeddb.js # In-memory IndexedDB test double
    ├── helpers/milestone21.js    # Shared Milestone 2.1 test fixtures
    ├── helpers/milestone3.js     # Milestone 3 account/instrument fixtures
    ├── helpers/milestone4.js     # Multi-account/special-text backup fixtures
    ├── mobile-pwa.test.js        # Mobile metadata, install help/prompt, viewport helper
    ├── empty-first-run.test.js   # Empty database/welcome/first-account behavior
    ├── daily-loss-lock.test.js   # Derived daily losses, atomic lock rejection, unlock, UI text
    ├── backup-restore.test.js    # Full export, round-trip, invalid data, atomic rollback
    ├── csv-export.test.js        # CSV BOM, escaping, scopes, stored vs calculated columns
    ├── risk-visual.test.js       # Risk states, red flags, account switching, warnings
    ├── i18n.test.js              # Dictionary parity, RTL/LTR, persistence, formatting
    ├── account-risk-settings.test.js # Explicit risk, per-account budgets, preservation
    ├── position-engine.test.js   # Flexible solver, scenarios, warnings, precision
    ├── instruments.test.js       # Spec validation, CRUD, uniqueness, copy-unverified
    ├── decimal.test.js           # Exact rational arithmetic and step rounding
    ├── risk-engine.test.js       # Required risk-engine coverage
    ├── money.test.js             # Parsing/precision edge cases
    ├── trade-validation.test.js  # Trade entry validation and normalization
    ├── trade-registration.test.js# Atomic writes, duplicates, rollback, reload
    ├── trade-edit-delete.test.js # Edit/delete accounting, isolation, rollback
    ├── multi-account.test.js     # Accounts, switching, isolation, limits, rollback
    ├── ledger.test.js            # Deposits/withdrawals/adjustments, reconciliation
    ├── migration.test.js         # v1 → v2 data preservation and backfill
    ├── journal-stats.test.js     # Journal totals, win rate, loss streak
    ├── trade-stats.test.js       # Totals + consecutive loss tracking
    ├── schema.test.js            # IndexedDB v3 schema shape
    └── pwa-assets.test.js        # Precache completeness, update lifecycle, PNG/ICO validity
```

Latest automated run: **174 tests passed, 0 failed, 0 skipped**.

---

## Dynamic risk engine

All monetary values are stored as **integer minor units** and risk is stored as
**integer basis points** (1% = 100 bps; 0.5% = 50 bps).

```js
import {
  calculateRisk,
  calculateAccountRisk,
  calculateAccountDrawdown,
} from './src/calculations/risk-engine.js';

calculateRisk({ balanceCents: 98_000, riskBps: 50 });
// => { balanceCents: 98000, riskBps: 50, riskCents: 490 }

calculateAccountRisk(account);
// uses account.closedBalanceCents, riskBps, and optional riskLimitCents cap
calculateAccountDrawdown(account);
// uses peakBalanceCents, closedBalanceCents, and optional drawdownLimitCents
```

Formula:

```text
riskCents = roundHalfUp((balanceCents × riskBps) / 10000)
```

- Uses `BigInt` for the multiplication and integer division (no float math).
- Rounds **half-up to the nearest cent** when the result contains a fractional
  cent.
- Required examples:
  - `1000.00 USD` at `0.50%` → **5.00 USD** (`500` cents)
  - `980.00 USD` at `0.50%` → **4.90 USD** (`490` cents)
  - `1500.00 USD` at `0.50%` → **7.50 USD** (`750` cents)
- `closedBalanceCents` is the **latest closed-trade balance**. `initialBalanceCents`
  is shown for reference only and is ignored by `calculateAccountRisk`.
- If an account has a positive `riskLimitCents`, the calculated risk is capped
  at that limit (`limitApplied: true`). `0` means no cap.
- Drawdown is measured from `peakBalanceCents` (the account high-water balance)
  to `closedBalanceCents`. `drawdownLimitCents = 0` means no limit configured.
- Floating P/L is not stored, tracked, or used in risk calculations.
- Formatting helpers (`src/ui/formatters.js`) are display-only and are never
  used as calculation inputs.

Invalid amounts, risk percentages, trade records, or account fields throw a
`ValidationError` with a `field` property.

---

## Local data model (IndexedDB)

Database: **`trade-command`**, version **`3`**.

| Store | Key path | Indexes | Notes |
| --- | --- | --- | --- |
| `accounts` | `id` | — | One record per account. `primary` = seeded Zora FX example. Balances update atomically with trades and ledger events. |
| `trades` | `id` | `byAccountClosedAt [accountId, closedAt]`, unique `byRegistrationKey` | Completed trades scoped to one `accountId`; written atomically with balance, daily stats, and ledger. |
| `instruments` | `id` | `bySymbol`, unique `byProviderSymbol [provider, symbol]` | **No seeded specifications.** Contract data must be explicitly supplied and verified later. |
| `dailyStats` | `[accountId, date]` | `byDate` | Per-account local calendar day `YYYY-MM-DD`; rebuilt from that account's trades after register/edit/delete. |
| `ledgerEntries` | `id` | `byAccountOccurredAt [accountId, occurredAt]`, `byTradeId` | Append-only balance events. |
| `appState` | `key` | — | Stores `schemaDataVersion` and persisted `activeAccountId`. |

Account record shape:

```js
{
  id: 'primary',                 // or generated account-… id
  name: 'Zora FX',
  type: 'Two-Step Classic',      // legacy seeded label; new accounts use accountType
  accountType: 'Prop',           // 'Prop' | 'Personal' | 'Other'
  currency: 'USD',               // 3-letter code
  initialBalanceCents: 100000,
  closedBalanceCents: 100000,
  peakBalanceCents: 100000,
  riskBps: 50,                   // 0.50%
  riskLimitCents: 0,             // 0 = no per-trade risk cap
  drawdownLimitCents: 0,         // 0 = no drawdown limit
  createdAt: '<ISO timestamp>',
  updatedAt: '<ISO timestamp>'
}
```

> **Daily loss lock (Milestone 4.1):** the two-loss daily guard is derived on
> demand from persisted `trades` for the active `accountId` and local
> `YYYY-MM-DD` day. It is not stored as a counter, so there is no schema or data
> version change and the lock can never drift from edits, deletions, date
> changes, reloads, restores, or account switches.

Trade record shape:

```js
{
  id: 'trade-…',
  accountId: 'primary',
  registrationKey: '<unique submission key>',
  symbol: 'EUR/USD',
  direction: 'buy',            // 'buy' | 'sell'
  entryPrice: '1.0850',        // exact decimal string
  stopLoss: '1.0800',
  takeProfit: '1.0950',
  riskAmountCents: 500,
  netPnlCents: -2000,          // realized P/L in integer cents
  result: 'loss',              // 'win' | 'loss' | 'breakeven'
  tradeDate: '2026-12-22',     // local YYYY-MM-DD
  closedAt: '2026-12-22T00:00:00.000Z',
  createdAt: '<ISO timestamp>',
  updatedAt: '<ISO timestamp>' // present after an edit
}
```

Ledger entry shape:

```js
{
  id: 'ledger-…',
  accountId: 'primary',
  type: 'initial_balance' | 'trade_pnl' | 'deposit' | 'withdrawal' | 'adjustment',
  amountCents: 5000,             // signed; withdrawals are negative
  balanceAfterCents: 105000,
  occurredAt: '<ISO timestamp>',
  createdAt: '<ISO timestamp>',
  tradeId: 'trade-…',            // trade_pnl entries only
  tradeDate: '2026-12-22',       // trade_pnl entries only
  operation: 'register' | 'edit' | 'delete', // trade_pnl entries only
  reason: 'Optional or required adjustment reason'
}
```

### Atomic operations

- `registerTrade()` validates input, re-reads the account inside one readwrite
  transaction, checks the unique registration key, derives the account's daily
  loss state for the active local day from that account's stored trades, and
  rejects same-day/future registrations with `DailyTradeLockError` once two
  losing trades are recorded for that day (backdated completed trades before the
  active day remain recordable). It then adds the trade, updates
  `closedBalanceCents += netPnlCents`, rebuilds that day's `dailyStats`, and
  appends a `trade_pnl` ledger entry. Any failure aborts the transaction.
- `editTrade()` re-reads the trade and account in one transaction, rejects
  trades owned by another account, validates the replacement fields, applies
  only the realized P/L delta to balance/ledger, rebuilds affected daily stats
  (including both dates when the trade date changes), and preserves the trade
  id, account id, registration key, and creation timestamp. Repeating an
  identical edit is idempotent.
- `deleteTrade()` re-reads the trade and account in one transaction, rejects
  cross-account ids, reverses realized P/L on balance/ledger, rebuilds or
  removes daily stats, and deletes the trade.
- `recordBalanceEvent()` appends a deposit, withdrawal, or reasoned adjustment
  and updates `closedBalanceCents` in one transaction. Withdrawals and negative
  adjustments that would make the closed balance negative are rejected.
- `reconcileAccountLedger()` verifies `closedBalanceCents` equals the ledger sum;
  with `{ repair: true }` it restores the account balance from the ledger.
- Win rate is `wins ÷ all closed trades` (breakeven trades included in total
  trades); the current loss streak counts trailing losses only.

### Schema and data migration (v1/v2 → v3)

- `upgradeSchema(db, oldVersion)` upgrades to schema v3: v1 installs all stores
  and indexes; v2 → v3 replaces the instruments `bySymbol` index with the
  non-unique `bySymbol` plus unique `byProviderSymbol [provider, symbol]`
  index. Existing stores and records are untouched.
- After opening, `migrateDatabaseData(db)` runs one readwrite transaction:
  1. Normalizes legacy account records with `accountType`, `peakBalanceCents`,
     `riskLimitCents`, and `drawdownLimitCents`.
  2. Backfills the `initial_balance` entry and one `trade_pnl` entry per
     existing trade when that account has no ledger entries yet.
  3. Adds a `Migrated legacy balance` adjustment only when the legacy stored
     closed balance differs from initial balance plus trade P/L.
  4. Persists `activeAccountId` when missing, preferring the legacy `primary`
     account, without creating Zora FX if another account exists.
  5. Writes `schemaDataVersion = 2` to make future runs idempotent.
- If any migration write fails, the transaction aborts and the original v1
  records remain intact; opening again retries the migration.

> **Backup/restore (Milestone 4):** JSON backup and atomic full-replacement
> restore are implemented in `src/backup/backup-format.js` and
> `src/db/backup.js`; no schema change was needed. CSV export is available
> alongside the backup controls on the Overview dashboard.

---

## Testing

```powershell
node --test
```

Latest run: **174 tests passed, 0 failed, 0 skipped**.

Coverage includes:

- Milestone 5.1 mobile PWA: viewport/Apple/mobile metadata and relative
  subpath-safe URLs, mobile CSS safe areas/touch targets/keyboard viewport/RTL,
  install-help markup and Android/iOS/offline guidance, Android/iPhone/iPad/
  desktop platform detection, standalone/iOS standalone detection,
  `beforeinstallprompt` capture and single-use prompt outcomes, `appinstalled`
  and media-change tracking, and visual-viewport CSS variable/listener cleanup.
- PWA update lifecycle: precache uses cache-reloading requests, new workers
  skip waiting/claim clients, message-triggered activation, old shell cache
  removal, `updateViaCache: 'none'`, explicit update checks and one-time reload
  on controller change, with no IndexedDB deletion.
- Post-4.1 calculator risk-status fix: minimum-volume risk exceeding budget
  (`TRADE NOT ALLOWED`, required reason/explanation/metrics, no green status),
  minimum-volume risk exactly equal to and below budget (green
  `WITHIN BUDGET`), manually entered excessive volume (red excessive-risk
  warning with actual loss/risk percentage), automatically calculated zero
  volume (never green), and Persian localization of the new state.
- Milestone 4.1: derived daily-loss counting (zero/one/two losses, non-consecutive
  losses separated by wins and breakeven trades, breakeven ignored, wins never
  resets, legacy `closedAt` fallback, negative stored P/L required), exact
  English/Persian warning and lock strings and banner states, independent
  per-account counters and account switching, same-day/future registration
  rejection inside `registerTrade` with atomic no-write rollback and duplicate
  preservation, backdated historical completed-trade allowance while locked,
  editing/deleting/date changes while locked recalculating the lock immediately,
  persistence across database reopen and backup restore, next-local-day unlock,
  and service-worker precache coverage of the new guard module/styles.
- Milestone 4: complete JSON backup containing all accounts (including
  non-active accounts), per-account risk settings/limits, trades, ledger
  entries, daily statistics, instruments with verification metadata, app state,
  persisted language preference, version metadata, special/Persian characters,
  and exact numeric/price fields; deterministic filenames; successful full
  round-trip restore that removes pre-existing data; single-account backup
  restore without invented records; rejection (with no data changes) of invalid
  JSON, empty files, non-object JSON, missing/empty envelope fields, unsupported
  format/schema/data versions, unsupported language values, missing stores,
  missing accounts, duplicate account IDs/names, duplicate trade IDs/registration
  keys, duplicate instrument IDs/provider-symbol pairs, duplicate ledger IDs,
  duplicate daily-stat and app-state keys, broken account/trade/app-state
  references, trades inconsistent with result/P-L, invalid daily statistics,
  missing/positive withdrawal/invalid initial ledger entries, ledger entries
  that do not reconcile with closed balances, missing initial/active records;
  and atomic rollback of an injected mid-restore write failure after stores were
  cleared. CSV tests cover BOM, CRLF, RFC-4180 quoting for commas/quotes/newlines,
  Persian and quoted fields, fixed `stored_`/`calculated_` column headers, exact
  money/risk formatting, active-account vs all-account scopes for trades, ledger,
  and account summary, calculated vs stored balance mismatch reporting, empty
  selections, filenames, and unknown account/kind errors.
- Milestone 3.1: account-specific base risk percentages (including explicit
  risk entry, per-account independence, editing one account without affecting
  others, closed-balance-based budgets, account switching, and preservation of
  existing settings/trades on reopen), risk visual states for within-budget,
  exceeds-budget, additional-restriction, unavailable, and unverified plans,
  excessive-field highlighting flags, warning updates after input changes,
  Persian labels/messages, English/Persian dictionary key parity, static HTML
  translation coverage, runtime message translation with localized fallback,
  language persistence via `localStorage`, RTL/LTR document switching,
  mixed-direction financial formatting and LTR isolation, static shell
  translation with dynamic-content preservation, and offline precache coverage.
- Milestone 3: long/short scenarios A–H, position sizing from risk budget,
  stop loss from entry/volume/risk, take profit from desired profit and R:R,
  SL from R:R, risk/profit/R:R calculations, volume-step rounding down,
  min/max volume warnings and capping, price-precision stop/target rounding,
  missing/unverified/incomplete specs, required currency conversion and
  wrong-currency rejection, invalid input combinations and over-specified
  conflicts, insufficient information (`NON_UNIQUE_SOLUTION`), account-specific
  dynamic risk budgets and caps, account switching, and exact rational
  arithmetic/rounding edge cases. Instrument spec CRUD, provider+symbol
  uniqueness, validation with no defaults, copy-as-unverified, atomic rollback,
  and empty initial spec store. Decimal exact arithmetic and step flooring.

- Dynamic risk at `1000`, `980`, `1500` USD and other balances, risk caps,
  drawdown calculations, and account-specific limits.
- Ignoring `initialBalanceCents`; using `closedBalanceCents` only.
- Recalculation after sequential balance changes and after edits/deletions.
- Half-up cent rounding and large safe-integer balances.
- Invalid inputs for balances, risk rates, account records, and amounts.
- Exact decimal-string parsing for money and percentage inputs.
- Balance/seed configuration for Zora FX.
- Multiple account creation, validation, duplicate-name rejection, active
  account persistence, and account switching isolation.
- Account creation rollback on injected account/ledger write failures.
- Ledger deposits, withdrawals, and reasoned adjustments; exclusion from trade
  stats; account scoping; validation; rollback; reconciliation and repair.
- Schema v3 stores/indexes plus v1/v2 → v3 data migration preserving Zora FX,
  trades, and daily stats, idempotent re-open, reconciling adjustments,
  non-Zora legacy accounts, and rollback on migration failure.
- Trade form validation: required fields, decimal precision, result/P-L
  consistency, stop-loss/take-profit sides, and calendar dates.
- Atomic trade registration: profit/loss/breakeven balance updates, daily stats,
  duplicate registration rejection, injected-write rollback, negative-balance
  rejection, and reload persistence.
- Trade editing and deletion: identity preservation, P/L deltas, date moves,
  daily-stat rebuild/removal, breakeven deletion, ledger reconciliation,
  journal stats refresh, negative-balance rejection, cross-account protection,
  and injected-write rollback.
- Journal statistics: totals, wins/losses/breakeven, win rate, realized P/L,
  and current consecutive loss streak.
- IndexedDB schema stores/indexes and PWA precache completeness.

Browser verification performed manually with Chrome DevTools Protocol:

- Fresh install seeds one Zora FX account in IndexedDB (schema v3) and shows
  `$1,000.00` closed balance, `0.50%` base risk, `$5.00` risk per trade, and one
  initial ledger entry.
- Creating a `Personal` EUR account with a `15.00` risk limit shows `€2,000.00`
  balance, `€15.00` capped risk, and its own single-entry ledger; switching back
  to Zora FX restores its independent values.
- Registering, editing, and deleting a journal trade updates balance, ledger,
  journal stats, and daily stats; deleting removes the empty daily-stat record.
- Depositing `100.00` and withdrawing `25.00` updates the closed balance and
  ledger without changing wins, losses, or realized trade P/L.
- After all operations, both accounts' stored `closedBalanceCents` values equal
  their ledger sums, and no trades or daily stats remain for the deleted trade.
- Layout checked at 1440, 1180, 768, 390, and 360 px with no horizontal overflow.
- Milestone 3 browser verification (Chrome DevTools Protocol): empty instrument
  store; add verified EURUSD specification; calculator sizes `0.01` lots from
  `1.0850` entry / `1.0800` SL / `1.0950` TP with `$5.00` risk, `$10.00` profit,
  and `1 : 2.00` R:R; reset clears inputs while keeping the selected spec; copy
  to another provider creates an Unverified spec; selecting the unverified spec
  shows the "Specification required / calculation unverified" banner; wrong-side
  stop loss shows a field error and invalid status; no console errors or
  uncaught exceptions.
- Milestone 3.1 browser verification (Chrome DevTools Protocol, desktop and
  375×812 mobile): English LTR default; verified EURUSD spec and risk states
  `WITHIN BUDGET` → `EXCEEDS ACCOUNT RISK BUDGET` (red banner above results,
  red potential loss/risk %, `⚠ Excessive risk` flags, excess `$20.00`) →
  `WITHIN BUDGET` → `CALCULATION UNAVAILABLE` → `SPECIFICATION UNVERIFIED`;
  new-account risk field starts empty; creating a `0.25%` account changes the
  budget to `$2.50` and flips a `$5.00` loss to excessive, while switching back
  to Zora FX (`0.50%`, `$5.00`) restores within-budget; editing account risk to
  `1.00%` immediately updates the budget to `$10.00`; a `2.00%` account with a
  `$3.00` risk limit shows `EXCEEDS ADDITIONAL ACCOUNT RESTRICTIONS`; switching
  to Persian sets `lang="fa"`/`dir="rtl"`, localizes navigation, labels, risk
  banner/messages and financial formatting, preserves all accounts/instruments
  and risk state, stores `fa` in `localStorage`, and shows no untranslated
  English UI text; reload and offline reload keep Persian RTL and local data;
  mobile Persian and English have no horizontal overflow and the risk banner
  fits the viewport; desktop has no horizontal overflow; zero console errors or
  exceptions.
- Milestone 4 browser verification (Chrome DevTools Protocol, 1440/1180/1024
  desktop and 390/360 mobile, English and Persian): seeded two accounts with
  independent risk settings (Zora FX USD `0.50%` and a Persian-named EUR `1.50%`
  account), three trades, nine ledger entries including quoted/comma/newline
  Persian text, two instrument specifications (verified and unverified), and
  daily statistics. Downloading the JSON backup produced
  `trade-command-backup-<local date>.json` containing all stores, both accounts,
  exact values, preferences, and version metadata. Active-account and
  all-accounts CSV downloads produced the expected row counts (trades 2/3,
  ledger 6/9, summary 1/2); every file began with the UTF-8 BOM bytes, used
  `stored_`/`calculated_` headers, and round-tripped quoted multiline Persian
  text. Adding a temporary `500.00` deposit after the backup raised the closed
  balance to `$1,562.00`; invalid JSON, unsupported version, missing store,
  duplicate account ID, and broken ledger balance files were rejected with
  localized error messages and left all data unchanged; the valid file opened
  the full-replacement confirmation (8 summary rows) and Cancel left data
  unchanged; confirming restored the `$1,062.00` balance, removed the temporary
  ledger entry, and refreshed account/selector/dashboard state. Downloading a
  Persian backup and restoring it from English switched `lang="fa"`/`dir="rtl"`,
  persisted `fa`, re-rendered static and dynamic UI (including the custom backup
  file picker), and showed the Persian success status. Mobile downloads worked
  for JSON and all-accounts CSV; the restore confirmation fit the viewport in
  both languages, buttons were visible/touch-sized, backup cards were a single
  column, all tested widths had zero horizontal overflow, and there were zero
  console errors/exceptions and no sensitive data logged to the console.
- Milestone 4.1 browser verification (Chrome DevTools Protocol, 1440 desktop and
  390/360 mobile, English and Persian): fresh/clear `0 / 2` state; first loss
  shows amber `Daily losses: 1 / 2 — Trading allowed.` on dashboard, journal, and
  calculator with submission still enabled; wins between losses do not reset the
  count; second loss shows the red `DAILY TRADING LOCK ACTIVE` banner with the
  exact required message on all three views and disables the trade submit button
  (distinct not-allowed style). Forced form submission and direct
  `registerTrade()` calls were rejected with `DAILY_TRADE_LOCK` and left trades
  and balance untouched. While locked, editing a winning trade and deleting a
  winning trade succeeded and kept the lock; selecting yesterday showed the
  historical note, enabled the form, and saved the backdated trade while today's
  lock stayed active; editing a loss to a win unlocked to `1 / 2`; a new loss
  re-locked; deleting a loss unlocked; a replacement loss re-locked. Reloading
  preserved the lock and persisted data. Creating/switching to a second EUR
  account showed an independent `0 / 2` state and `1 / 2` warning after one loss,
  while switching back restored the primary lock immediately. Persian switched
  `lang="fa"`/`dir="rtl"`, showed the exact required lock title/body and Persian
  warning/digits on all views, and had no overflow at 1440, 390, or 360 px. A
  timezone shift to the next local day unlocked to `0 / 2` and accepted a new
  registration; returning to the locked day restored the lock and rejection.
  Offline reload from the `trade-command-shell-v7` cache kept the lock, rejected
  new registration, and allowed a backdated entry. Zero console
  errors/exceptions and no sensitive data logged.
- Post-4.1 calculator risk-status browser verification (Chrome DevTools
  Protocol, 1440 desktop and 390 px mobile, English and Persian; artifacts in
  `%TEMP%\opencode\verify41fix.mjs`,
  `verify41fix-result.json`, `shot41fix-*.png`): the observed XAUUSD scenario
  (`$1,000`, `0.5%`, entry `3600`, stop `3594`, min `0.01`) showed red
  `TRADE NOT ALLOWED` with `0.01 lots`, `$6.00` minimum loss, `0.60%` minimum
  risk, `$5.00 (0.50%)` permitted risk, required reason/explanation, and no
  `WITHIN BUDGET` text. Equal-budget (`3595`) and below-budget (`3596`) setups
  stayed green `WITHIN BUDGET`; manual `0.02` lots showed red excessive risk
  with `$10.00` / `1.00%`; Persian localization and mobile layout had zero
  horizontal overflow and zero console events.
- Final production-readiness browser audit (Chrome DevTools Protocol, isolated
  sequential runs): all existing calculator, account/risk, instrument,
  localization/RTL, trade registration/edit/delete, daily lock, backup/restore,
  CSV, mobile/desktop and offline flows passed; ledger deposit/withdrawal UI
  updated balance and ledger correctly; manifest/PWA metadata validated; served
  update from shell v9 to v10 was detected automatically without manual cache
  deletion, reloaded to the new build, removed the old cache, preserved exact
  IndexedDB/localStorage snapshots, and loaded offline after the Node server was
  stopped, including after closing and relaunching Chrome with the same
  profile while the server stayed stopped. Artifacts:
  `%TEMP%\opencode\verify-final-pwa-result.json`.

---

## Safety and integrity rules

- **Never executes trades** and never connects to a broker or external API.
- **Never claims to block broker orders** — it is a planning and recording aid.
- **No fabricated live prices or contract specifications.** No instruments are
  seeded; specifications are entered by the user with a source and verification
  status.
- Position calculations use exact rational arithmetic and are independent of
  the UI; unverified or incomplete specifications never produce exact results.
- Execution costs (spread, commission, slippage, swap, gaps) are excluded from
  planned risk/profit and are disclosed in the calculator.
- Deterministic, integer-based risk calculations.
- Closed balance is kept separate from floating P/L.
- Every trade, daily statistic, journal entry, and ledger entry belongs to
  exactly one account; switching accounts never mixes data.
- Account balances change only through trades and ledger events, never through
  direct settings edits.
- Local-only storage; no analytics, CDNs, remote fonts, or network requests
  beyond same-origin app assets.
- Backup restore is always full replacement: invalid or unsupported backup
  files are rejected before any write, and a failed restore transaction leaves
  existing local data intact.
- Backup and CSV files are generated locally in the browser; nothing is
  uploaded, logged to the console, or sent to an external service, and backup
  JSON is read with `JSON.parse` only (never executed).
- The daily two-loss lock blocks new trade registration for the affected account
  inside TRADE COMMAND only, for the device's local calendar day; it never
  executes, places, or blocks broker orders.
