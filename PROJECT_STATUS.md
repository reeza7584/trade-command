# TRADE COMMAND — Project Status

Last updated: 2026-12-26
Current status: **Milestone 5.2 — Public GitHub Pages deployment complete: pre-publication Git history security audit passed, repository `reeza7584/trade-command` is public, the app is live with enforced HTTPS at https://reeza7584.github.io/trade-command/, 174 automated tests pass, and 44/44 public-HTTPS browser checks pass.**
Previous milestones: **Milestone 5.1 — Cross-Platform Mobile PWA (Android & iOS)**, **Final production readiness**, **Milestone 4.1 — Daily Two-Loss Trading Lock**, **Milestone 4 — Backup, Restore & Data Export** — complete and verified
Next milestone: no new trading features, schema changes, or native packaging were added; optional future work remains physical-device verification, a custom domain, or CI-based Pages deployment.

---

## Milestone 5.2 — Public GitHub Pages Deployment — 2026-12-26

### Outcome

TRADE COMMAND is publicly available over HTTPS at
**https://reeza7584.github.io/trade-command/** from the existing public GitHub
repository **https://github.com/reeza7584/trade-command**. The public app is
served by GitHub Pages from the `master` branch root with HTTPS enforced and a
service-worker scope of `/trade-command/`. The complete test suite (**174
passed, 0 failed, 0 skipped**) and **44/44** public-HTTPS browser checks pass.

The user explicitly approved making the existing repository public and keeping
it as the deployment source. No app code, trading logic, database schema, tests,
manifest, service worker, assets, launcher, Windows installer, personal data,
or sibling distribution files were modified. Only `README.md` and
`PROJECT_STATUS.md` were updated for this milestone.

### Pre-publication security and privacy audit

The audit completed before repository visibility was changed from private to
public, covering the entire Git history, all reachable objects/blobs, all
refs, commit metadata, tracked files, binary assets, and the remote tree:

- **Inventory:** exactly **2 commits** (`2723894` and `2f2aa7f`, both authored
  as `reeza7584 <168338265+reeza7584@users.noreply.github.com>`), **1 branch**
  (`master`), **0 tags**, **0 extra refs**, **130 reachable objects** (109
  blobs, 19 trees, 2 commits), and **109 tracked files** (104 text + 5 binary
  icon assets: four PNGs and one ICO). `git fsck --full --unreachable
  --no-reflogs` reported no errors or unreachable objects. Working tree was
  clean with no tracked modifications, untracked files, or ignored personal
  files inside the repository.
- **Secrets/credentials scan:** **0** private keys, GitHub/AWS/Google/OpenAI/
  Slack tokens, JWTs, bearer tokens, authenticated URLs, connection strings,
  cookies, password/secret/token assignments, `.env` files, or credential
  config entries. Remote URL contains no embedded credentials; authentication
  remains in the OS keyring via GitHub CLI outside the repository.
- **Personal/private data scan:** **0** personal trading records, account data,
  databases, backups/exports, browser profiles, logs, installers, phone
  numbers, card-like values, local workstation usernames, or absolute
  user-profile paths. Email-shaped matches were only the GitHub noreply commit
  identity in commit metadata and documentation.
- **Contextual false positives:** `.env` appears only in `.gitignore` and
  documentation; `%LOCALAPPDATA%` appears only in historical Windows
  documentation (`%LOCALAPPDATA%\Programs\TRADE COMMAND` and
  `%LOCALAPPDATA%\TRADE COMMAND\Profile`). Test-only legacy migration fixtures
  contain synthetic example values (`Zora FX`, `Two-Step Classic`); production
  code starts empty and these fixtures contain no real trading data.
- **Binary assets:** only the four generated PNG icons and the generated
  desktop ICO are binary; metadata/content inspection found no sensitive data.
