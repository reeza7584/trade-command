/* TRADE COMMAND service worker — app-shell precache for offline-first use. */

const CACHE_NAME = 'trade-command-shell-v11';

const PRECACHE_PATHS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './styles/tokens.css',
  './styles/base.css',
  './styles/shell.css',
  './styles/dashboard.css',
  './styles/journal.css',
  './styles/accounts.css',
  './styles/calculator.css',
  './styles/instruments.css',
  './styles/backup.css',
  './styles/daily-loss.css',
  './styles/welcome.css',
  './styles/i18n.css',
  './styles/mobile.css',
  './src/main.js',
  './src/app/app.js',
  './src/app/pwa.js',
  './src/app/install.js',
  './src/app/viewport.js',
  './src/app/version.js',
  './src/calculations/decimal.js',
  './src/calculations/errors.js',
  './src/calculations/money.js',
  './src/calculations/position-engine.js',
  './src/calculations/risk-engine.js',
  './src/i18n/index.js',
  './src/i18n/en.js',
  './src/i18n/fa.js',
  './src/i18n/runtime-fa.js',
  './src/i18n/static-fa.js',
  './src/domain/account.js',
  './src/domain/daily-loss.js',
  './src/domain/dates.js',
  './src/domain/instrument.js',
  './src/domain/ledger.js',
  './src/domain/trade.js',
  './src/db/schema.js',
  './src/db/transaction.js',
  './src/db/migrations.js',
  './src/db/idb.js',
  './src/db/accounts.js',
  './src/db/trades.js',
  './src/db/instruments.js',
  './src/db/daily-stats.js',
  './src/db/ledger.js',
  './src/db/backup.js',
  './src/backup/values.js',
  './src/backup/backup-format.js',
  './src/backup/csv.js',
  './src/journal/trade-stats.js',
  './src/ui/formatters.js',
  './src/ui/trade-list.js',
  './src/ui/daily-loss-view.js',
  './src/ui/dashboard-view.js',
  './src/ui/journal-view.js',
  './src/ui/calculator-view.js',
  './src/ui/risk-visual.js',
  './src/ui/instrument-view.js',
  './src/ui/account-view.js',
  './src/ui/ledger-view.js',
  './src/ui/backup-view.js',
  './src/ui/welcome-view.js',
  './src/ui/install-help-view.js',
  './src/ui/download.js',
  './assets/icons/icon.svg',
  './assets/icons/icon-180.png',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/icon-maskable-512.png',
];

function scopeUrl(path) {
  return new URL(path, self.registration.scope).href;
}

function offlineResponse() {
  return new Response(
    'TRADE COMMAND is offline and this resource is not available in the offline cache.',
    {
      status: 503,
      statusText: 'Service Unavailable',
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    },
  );
}

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      const requests = PRECACHE_PATHS.map(
        (path) => new Request(scopeUrl(path), { cache: 'reload' }),
      );
      await cache.addAll(requests);
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter(
            (key) =>
              key.startsWith('trade-command-shell-') && key !== CACHE_NAME,
          )
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;

  if (request.method !== 'GET') {
    return;
  }

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) {
    return;
  }

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);

      if (request.mode === 'navigate') {
        const cachedShell = await cache.match(scopeUrl('./index.html'));
        if (cachedShell) {
          return cachedShell;
        }

        try {
          return await fetch(request);
        } catch {
          return offlineResponse();
        }
      }

      const cached = await cache.match(request, { ignoreSearch: true });
      if (cached) {
        return cached;
      }

      try {
        return await fetch(request);
      } catch {
        return offlineResponse();
      }
    })(),
  );
});