- **Untouched personal data:** personal databases, backups, browser profiles,
  and distribution/installer artifacts remain outside the repository
  (`..\trade-command-dist\`, desktop shortcut, local profile paths) and were not
  staged, uploaded, or modified. `.gitignore` remains unchanged.
- **Audit result: CLEAN.** Only after this result was repository visibility
  changed with GitHub API `PATCH private=false`; anonymous checks confirmed
  `private=false`, `visibility=public`, `has_pages=true`, and HTTP `200` on both
  the repository page and API.

### GitHub Pages configuration and deployment

- Existing repository kept as the Pages source; no separate deployment repo
  and no GitHub Actions workflow were created.
- GitHub Pages created through the GitHub API with `source = { branch:
  "master", path: "/" }`, `build_type: "legacy"`, `public: true`, and
  `https_enforced: true`. No custom domain/`CNAME` and no `.nojekyll` were
  needed; the static files serve correctly with GitHub Pages content types and
  relative paths.
- Initial Pages build used commit
  `2f2aa7fd74c8baea56a12c0b5df1d737a5926a80` (`2f2aa7f`), completed as
  `status=built` (~47 s). Pages metadata reports `status=built`,
  `html_url=https://reeza7584.github.io/trade-command/`,
  `source=master:/`, `public=true`, `https_enforced=true`.
- HTTPS checks: `https://reeza7584.github.io/trade-command/` returns `200
  text/html; charset=utf-8` with valid TLS (`ssl_verify_result=0`) and
  `Strict-Transport-Security`. The bare `/trade-command` path returns `301` to
  the HTTPS trailing-slash URL, and `http://` returns `301` to HTTPS.
- MIME/content checks returned `200` with correct types for
  `manifest.webmanifest` (`application/manifest+json; charset=utf-8`), `sw.js`
  and JS modules (`application/javascript; charset=utf-8`), CSS
  (`text/css; charset=utf-8`), PNG icons (`image/png`), SVG
  (`image/svg+xml`), and ICO (`image/vnd.microsoft.icon`).
- The documentation commit containing this status update is pushed to
  `master`; GitHub Pages rebuilds from the new `master` HEAD. The final build
  was re-verified after propagation, including matching served files and the
  public browser suite below.

### Verification results

- **Automated:** `node --test` — **174 passed, 0 failed, 0 skipped**.
- **Public HTTPS browser verification (fresh headless Chrome profiles,
  Chrome DevTools Protocol):**
  `..\trade-command-dist\verification\verify-public-pages.mjs` →
  `..\trade-command-dist\verification\public-pages-result.json`:
  **`pass: true`, 44/44 checks passed**, zero console exceptions or unexpected
  dialogs, generated `2026-12-26T11:54:32.530Z` against
  `https://reeza7584.github.io/trade-command/`.
  - **Secure context and subpath:** HTTPS `isSecureContext=true`, manifest
    `start_url`/`scope` `./`, manifest icons all `200 image/png`, service-worker
    scope exactly `https://reeza7584.github.io/trade-command/`, script URL
    `.../trade-command/sw.js`, all observed requests/resources/cache URLs inside
    `/trade-command/`, no unexpected root-origin requests.
  - **Cache:** `trade-command-shell-v11` is the only cache and contains exactly
    **71 entries**, including the milestone mobile assets.
  - **Clean first run:** welcome view visible, dashboard hidden, empty
    IndexedDB counts (`accounts=0`, `trades=0`, `ledgerEntries=0`,
    `dailyStats=0`, `instruments=0`) before account creation.
  - **Android scenario:** same mobile checks as Milestone 5.1 — viewport/meta,
    English/Persian RTL layouts at 320–412 px with no overflow, install-help
    dialog fit/touch targets, synthetic `beforeinstallprompt` accepted once,
    first account creation, four routes, trade entry and persistence, JSON
    backup download and restore, offline reload with restored data, and cached
    route navigation while offline.
  - **iOS scenario:** iPhone UA detection, install-help guidance/dialog fit,
    Persian RTL help, iPadOS `MacIntel` + touch detection, and standalone
    emulation behavior.
  - **Subpath scenario:** HTTPS bare-path redirect to trailing slash, manifest,
    service-worker scope, cache, install help, and offline reload from the
    public HTTPS origin with `welcome` visible.
- **Post-push re-verification:** the final Pages build for the documentation
  commit returned `200` with served static files hash-matching the repository;
  the public browser verifier was rerun and remained **44/44 passing**.

### Milestone 5.2 limitations

- Public HTTPS verification still used headless Chrome with Android/iPhone/
  iPad UA and device emulation; no physical Android/iOS hardware, real iOS
  Safari, actual install prompt dialog, notch/on-screen keyboard, or app-store
  distribution was tested.
- The repository is now **public** and contains all 109 tracked files (including
  source, tests, docs, scripts, and launcher) by design. Personal databases,
  backups/exports, credentials, profiles, logs, installers, and trading history
  remain excluded and outside the repository.
- GitHub Pages (`legacy` builder) publishes on each push to `master`; rebuilds
  and edge propagation can take a minute or more. There is no CI workflow,
  custom domain, or separate staging site.
- App data remains local to each browser profile/origin/device with no cloud
  sync. Clearing browser data deletes local records; use JSON backup/restore.
  The Windows installer was not rebuilt and remains the existing pre-5.1 build.

---

## Git / GitHub Preparation and Initial Private Backup (historical) — 2026-12-26

> Historical note: this section records the initial private backup. The
> repository was later made public after the Milestone 5.2 audit above; current
> status and deployment details are in Milestone 5.2.

### Outcome

The project is under version control and was initially backed up to the private
GitHub repository `reeza7584/trade-command`
(`https://github.com/reeza7584/trade-command`). The initial commit includes all
109 application source, test, asset, launcher, script, and documentation files;
personal data, databases, backups, exports, credentials, logs, and distribution
artifacts are excluded. No application business logic, database schema, tests,
personal data, desktop shortcut, Windows installer, or sibling distribution
files were modified.

### Repository and Git configuration

- Git installed: `git version 2.56.1.windows.2`.
- Existing repository at the project root `.git` was kept (not
  re-initialized); branch `master` tracks `origin/master`.
- Remote `origin`: `https://github.com/reeza7584/trade-command.git`.
- Repository-local commit identity uses the authenticated GitHub account and
  its GitHub noreply address: `user.name=reeza7584`,
  `user.email=168338265+reeza7584@users.noreply.github.com`.
- GitHub authentication is stored in the OS keyring via GitHub CLI
  (`gh auth status`: logged in as `reeza7584`, HTTPS git operations). No tokens,
  passwords, one-time login codes, or credential files are stored in the
  repository.
- GitHub CLI was used as a verified portable release outside the repository
  (`%TEMP%\opencode\gh-cli\`, not committed); authentication was completed by
  the user in the browser device flow.

### Sensitive-information redaction and scan

- All local Windows username references and absolute workstation paths in
  `README.md` and `PROJECT_STATUS.md` were replaced with portable relative or
  environment-relative paths (for example `..\trade-command-dist\`,
  `%TEMP%\opencode\`, `Desktop\TRADE COMMAND.lnk`,
  `%SystemRoot%\System32\wscript.exe`, or repository-relative paths). No Windows
  username remains in the documentation.
- Re-scanned all 109 files (104 text files and 5 binary icons) for private keys,
  GitHub/AWS/Slack/Google/OpenAI-style tokens, JWTs, password/secret
  assignments, connection strings, emails, phone-like strings, local user
  paths, and the workstation username:
  - **0 credential, token, or personal-data matches** in text files; the only
    email-shaped matches are the GitHub noreply commit identity above. A CSS
    test regex using `auto` was a non-sensitive false positive for the
    drive-letter pattern, not a path.
  - **0 sensitive matches** in binary icon assets.
- `git check-ignore -v --no-index` verified that representative personal
  databases, backups/exports, `.env`/credential files, browser profiles, logs,
  temporary files, and distribution artifacts are excluded, while all required
  source/assets remain included. The staged set was exactly **109 files**.

### Safe .gitignore

`.gitignore` documents and excludes:

- dependencies/build/test cache output (`node_modules/`, `coverage/`,
  `dist/`, `build/`, `out/`, `.cache/`);
- environment files, certificates, API keys, and credentials (`.env`,
  `.env.*` except `.env.example`, `*.pem`, `*.key`, `*.p12`, `*.pfx`,
  `.npmrc`, `.netrc`, `secrets/`, `credentials*.json`, `service-account*.json`,
  `*.token`);
- personal trading databases and local app/browser data (`*.db`, `*.sqlite*`,
  `*.mdb`, `*.accdb`, `*.realm`, `*.ldb`, `/data/`, `/database(s)/`,
  `/user-data/`, `/browser-profile/`, `/chrome-profile/`, `/profiles/`,
  `/Profile/`, `/profile/`, `/User Data/`, `/Local Storage/`,
  `/Session Storage/`, `/IndexedDB/`, `/idb/`);
- backups and exports (`trade-command-backup-*.json`, `*.csv`, `/backups/`,
  `backup-*.json`, `*.bak`, `*.backup`, `*.orig`);
- logs and runtime/temporary files (`*.log`, `logs/`, `tmp/`, `temp/`,
  `*.tmp`, `*.temp`, `*.pid`, `*.lock`, `TradeCommand-launch.lock`,
  `TradeCommand-where-node.txt`);
- distribution/installer/verification artifacts (`/output/`, `/stage/`,
  `/release(s)/`, `/verification/`, `*.exe`, `*.msi`, installers/archives,
  `*.lnk`);
- editor and OS files (`.vscode/`, `.idea/`, `.DS_Store`, `Thumbs.db`, swap
  files).

Personal/owner data lives outside the repository and was **not touched**: the
desktop shortcut `TRADE COMMAND.lnk` under the user profile's Desktop folder
and the existing sibling distribution tree `..\trade-command-dist\`.

### First private backup — commit and push verification

- Initial commit: `27238948a2503d5425dc217865c480715739963e` (`2723894`),
  message `Initial commit: TRADE COMMAND Milestone 5.1 mobile PWA` — 109 files
  changed, 32,432 insertions, authored as `reeza7584
  <168338265+reeza7584@users.noreply.github.com>`.
- Staged file list reviewed before commit: 109 files, 0 unstaged changes,
  0 untracked files remaining, 0 disallowed paths.
- `git push -u origin master` succeeded; local `master` tracks `origin/master`.
- GitHub API verification (at the time of the initial private backup):
  `private=True`, `visibility=private`, default branch `master`, remote tree
  contains **109 files** with `truncated=False`, and
  0 disallowed files on the remote. The three `src/backup/*.js` paths are
  intentional application source, not personal backup data.
- `git ls-remote origin` matches local `HEAD`:
  `27238948a2503d5425dc217865c480715739963e`.
- This status update is committed and pushed as a follow-up commit on `master`.
- Personal data, credentials, tokens, and the Windows username are not included
  in the repository or this document.

---

## Milestone 5.1 — Cross-Platform Mobile PWA (Android & iOS) — 2026-12-25

### Outcome

TRADE COMMAND is now a mobile-ready, installable PWA for **Android (Chrome)**
and **iOS/iPadOS (Safari)** without Capacitor, a native wrapper, APK, IPA, or
any macOS/Xcode work. The existing local-first architecture, IndexedDB schema
v3 / data v2, offline data, English/Persian RTL support, and backup/restore
behavior were preserved. No new trading features or schema changes were added.

### Implemented

- **Mobile viewport and install metadata** (`index.html`,
  `manifest.webmanifest`, `assets/icons/icon-180.png`) — `viewport-fit=cover`
  with accessible zoom enabled, mobile/apple web-app capable tags, theme color,
  Apple status-bar/title metadata, `format-detection: telephone=no`, and an
  `apple-touch-icon` (180×180) generated by `scripts/generate-icons.mjs`. The
  manifest keeps relative `id`/`start_url`/`scope` (`./`), `display:
  standalone`, 192/512 icons, and a maskable icon.
- **Mobile-safe responsive styling** (`styles/mobile.css`) — safe-area insets
  for notches/home indicators/corners, `100dvh` and visual-viewport custom
  properties, horizontal overflow clipping/guards, coarse-pointer touch targets
  (44–56 px), 16 px mobile form fields to prevent iOS focus zoom, scroll margins
  for keyboard-visible fields, dialog fit/scroll behavior above the on-screen
  keyboard, and RTL/Persian mobile navigation refinements.
- **Keyboard/viewport adaption** (`src/app/viewport.js`) — publishes
  `--visual-viewport-height` and `--visual-viewport-top` from
  `window.visualViewport`/window size, reacts to resize/orientation/scroll via
  animation frames, and cleans up listeners on dispose. Wired and disposed in
  `src/app/app.js`.
- **Installable-app lifecycle** (`src/app/install.js`) — Android/iOS/desktop
  platform detection (including iPadOS desktop-class UA + touch points),
  standalone/installed detection via `display-mode`/iOS `navigator.standalone`,
  single-use `beforeinstallprompt` capture with `preventDefault`, accepted/
  dismissed/failed outcome handling, `appinstalled` tracking, media-query
  change tracking, and full listener cleanup on dispose. No data leaves the
  device and no install state is persisted.
- **Bilingual install & offline help** (`src/ui/install-help-view.js`,
  `index.html`, `src/i18n/en.js`, `src/i18n/fa.js`, `src/i18n/static-fa.js`) —
  an **Install & offline help** control opens a responsive dialog with platform
  note, Android Chrome steps, iPhone/iPad Safari Share → Add to Home Screen
  steps, optional **Install app** button when the browser offers a prompt, an
  offline/data note (JSON backup, separate Safari/home-screen storage), and
  localized Persian RTL content. Wired into startup and language switching.
- **Subpath/static-host deployment readiness** (`scripts/serve.mjs`) —
  optional `BASE_PATH` support (for example `BASE_PATH=/trade-command`) with
  redirect from the bare base path to the trailing-slash app URL; all app,
  manifest, icon, and service-worker references remain relative. MIME types
  cover `.webmanifest`, `.js`, `.mjs`, `.css`, `.ico`, and PNG.
- **Offline shell cache** (`sw.js`) — cache version bumped to
  `trade-command-shell-v11`; precache includes the new mobile stylesheet,
  install/viewport modules, install-help view, and Apple touch icon.
- **Tests** (`tests/mobile-pwa.test.js`, `tests/pwa-assets.test.js`,
  `tests/daily-loss-lock.test.js`) — 9 new Milestone 5.1 tests cover metadata/
  relative URLs, mobile CSS, install-help markup/content, platform detection
  (Android/iPhone/iPad/desktop), standalone detection, install prompt lifecycle
  and outcomes, installed-mode tracking, and viewport CSS variables/listener
  cleanup. Existing cache-version assertions updated to v11.

### Files changed for Milestone 5.1

- `index.html` — mobile/apple metadata, install-help button/dialog, `mobile.css`.
- `styles/mobile.css` — new mobile/PWA compatibility stylesheet.
- `src/app/install.js` — new install/standalone/platform lifecycle helper.
- `src/app/viewport.js` — new visual-viewport CSS helper.
- `src/ui/install-help-view.js` — new install-help dialog controller.
- `src/app/app.js` — wires/disposes install help and viewport helpers.
- `src/i18n/en.js`, `src/i18n/fa.js`, `src/i18n/static-fa.js` — install-help
  platform notes, statuses, and Persian static translations.
- `scripts/serve.mjs` — optional `BASE_PATH` and base-path redirect support.
- `scripts/generate-icons.mjs`, `assets/icons/icon-180.png` — Apple touch icon.
- `sw.js` — cache bumped to `trade-command-shell-v11` and new assets precached.
- `tests/mobile-pwa.test.js` (new), `tests/pwa-assets.test.js`,
  `tests/daily-loss-lock.test.js` — test coverage and cache-version updates.
- `PROJECT_STATUS.md`, `README.md` — documentation.

No IndexedDB schema/version change, backup format change, trading feature, or
existing data was modified.

### Verification

- **Automated:** `node --test` — **174 passed, 0 failed, 0 skipped**.
- **Browser verification (Chrome DevTools Protocol):**
  `..\trade-command-dist\verification\verify-mobile-pwa.mjs` →
  `mobile-pwa-result.json`: **`pass: true`, 43/43 checks passed**, zero
  console exceptions or unexpected dialogs.
  - **Android Chrome emulation (360/320/390/412 px):** viewport/apple/manifest
    metadata, 180 px apple icon 200 `image/png`, cache
    `trade-command-shell-v11` with 71 entries, fresh welcome screen 0 accounts,
    install help content and 320 px dialog fit/overflow/touch targets in English
    and Persian RTL, synthetic `beforeinstallprompt` accepted once and
    `appinstalled` state, first-account creation, all four routes with zero
    overflow and scroll reset, mobile 4-column nav (56 px rows), touch targets
    and 16 px form fonts, trade registration updating balance to `$5,020.00`,
    JSON backup download, restore (1 account / 1 trade, `$5,020.00`), offline
    reload keeping data/cache and cached calculator route.
  - **iOS Safari emulation (iPhone/iPad UAs):** iPhone UA detection and apple
    metadata, install-help platform note (`iPhone or iPad` / `Share → Add to
    Home Screen`) and 320×568 fit with zero overflow, Persian RTL help fit,
    iPadOS `MacIntel` + touch detection. Headless Chromium does not support
    display-mode emulation for standalone, so the best-effort standalone
    emulation check was skipped; installed-mode state is covered by unit tests.
    Note: Chromium still fires `beforeinstallprompt` under iPhone UA override,
    so the in-app Install button reflects browser capability (real iOS Safari
    does not expose that event and shows the Share instructions instead).
  - **Subpath deployment (`http://localhost:4189/trade-command/`):** bare
    `/trade-command` redirects `308` to `/trade-command/`; all 69 requests,
    manifest/icon URLs, service-worker scope (`/trade-command/`), and 71 cache
    entries stay under the subpath; offline reload works with `welcome`
    visible, controlled service worker, and single v11 cache.

### Milestone 5.1 limitations

- No physical Android or iOS device or real iOS Safari/Xcode environment was
  available; Android/iOS verification used headless Chrome DevTools device/UA
  emulation. Public HTTPS hosting was completed separately in Milestone 5.2. No
  APK, IPA, Capacitor, or macOS build was produced or needed.
- Installability requires a secure context (HTTPS or localhost) and one
  successful online load. Local browser storage is per-origin and per-device;
  On iOS, Safari and the home-screen app may keep separate local storage. Use
  the built-in JSON backup/restore to move/recover data.
- Mobile on-screen keyboard behavior is implemented via visual-viewport CSS
  and responsive dialog rules; actual keyboard/notch behavior still depends on
  the device browser.
- The dev server's `BASE_PATH` option is for verifying/serving static subpath
  deployments locally; production HTTPS hosting (now GitHub Pages in Milestone
  5.2) requires valid TLS and the correct MIME types, which static hosts serve
  these files with.
- The existing Windows `Setup.exe` remains the pre-5.1 build and was not
  rebuilt. `packaging/build.ps1` now includes `icon-180.png` and all static
  app files, so a future rebuild will package the mobile PWA changes; rebuild
  only if distributing the new version through the Windows installer.

---

## Final production-readiness audit — 2026-12-24

### Outcome

TRADE COMMAND is **ready for daily personal use** with local data, English and
Persian support, offline operation, and backup/restore. No new feature or
milestone was started. The audit verified account creation/switching, per-account
risk settings, ledger deposits/withdrawals, the position calculator, instrument
specifications, risk warnings, minimum-volume restrictions, trade registration/
editing/deletion, the daily two-loss lock, dashboard statistics, backup/restore
and CSV export, localization/RTL, desktop/mobile responsiveness, and offline/PWA
installation.

### Bug found and fixed — PWA update activation

The service worker already versioned its shell cache and removed old
`trade-command-shell-*` caches, but a long-lived open app did not explicitly
request an update check or reload after a new worker took control. As a result,
a newly deployed shell could remain stale until a later manual reload.

Fixed without touching IndexedDB or user data:

- `src/app/pwa.js` registers with `updateViaCache: 'none'`, requests
  `registration.update()` on startup, when returning online, when the document
  becomes visible, and on a 15-minute timer; handles `updatefound`/waiting
  workers with `SKIP_WAITING`; and reloads the page once after
  `controllerchange` for an already-controlled page so the new shell is
  actually used. First installation does not reload. Listeners/timers are
  cleaned up on dispose.
- `sw.js` fetches precache entries with `cache: 'reload'` so HTTP cache cannot
  retain outdated assets, handles `SKIP_WAITING` messages, skips waiting,
  claims clients, and continues deleting every old
  `trade-command-shell-*` cache on activation. Cache version is
  `trade-command-shell-v10` (bumped for the first-run welcome assets). Cache
  Storage is separate from IndexedDB.
- `tests/pwa-assets.test.js` adds a regression test for this update lifecycle
  and verifies it contains no database deletion.

### Data-preservation verification

Isolated Chrome test (temp copy on port 4188, fresh profile):

- Seeded a ledger deposit/withdrawal balance of `$1,200.00`, an XAUUSD
  instrument, and Persian language/RTL preference.
- Updated the served copy from shell v9 (`0.1.0`) to v10
  (`0.1.0-audit-v2`) and dispatched the app's online update-check event without
  deleting any cache manually.
- App automatically reloaded to the new build; v10 cache replaced v9 and the
  old v9 cache was removed.
- Exact before/after snapshots of IndexedDB `accounts`, `trades`, `instruments`,
  `dailyStats`, `ledgerEntries`, `appState` (schema v3) and the stored language
  preference were identical; the `$1,200.00` balance and Persian RTL preference
  remained intact.
- Stopped the Node dev server (`serverStopped.closed: true`) and reloaded:
  service worker still controlled the page, the updated shell loaded from
  cache offline, and all data remained intact. Closing and relaunching Chrome
  with the same profile while the server stayed stopped also loaded the updated
  `v2` shell with the same data and Persian RTL preference.

### Final automated and browser results

- `node --test` — **158 passed, 0 failed, 0 skipped**.
- Browser audit (Chrome DevTools Protocol, isolated sequential runs):
  - `verify31.mjs` / `verify31-result.json` — PASS: calculator states,
    instrument creation/copy, account creation explicit risk, account switching,
    account risk editing/restrictions, Persian RTL/localization, reload,
    offline cache, mobile/desktop overflow.
  - `verify4.mjs` / `verify4-result.json` — PASS: JSON backup, CSV exports,
    invalid restore rejection, restore confirmation, full restore, Persian RTL,
    mobile/desktop layouts and downloads.
  - `verify41-v8.mjs` / `verify41-result.json` — PASS: trade registration/edit/
    delete, daily two-loss lock, account switching, persistence and offline
    behavior (same flow as `verify41.mjs`, adjusted only for the current shell
    cache version then; final cache version is v9).
  - `verify41fix.mjs` / `verify41fix-result.json` — PASS: minimum-volume
    `TRADE NOT ALLOWED` logic, equal/below-budget green states, manual excessive
    risk, Persian and mobile layout.
  - `verify-final-pwa.mjs` / `verify-final-pwa-result.json` — PASS: manifest/PWA
    metadata, ledger deposit/withdrawal UI, automatic v9→v10 update and reload,
    old cache deletion, exact data snapshot preservation, and server-stopped
    offline reload.

### Launch commands (Windows) and server requirement

```powershell
cd trade-command
node scripts/serve.mjs
```

Open `http://localhost:4173/` (or use `npm.cmd start`). Node 20.11+ is required;
there are no runtime dependencies to install. The server must run for the first
load, PWA installation/cache population, and delivery of new versions. Once the
app reports **Offline ready** (and optionally installed as a PWA), the dev server
does **not** need to remain running for offline daily use.

### Remaining limitations

- Local-first, single-device storage: clearing browser site data removes
  IndexedDB/local data; use JSON backups regularly. There is no cloud sync.
- Updates require the local server (or hosting) to be reachable at least once;
  offline clients keep using the last cached shell until then.
- No open-position lifecycle; `tradeDate` is the single calendar date. Daily
  loss counts are derived from stored losing trades for the device-local day.
- Daily lock/timezone follow device local time and only guard registration inside
  TRADE COMMAND; they cannot block broker orders or trading elsewhere.
- No broker connection, live prices, or execution; execution costs remain
  excluded and disclosed in the calculator.
- Backup and CSV export cover local application data; restore intentionally
  replaces all local data after explicit confirmation.

---

## Post-4.1 fix — calculator minimum-volume risk status

### Bug

With a `$1,000` balance and `0.5%` risk (`$5.00` permitted risk), an XAUUSD
calculation with entry `3600`, stop loss `3594`, minimum volume `0.01`, volume
step `0.01`, tick size `0.01`, and tick value `$1` produced a risk of `$6.00`
(`0.60%`) at the minimum tradable position. Because the calculated volume was
rounded down to `0.00`, the calculator reported zero potential loss and showed
a green `WITHIN BUDGET` banner with zero risk, even though the minimum tradable
position could not be taken within the account's risk budget.

### Fix

- `src/calculations/position-engine.js` now evaluates the minimum tradable
  volume's risk before the final risk status is derived. It exposes
  `minimumVolumeRisk` (minimum volume, minimum possible loss in cents, minimum
  possible risk percentage, permitted cents/percentage, and exact rational
  `exceedsBudget` comparison), plus `volumeBelowMinimum` and
  `calculatedVolumeBelowMinimum`. Existing formulas, outputs, status `ok`, and
  `VOLUME_BELOW_MINIMUM` warning behavior are preserved.
- `src/ui/risk-visual.js` adds `notAllowed` and `minimumVolumeRequired` visual
  states. When minimum-volume risk exceeds the effective budget it returns a
  prominent red `TRADE NOT ALLOWED` state with the reason
  `Minimum tradable position exceeds the permitted risk.` and the explanation
  that the stop distance is too large for the configured risk budget. It never
  falls through to `withinBudget`. Automatically calculated zero/below-minimum
  volume is also never shown as green. Manually entered positions that exceed
  the budget keep the red `EXCEEDS ACCOUNT RISK BUDGET` treatment with actual
  potential loss and risk percentage; safe plans remain green `WITHIN BUDGET`.
- `src/ui/calculator-view.js` and `styles/calculator.css` render the red
  not-allowed banner and metrics: minimum position size (`0.01 lots`), minimum
  possible loss (`$6.00`), minimum possible risk (`0.60%`), and permitted risk
  (`$5.00 (0.50%)`). The amber `MINIMUM VOLUME REQUIRED` state covers
  below-minimum explicit volume when the minimum risk does fit the budget.
- `src/i18n/en.js` and `src/i18n/fa.js` add English and Persian translations
  for the new states, messages, and metric labels.
- Service worker cache bumped to `trade-command-shell-v8` at that time (later
  bumped to `trade-command-shell-v9` by the final PWA update audit, and then to
  `trade-command-shell-v10` for the empty first-run welcome assets); the offline
  cache assertion in `tests/daily-loss-lock.test.js` was updated accordingly.

### Files changed by this fix

- `src/calculations/position-engine.js`
- `src/ui/risk-visual.js`
- `src/ui/calculator-view.js`
- `styles/calculator.css`
- `src/i18n/en.js`, `src/i18n/fa.js`
- `sw.js`
- `tests/risk-visual.test.js`, `tests/daily-loss-lock.test.js`
- `PROJECT_STATUS.md`, `README.md`

No database schema/version, backup/restore, journal, daily-loss lock, or
unrelated feature was changed.

### Tests added

Six new tests in `tests/risk-visual.test.js` cover:

1. Minimum-volume risk exceeding budget (`$6.00` / `0.60%` vs `$5.00` / `0.50%`)
   produces `TRADE NOT ALLOWED`, required reason/explanation, required metrics,
   and no green safe status.
2. Minimum-volume risk exactly equal to budget stays green `WITHIN BUDGET`.
3. Minimum-volume risk below budget stays green `WITHIN BUDGET`.
4. Manually entered excessive volume stays red `EXCEEDS ACCOUNT RISK BUDGET`
   with actual potential loss and risk percentage.
5. Automatically calculated zero volume is never green and reports the
   minimum-position risk.
6. `notAllowed` state, label, and message localize to Persian.

### Verification

- Targeted tests: `node --test tests/risk-visual.test.js
  tests/position-engine.test.js tests/i18n.test.js
  tests/account-risk-settings.test.js` — passed.
- Full suite after that fix: `node --test` — **157 passed, 0 failed, 0 skipped**
  (current final suite is 158 passed after adding the PWA update regression test).
- Browser verification (Chrome DevTools Protocol, fresh headless profile,
  `http://localhost:4173/`):
  - Script: `%TEMP%\opencode\verify41fix.mjs`
  - Result JSON: `%TEMP%\opencode\verify41fix-result.json`
    (`"pass": true`, zero console events, zero dialogs)
  - Screenshots: `%TEMP%\opencode\shot41fix-not-allowed.png`,
    `shot41fix-fa-not-allowed.png`, `shot41fix-mobile-fa-not-allowed.png`
  - Verified observed bug scenario shows red `TRADE NOT ALLOWED` with minimum
    position size `0.01 lots`, minimum loss `$6.00`, minimum risk `0.60%`,
    permitted risk `$5.00 (0.50%)`, reason/explanation, no `WITHIN BUDGET` text;
    equal-budget and below-budget scenarios remain green `WITHIN BUDGET`;
    manual `0.02` lots shows red excessive risk with `$10.00` / `1.00%`;
    Persian localization and 390 px mobile layout have zero horizontal overflow.

---

## Milestone 4.1 — summary

- Per-account daily loss rule: counts persisted trades for the active account on
  the active local calendar day (`toLocalDateKey`) whose stored
  `netPnlCents < 0`. Wins and breakeven trades never reset or reduce the count;
  losses do not need to be consecutive; unlimited trades are allowed before the
  count reaches two; the count starts at zero on the next local calendar day.
- The count is always derived from stored `trades`; no new store, index,
  schema version, data version, or persisted counter was added. IndexedDB stays
  at schema v3 / data v2.
- Enforcement lives in the domain/database registration flow: `registerTrade()`
  checks the derived state inside the same serialized `readwrite` transaction
  (after the duplicate `registrationKey` check) and throws
  `DailyTradeLockError` (`code: 'DAILY_TRADE_LOCK'`) before any write. Rejection
  is atomic and duplicate-safe.
- Historical/backdated completed trades (`tradeDate` strictly before the active
  local day) remain recordable while locked and affect only that historical
  date's count. Same-day and future-dated registrations are blocked while locked.
  This distinction is visible in the UI note and documented below.
- Editing, deleting, date changes, reloads, database reopen, backup restore, and
  account switches all recalculate the derived lock automatically. A local-day
  rollover timer plus visibility/focus checks refresh the UI and unlock the new
  day without restarting the app.
- Locked accounts still allow editing/deleting existing trades, ledger
  deposits/withdrawals/adjustments, account creation/settings, instruments,
  journal viewing, calculator use, backup/restore, and CSV export.
- Dashboard, trade form, and calculator show the derived banner with exact
  required English and Persian text, RTL support, Persian digits, amber
  one-loss warning, prominent red two-loss lock, and a visually disabled
  (not-allowed) submit button while locked.
- Service worker cache was bumped to `trade-command-shell-v7` for Milestone 4.1
  and precaches `src/domain/daily-loss.js`, `src/ui/daily-loss-view.js`, and
  `styles/daily-loss.css` (currently `trade-command-shell-v10` after the
  first-run welcome update).

## Files changed for Milestone 4.1

Added:

- `src/domain/daily-loss.js` — `DAILY_LOSS_LIMIT`, `countDailyLosses`,
  `getDailyLossState`, `isLosingTrade`, historical-date exception helper,
  `DailyTradeLockError` / `DAILY_TRADE_LOCK`.
- `src/ui/daily-loss-view.js` — shared localized banner renderer for dashboard,
  journal trade form, and calculator.
- `styles/daily-loss.css` — clear/warning/locked banner styles, responsive
  adjustments, and locked submit-button styling.
- `tests/daily-loss-lock.test.js` — 9 dedicated Milestone 4.1 tests.
- `PROJECT_STATUS.md` — this status document.

Modified:

- `src/db/trades.js` — atomic daily-loss check inside `registerTrade()`; shared
  account-trade reader; edit/delete remain unblocked.
- `src/app/app.js` — `dailyLoss` added to dashboard model; local-day rollover
  refresh timer plus visibility/focus checks.
- `src/ui/dashboard-view.js` — renders dashboard daily-loss banner.
- `src/ui/journal-view.js` — renders trade-entry banner; date/edit-aware submit
  guard; localized lock error handling; updates on input/change/render/language.
- `src/ui/calculator-view.js` — renders calculator lock/warning banner.
- `src/i18n/en.js`, `src/i18n/fa.js` — exact English/Persian daily-loss keys,
  notes, aria labels, and warning/lock messages.
- `src/i18n/static-fa.js` — static HTML translation entries for the new banners.
- `src/i18n/runtime-fa.js` — Persian translation for `DailyTradeLockError`.
- `index.html` — daily-loss banner markup on dashboard, trade-entry panel, and
  calculator; new stylesheet link.
- `sw.js` — cache version `trade-command-shell-v7` for Milestone 4.1 (later
  bumped to `trade-command-shell-v8` by the post-4.1 fix and `v9` by the final
  PWA update audit) and new precached assets.
- `README.md` — Milestone 4.1 implementation, behavior, limitations, structure,
  test coverage, browser verification, cache version, and safety note.

Milestone 4.1 itself did not change risk-engine code, IndexedDB schema/version,
seeded account behavior, or runtime dependencies. The later post-4.1 fix
changed only the minimum-volume risk assessment (`position-engine.js`) and
calculator presentation; it did not alter the underlying position formulas.
No other repository files were modified and nothing was committed.

## Automated test results

Command: `node --test`

Result: **158 tests passed, 0 failed, 0 skipped** (151 from Milestone 4.1, 6
calculator risk-status tests in `tests/risk-visual.test.js`, and 1 PWA update
lifecycle test in `tests/pwa-assets.test.js`).

Milestone 4.1 included 9 new tests in `tests/daily-loss-lock.test.js`:

1. Domain counting: zero/one/two losses, non-consecutive losses separated by
   wins/breakeven, breakeven ignored, negative stored P/L required, legacy
   `closedAt` fallback, malformed records ignored.
2. Lock error metadata (`DailyTradeLockError`, `DAILY_TRADE_LOCK`, exact message,
   date/count/limit) and historical-date exception helper.
3. Exact English and Persian banner strings/states, notes, translated lock error,
   plus `t()` interpolation.
4. Registration guard: zero/one/two losses, wins/breakeven do not reset, atomic
   direct rejection with no balance/trade/daily-stat/ledger changes, duplicate
   submission keeps returning the duplicate error.
5. Non-consecutive losses lock; independent second account stays separate;
   account switches derive the guard independently.
6. Persistence across database close/reopen and full backup restore; next local
   day starts unlocked and accepts registration.
7. Backdated historical completed trades remain recordable while locked;
   same-day/future dates are rejected; moving a historical loss into today via
   edit recalculates the lock.
8. Editing a winning/losing trade while locked, deleting winning/losing trades
   while locked, changing trade dates, immediate recalculation/unlock/relock,
   and ledger consistency.
9. Offline asset check: cache v7 and precache of new module/style/UI files;
   schema stays v3 with no daily-loss field.

## Browser verification (Chrome DevTools Protocol)

Artifacts (outside the repository):

- Script: `%TEMP%\opencode\verify41.mjs`
- Result JSON: `%TEMP%\opencode\verify41-result.json`
- Screenshots: `%TEMP%\opencode\shot41-*.png`

Result: **PASS** (`"pass": true`, zero console events, zero exceptions, no
sensitive data logged).

Verified on `http://localhost:4173/` with a fresh headless Chrome profile on local
day `2026-12-24` (`Asia/Tehran`):

- Clear `0 / 2` state on dashboard, journal, and calculator; submit enabled.
- UI registration of win → loss → win → loss: amber `1 / 2` warning after first
  loss, wins did not reset; red `DAILY TRADING LOCK ACTIVE` with exact required
  text and `2 / 2` count on all three views after second loss; submit disabled
  with not-allowed cursor.
- Direct `registerTrade()` call and forced form submission while locked both
  rejected with `DAILY_TRADE_LOCK`; trades and balance unchanged.
- While locked: editing a winning trade succeeded and lock stayed; deleting a
  winning trade succeeded and lock stayed; selecting yesterday showed the
  historical note, enabled submission, and saved a backdated trade while today's
  lock remained; editing a loss to a win unlocked to `1 / 2`; a new loss
  re-locked; deleting a loss unlocked; another loss re-locked.
- Reload preserved lock, trades, and balance; direct rejection still worked.
- Second EUR account (`Second Desk`) created and switched via UI: independent
  `0 / 2` → one loss → `1 / 2` warning; switching back to primary immediately
  showed the red `2 / 2` lock and disabled submit.
- Persian switch: `lang="fa"`, `dir="rtl"`, exact required Persian lock title and
  body, Persian `1 / 2` warning on second account, Persian digits, localized
  notes and aria labels; desktop 1440 and mobile 390/360 layouts had zero
  horizontal overflow and no out-of-viewport elements; English mobile also fit.
- Next local day check: timezone override to `Pacific/Kiritimati` produced
  `2026-12-25`, unlocked to `0 / 2`, and accepted a new registration; switching
  back to `Asia/Tehran` restored the `2026-12-24` lock and rejection from
  persisted trades.
- Offline check: service worker controlled the page, cache
  `trade-command-shell-v7` contained the new CSS/module files, offline reload
  preserved the lock and rejection, and a backdated offline entry saved while
  today's lock stayed active.
- Dialogs observed: two expected delete confirmations (no unexpected dialogs).

## Constraints preserved

- Local-first, zero runtime dependencies, light theme, responsive layout.
- Existing features and user data preserved; backup/restore and CSV exports still
  pass all tests.
- Core position formulas unchanged; the post-4.1 fix only adds minimum-volume
  risk assessment and presentation states. No broker/execution features added.
- IndexedDB schema v3 / data v2 unchanged; no reset or destructive migration.
- English and Persian fully localized on desktop and mobile.

## Limitations / unresolved architectural issues

1. **No open-position lifecycle:** TRADE COMMAND registers completed trades only;
   the schema has a single calendar `tradeDate` and no opened-at/closed-at or
   historical-entry flag. A trade opened before the lock but closed on the locked
   day cannot be distinguished from a new same-day completed trade without a
   future schema/data-model extension (out of scope for 4.1). Backdated completed
   trades before today are explicitly allowed and explained in the UI.
2. **Device local time authority:** the daily boundary follows the device's local
   calendar/timezone. Changing device timezone/clock changes the active day; there
   is no server time in this offline-first app.
3. **App-local guard only:** the lock prevents new trade registration inside
   TRADE COMMAND for the account/day; it does not and cannot block broker orders
   or trading elsewhere.
4. **Future open-trade workflows:** if open trades are introduced later, daily
   loss counting should be reviewed to count closed losing trades using explicit
   close timestamps and to avoid blocking legitimate recording of positions that
   were already open before the lock.

---

## Desktop & Android daily-use readiness — 2026-12-25

### Outcome

TRADE COMMAND can be opened from a real **`TRADE COMMAND`** shortcut on the
Windows desktop with one double-click, no terminal window, no PowerShell/CMD
window, and no administrator rights. The existing local-first app, IndexedDB
data, calculations, offline service worker, and backup/restore features were
preserved. No new milestone, trading feature, schema change, or cache-version
change was made.

Android uses the existing PWA architecture. No APK conversion, Capacitor
wrapper, or Android-specific code was added. The app is already suitable for
installation from Chrome on Android once its static files are served over
HTTPS; the remaining work is deployment by the user, not an app rewrite.

### Windows desktop launcher

Added:

- `launcher/TradeCommand.vbs` — silent Windows Script Host launcher:
  - Checks whether a TRADE COMMAND server is already answering on port `4173`
    (HTTP `200` and the `TRADE COMMAND` page marker) and reuses it.
  - Uses a per-user startup lock (`%TEMP%\TradeCommand-launch.lock`) so a quick
    double-click/concurrent launch cannot start two local servers.
  - Otherwise starts `node scripts\serve.mjs` hidden and waits for readiness.
  - Opens Chrome (or Edge) with `--app=http://localhost:4173/` using the normal
    browser profile, preserving the existing `http://localhost:4173/` origin,
    IndexedDB data, and service worker registration.
  - Falls back to the default browser if Chrome/Edge is unavailable, and shows
    a `TRADE COMMAND` error dialog if startup fails.
  - Health checks probe `http://127.0.0.1:4173/` (the IPv4 address the server
    binds to) while the app still opens at `http://localhost:4173/`; this avoids
    a multi-second IPv6 localhost delay when the server is down.
- `assets/icons/trade-command.ico` — multi-size Windows shortcut icon (16, 24,
  32, 48, 64, 128, 256 px), generated from the existing app mark. Existing PNG
  icons are byte-identical; the ICO is used by the desktop shortcut outside the
  browser and is not added to the service-worker precache.
- `scripts/install-desktop-shortcut.ps1` — creates or refreshes the desktop
  shortcut (setup only; not needed at launch time).
- `scripts/generate-icons.mjs` — now also writes the multi-size ICO.
- `tests/pwa-assets.test.js` — added a regression test that the shortcut icon is
  a valid multi-size ICO built from the app mark.

Created outside the repository:

- Desktop shortcut: `Desktop\TRADE COMMAND.lnk` (relative to the user profile)

Shortcut verified properties:

- Target: `%SystemRoot%\System32\wscript.exe`
- Arguments: `launcher\TradeCommand.vbs` (relative to the project root)
- Working directory: project root
- Icon: `assets\icons\trade-command.ico,0` (relative to the project root)

### Windows verification results

- `node --test` — **159 passed, 0 failed, 0 skipped** (158 existing tests plus
  the ICO test).
- Cold start with the server stopped:
  - Launcher exited with code `0` in about **2.98 seconds**.
  - One hidden `node.exe scripts\serve.mjs` process was created.
  - `http://localhost:4173/` returned HTTP `200` with the `TRADE COMMAND`
    marker.
  - A standalone Chrome app window opened with title ending in
    `TRADE COMMAND` (no ` - Google Chrome` suffix).
  - Startup lock was removed; the pre-existing normal Chrome window remained
    open and was not replaced.
- Second launch with the server already running:
  - Launcher exited with code `0` in about **0.44 seconds**.
  - Still exactly one `serve.mjs` server process.
  - Standalone app window opened using the existing server.
- Two launchers started back-to-back with the server stopped:
  - Both exited `0` after about 2.94 seconds.
  - Exactly one `serve.mjs` server process was running.
  - Health check passed and the startup lock was removed.
- Test server and test app windows were stopped/closed after verification.

### Android: minimum HTTPS/PWA deployment

The existing `manifest.webmanifest`, `sw.js`, icon set, relative `start_url`/
`scope` (`./`), SPA routing, and app code need **no changes** for a standard
HTTPS static deployment. Minimum deployment requirements:

1. Serve the project's static files from an HTTPS URL with a valid,
   Android-trusted TLS certificate (for example GitHub Pages, Cloudflare Pages,
   Netlify, or another static host).
2. Serve the site root (or a correctly scoped subpath) as-is, without rewriting
   app routes; there are no History API routes to configure.
3. Keep the correct MIME types: `.webmanifest` as
   `application/manifest+json`, `.js`/`.mjs` as JavaScript, `.css` as
   `text/css`, `.ico` as `image/x-icon`, and PNG icons as `image/png`.
4. Open the HTTPS URL in Chrome on Android after deployment. Use the browser
   menu (`⋮`) → **Install app** / **Add to Home screen** (wording varies by
   Chrome version) and confirm. Launch from the home-screen icon; after one
   successful online load, verify an offline reload.
5. Service workers and installability require a secure context. Plain
   `http://` on a LAN IP is **not** a secure context, and `http://localhost` is
   secure only on the same device. A self-signed certificate that Android does
   not trust is also insufficient.

Android data note: browser storage is per-origin and per-device. Data stored in
Chrome on Windows at `http://localhost:4173/` will not automatically appear on
the Android HTTPS deployment. Use TRADE COMMAND's existing JSON backup/restore
(or exports) to move data between devices; there is no cloud sync.

### Capacitor / APK assessment

Capacitor or a native APK wrapper is **not genuinely necessary** for personal
daily use. The existing PWA on HTTPS gives a home-screen icon, standalone
window, offline shell, and local IndexedDB data. A native wrapper would only be
justified if TRADE COMMAND later needs Play Store/APK distribution, native
device APIs (notifications, biometrics, native file access), or a browser-free
install without hosting. It would also add Android Studio/JDK/SDK and signing
requirements and a separate WebView storage container. It was not implemented.

### Limitations / notes

- The Windows launcher requires Node.js 20.11 or newer to run the local server.
  The bundled server starts hidden and remains available for reuse after the
  app window is closed; restarting Windows stops it.
- The shortcut and launcher are Windows-only. Chrome and Edge app-window mode
  use the default browser profile; if neither is present, the launcher falls
  back to a normal default-browser tab.
- No real Android device or public HTTPS host was available for this task, so
  Android installation/offline behavior was assessed from the existing PWA
  architecture and manifests rather than physically tested. No APK was built.
- The desktop shortcut and Windows IndexedDB data are outside the repository
  and are not included in git. No unrelated desktop files were changed.

---

## Clean Windows distribution package — 2026-12-25

### Outcome

A single clean Windows installer was rebuilt for sharing TRADE COMMAND with
friends after the final pre-sharing update: **fresh installs start completely
empty with a welcome screen that prompts creation of the first account, and the
uninstaller asks whether to delete local app data while keeping it by default.**
Final installer:
**`..\trade-command-dist\output\TRADE-COMMAND-Setup-0.1.0.exe`**
(27,802,224 bytes; SHA-256
`c076e5b02b6abcf3bf312b55261928d5a19b269355b1db2c2267093dbdcea2e0`).
This supersedes the earlier pre-update build (27,792,943 bytes; SHA-256
`429e74ff1582e0ba6dfd9b840ab52b2097371c6422aedd93b8d19690dff35ce9`), which
must not be shared because it seeded an example account and always deleted local
data on uninstall.

Friends do not need Node.js, PowerShell, CMD, npm, or any technical setup: they
run Setup.exe, click through the wizard, and open the new **TRADE COMMAND**
desktop shortcut. On first launch they see an empty welcome screen and create
their first account. The uninstaller is available from Windows Settings → Apps
and from Start Menu → TRADE COMMAND → Uninstall TRADE COMMAND.

All packaging work and build artifacts live in the separate distribution folder
`..\trade-command-dist\`. The app source and automated tests in
the repository root were updated as part of this final requirement:
production first-run seeding was removed, the bilingual welcome/first-account
flow was added, the service worker cache was bumped to
`trade-command-shell-v10`, and tests were updated/added. The owner's personal
database and personal browser profile were never opened or modified.

### Distribution folder layout

- `..\trade-command-dist\packaging\` — build script (`build.ps1`),
  Inno Setup script (`TradeCommand.iss`), distribution launcher
  (`TradeCommand.vbs`), uninstall helper (`StopApp.vbs`), and Node.js license.
- `..\trade-command-dist\stage\` — clean runtime files copied/generated
  from the project allowlist and bundled runtime.
- `..\trade-command-dist\output\` — the single final `Setup.exe`.
- `..\trade-command-dist\tools\InnoSetup7\` — portable Inno Setup
  7.1.1 compiler used only for building (not shipped).
- `..\trade-command-dist\verification\` — stage manifest, hashes,
  compile/install/uninstall logs, offline test result, and shortcut backup used
  during the safe install test.

### Installer design

- Built with **Inno Setup 7.1.1** (`Compression=lzma2/max`, solid compression).
- Per-user install with **no administrator rights**:
  `%LOCALAPPDATA%\Programs\TRADE COMMAND`.
- Creates:
  - Desktop shortcut `TRADE COMMAND` using the app ICO.
  - Start Menu folder `TRADE COMMAND` with the app shortcut and
    `Uninstall TRADE COMMAND`.
  - Per-user uninstall entry under
    `HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall\{9A249C10-54CC-4F06-B2DE-B24AD9F7A8F4}_is1`.
  - Finish-page option to launch TRADE COMMAND immediately.
- **Node.js is bundled**: `runtime\node.exe` (v26.13.1, 64-bit) is installed
  with the app; friends do not install Node.js. The Node.js license is included
  at `runtime\LICENSE-node.txt`.
- Installed layout:
  - `app\` — static TRADE COMMAND app files (same web app as the project).
  - `runtime\node.exe` — bundled Node.js runtime.
  - `server\serve.mjs` — generated copy of the project server restricted to
    `127.0.0.1:4174`, serving `app\`.
  - `launcher\TradeCommand.vbs` — installed launcher.
  - `support\StopApp.vbs` — hidden uninstall pre-step.
- The installed launcher:
  - Reuses or starts the bundled server hidden on
    `http://localhost:4174/` (health check on `http://127.0.0.1:4174/`).
  - Opens Chrome or Edge with `--app=http://localhost:4174/` and a **dedicated
    browser profile** at `%LOCALAPPDATA%\TRADE COMMAND\Profile`.
  - Uses `--no-first-run --no-default-browser-check` to avoid welcome/sign-in
    wizard friction.
  - Falls back to the default browser if Chrome/Edge is unavailable.
- **Data isolation:** the installer ships no browser profile, IndexedDB,
  localStorage, backup, export, CSV, log, or settings. On first launch Chrome/
  Edge creates a brand-new profile for that Windows user; TRADE COMMAND creates
  its own IndexedDB (`trade-command`, schema v3) under
  `http://localhost:4174/`. The dedicated profile is separate from the friend's
  normal browser profile and separate for each Windows user account.
- **Completely empty first run:** a fresh database contains zero accounts, zero
  trades, zero ledger entries, zero instruments, and zero daily stats. No
  preconfigured account, broker name, prop-firm name, or balance is seeded.
  The app shows a simple bilingual welcome screen and prompts the user to create
  the first account through the existing account dialog; after creation it
  refreshes into the normal overview. Existing databases that already contain
  accounts are left untouched and bypass the welcome screen. Welcome text is
  English/Persian with RTL support, and the empty state works offline.
- **Port 4174** is used by the installed distribution instead of the development
  server's port 4173. This lets the package coexist with the owner's personal
  development app and made safe testing possible without stopping or touching
  the personal server/window on 4173. The origin difference does not affect app
  features because all manifest/service-worker paths are relative.
- **Uninstall:** `[UninstallRun]` launches `support\StopApp.vbs` hidden. It
  terminates only (a) `node.exe` whose command line contains the installed
  `server\serve.mjs` or bundled runtime path, and (b) Chrome/Edge processes
  whose command line contains this package's dedicated profile path. The
  uninstaller always removes installed files, shortcuts, and its registry
  entry. For local app data (`%LOCALAPPDATA%\TRADE COMMAND`, containing the
  dedicated browser profile/database and lock file), `[Code]` handles
  `CurUninstallStepChanged`: an interactive uninstall shows a Yes/No prompt
  asking whether to permanently delete local application data, with **No as the
  default button** (`MB_DEFBUTTON2`) so data is kept unless explicitly deleted.
  Choosing Yes deletes the folder at `usPostUninstall`; choosing No keeps it.
  `UninstallSilent` (`/SILENT` or `/VERYSILENT`) is checked first, so
  silent/unattended uninstall never prompts and always keeps local data. The
  old unconditional `[UninstallDelete]` rule was removed.

### Package contents and privacy verification

- Stage compiled into the installer: **72 files**.
  - 67 static app files (`app/`): `index.html`, `manifest.webmanifest`, `sw.js`,
    all `styles/*.css` (including the new `styles/welcome.css`), all
    `src/**/*.js` (including the new `src/ui/welcome-view.js`), and the 5 runtime
    icons. **All 67 hashes match the corresponding source project files exactly**
    (`Mismatches=0`).
  - `launcher/TradeCommand.vbs`, `server/serve.mjs`, `support/StopApp.vbs`,
    `runtime/node.exe`, `runtime/LICENSE-node.txt`.
- Explicitly **excluded** from the installer:
  - `.git/`, `tests/`, `README.md`, `PROJECT_STATUS.md`, `package.json`,
    `src/psychology/README.md`, and all development-only `scripts/` files
    (icon generator, dev shortcut installer, dev server source is only used to
    generate the restricted server wrapper).
  - Any CSV, JSON backup/export, log, database/SQLite, browser profile,
    IndexedDB, localStorage, cookies, download, or personal configuration file.
- Build-time sanitizer rejects any staged file outside the allowed runtime
  extensions or any path matching dev/personal-data segments.
- Setup.exe binary scan for personal user-profile path patterns (redacted),
  `trade-command-dist`, `PROJECT_STATUS`, `README.md`, `\.git`, `IndexedDB`,
  `Local Storage`, `test\helpers`, `Zora FX`, `Two-Step Classic`, and
  `localhost:4173` (ASCII and UTF-16LE): **0 matches**.
- Staged app scan for `Zora FX`, `Two-Step Classic`,
  `ensureInitialAccount`, `createInitialAccount`, and
  `DEFAULT_ACCOUNT_SETTINGS`: **0 matches**. Automated test
  `tests/empty-first-run.test.js` enforces this for all production `src/**/*.js`
  files. Example legacy data used to test existing-database compatibility lives
  only in `tests/helpers/legacy-fixture.js` and is not packaged.
- No owner name, email, account, trade, balance, export, or personal setting is
  included. There are no preconfigured accounts, brokers, prop firms, or
  balances in the package; the first account is created by the user.

### Safe install / launch / offline / uninstall verification

The final Setup.exe was installed and tested on this Windows 10 x64 computer in
an isolated per-user install. The owner's personal desktop shortcut was backed
up first and restored byte-identically after every test; no owner database,
default Chrome profile, or personal launcher files were opened or modified, and
no process/data on port 4173 was touched. At the start of this final test run
the personal 4173 server was not running, and it was not started or altered by
testing.

- **Fresh silent install:** exit code `0`, ~`14.3 s`, per-user mode
  (`HKEY_CURRENT_USER`, no admin). Installed at
  `%LOCALAPPDATA%\Programs\TRADE COMMAND` with **74 files**: all 72 staged files
  (67 app files hash-matching source) plus Inno Setup's `unins000.exe` and
  `unins000.dat` (105,449,933 bytes total). Desktop shortcut, Start Menu folder
  with app + uninstall shortcuts, and Apps & Features uninstall entry created.
- **Installed launch:** desktop shortcut launched the packaged app window titled
  `Welcome · TRADE COMMAND` in a dedicated Chrome process using
  `--app=http://localhost:4174/` and the dedicated profile
  `%LOCALAPPDATA%\TRADE COMMAND\Profile` (the empty-state title proved the
  installed profile was showing the welcome screen, not an overview).
  `runtime\node.exe` served the installed `app\` on port 4174.
- **Fresh empty first-run / first-account / offline end-to-end test**
  (`verify-package-offline.mjs`, headless Chrome with a fresh verification
  profile against the installed package server on 4174):
  - Online: page title `Welcome · TRADE COMMAND`, service worker controlled,
    cache `trade-command-shell-v10` present with **66 entries**, IndexedDB
    `trade-command` v3 with all six stores.
  - Fresh database counts: `accounts: 0`, `trades: 0`, `ledgerEntries: 0`,
    `dailyStats: 0`, `instruments: 0`; zero account options; welcome view
    visible, dashboard/loading hidden, app shell in empty state; no
    `Zora FX` / `Two-Step Classic` text anywhere on the page.
  - Persian welcome before any account exists (real language selector):
    `lang="fa"`, `dir="rtl"`, page title `شروع کار`, heading
    `اولین حساب معاملاتی خود را بسازید`, button `ساختن اولین حساب`, and still
    zero stored accounts.
  - Welcome CTA opened the existing **New account** dialog with an empty name
    field. Submitted `Verification Account` (Personal, USD, `5000.00`, risk
    `1%`) through the real form: welcome hidden, dashboard visible, account
    selector `Verification Account · USD`, balance `$5,000.00`, base risk
    `1.00%`, ledger `1 entry`; database `accounts: 1`, `trades: 0`,
    `ledgerEntries: 1`, `dailyStats: 0`, `instruments: 0`, stored account
    fields `Personal`/`USD`/`500000` cents.
  - Switched to Persian through the real UI control (`lang="fa"`, `dir="rtl"`),
    put Chrome offline, and reloaded: shell loaded from the service worker
    (`trade-command-shell-v10`, 66 entries), Persian RTL preserved, welcome
    stayed hidden, dashboard visible, `Verification Account` and its database
    records preserved. **All checks passed: `pass: true`**; stored in
    `verification\offline-package-result.json`.
- **Interactive uninstall — keep data (default):**
  `interactive-uninstall-test.ps1 -DataChoice No` clicked Yes on Inno's
  `Are you sure you want to completely remove TRADE COMMAND...` confirmation,
  verified the custom prompt default button was **No** (`DefaultButtonId=7`,
  `PromptDefaultWasNo=true`), and clicked **No**. The installer removed the
  installed app folder, Start Menu group, desktop shortcut, and Inno uninstall
  registry entry, and `StopApp.vbs` stopped the running packaged server (port
  4174 no longer listening) and app browser processes. `%LOCALAPPDATA%\TRADE
  COMMAND` was preserved intact, including `keep-delete-marker.txt` and nested
  profile sentinel. Result stored in `verification\uninstall-keep-result.json`.
- **Reinstall over kept data:** silent reinstall exit code `0`; existing
  `%LOCALAPPDATA%\TRADE COMMAND` marker/data remained untouched (installer does
  not wipe existing local data).
- **Interactive uninstall — delete data (explicit Yes):**
  `interactive-uninstall-test.ps1 -DataChoice Yes` verified the same default-No
  prompt, then explicitly clicked **Yes**. Installed app folder, shortcuts,
  Inno registry entry, and the entire `%LOCALAPPDATA%\TRADE COMMAND` directory
  were removed. Result stored in `verification\uninstall-delete-result.json`.
- **Silent uninstall — keep data:** reinstalled, created
  `%LOCALAPPDATA%\TRADE COMMAND\keep-delete-marker.txt` and a nested
  `Profile\Default\sentinel.txt`, then ran
  `unins000.exe /VERYSILENT /NORESTART /LOG=...` (no `/SUPPRESSMSGBOXES`).
  Exit code `0` in ~`2.2 s` with no prompt shown; app folder, shortcuts, Start
  Menu folder, and Inno registry entry removed; both marker files and the local
  data directory remained intact. Log:
  `verification\setup-uninstall-silent.log`.
- **Post-test cleanup and owner protection:** the test-created
  `%LOCALAPPDATA%\TRADE COMMAND` directory (absent before testing), test
  profiles, and processes were removed; port 4174 has no listener; only the
  pre-existing owner Chrome default-profile entry remains in Apps & Features.
  Owner desktop shortcut was restored from backup with byte-identical SHA-256
  `55607ED1025EBF20890892A3A7ABB7B95D1159EBA8024560868F22F684BA8C3A` and
  original target/arguments.
- **Automated test suite:** `node --test` in the repository root:
  **165 pass, 0 fail** (159 pre-existing updated for explicit legacy test
  fixtures + 6 new tests in `tests/empty-first-run.test.js` covering empty
  DB/state, empty-safe dashboard model, first-account creation/persistence,
  existing-account preservation, welcome markup/service-worker precache, and
  absence of seeded names/helpers in production source).

### Security warning and limitations

- The Setup.exe is **not digitally signed** (`Get-AuthenticodeSignature`:
  `NotSigned`). When friends download it from the internet, Microsoft Defender
  SmartScreen may show **"Windows protected your PC"** because the publisher is
  unknown/unrecognized. They can click **More info → Run anyway**; this is the
  standard unsigned-app warning and does not mean the package contains malware.
  Signing requires a code-signing certificate and was not done.
- The installer requires 64-bit Windows compatible with Node.js x64 (tested on
  Windows 10 x64). Chrome or Edge is needed for the standalone app-window
  experience; Edge is present on standard Windows 10/11.
- Fixed local port `4174` must be free; if another program occupies it, the
  launcher shows a clear error asking to close that program.
- Data is local to each Windows user profile and this browser profile. There is
  no cloud sync; use the built-in JSON backup/restore to move data.
- Uninstalling **keeps local data by default**: the uninstaller asks whether to
  permanently delete local application data, defaults to **No**, and never
  deletes data in silent/unattended mode. Choosing Yes deletes the app's
  dedicated browser profile and local database; friends who want to be extra
  safe can export a JSON backup before uninstalling. The installer never
  deletes existing local data when installing/reinstalling over an existing
  install.
- The hidden server remains running after closing the app window until the
  computer restarts or TRADE COMMAND is uninstalled (same behavior as the
  personal launcher). No tray icon or stop button was added.
- No automatic update mechanism was added; sharing a newer Setup.exe installs
  over the same per-user app location and keeps the existing dedicated-profile
  data. Uninstalling also keeps data unless the user explicitly chooses Yes in
  the interactive uninstall prompt.
- Tested on this Windows 10 x64 machine with Chrome; a second clean physical
  machine, Edge-only fallback, and SmartScreen UI itself were not physically
  tested.
