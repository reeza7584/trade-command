import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  detectPlatform,
  initInstallExperience,
  isStandaloneMode,
} from '../src/app/install.js';
import { initViewportCss } from '../src/app/viewport.js';
import { platformNoteKey } from '../src/ui/install-help-view.js';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const readRootFile = (relativePath) =>
  readFileSync(resolve(ROOT, relativePath), 'utf8');

test('mobile PWA shell metadata, manifest, and relative subpath-safe URLs', () => {
  const html = readRootFile('index.html');
  const manifest = JSON.parse(readRootFile('manifest.webmanifest'));
  const sw = readRootFile('sw.js');
  const pwa = readRootFile('src/app/pwa.js');

  const viewport = html.match(/<meta name="viewport" content="([^"]+)"/);
  assert.ok(viewport, 'viewport meta tag should exist');
  assert.match(viewport[1], /width=device-width/);
  assert.match(viewport[1], /initial-scale=1/);
  assert.match(viewport[1], /viewport-fit=cover/);
  assert.doesNotMatch(viewport[1], /user-scalable\s*=\s*no/);
  assert.doesNotMatch(viewport[1], /maximum-scale\s*=\s*1/);

  for (const meta of [
    '<meta name="theme-color" content="#0c2742">',
    '<meta name="mobile-web-app-capable" content="yes">',
    '<meta name="apple-mobile-web-app-capable" content="yes">',
    '<meta name="apple-mobile-web-app-status-bar-style" content="default">',
    '<meta name="apple-mobile-web-app-title" content="Trade Command">',
    '<link rel="apple-touch-icon" sizes="180x180" href="./assets/icons/icon-180.png">',
  ]) {
    assert.ok(html.includes(meta), `index.html should include ${meta}`);
  }

  assert.equal(manifest.id, './');
  assert.equal(manifest.start_url, './');
  assert.equal(manifest.scope, './');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.theme_color, '#0c2742');
  assert.equal(manifest.background_color, '#f2f5f7');
  const iconSizes = manifest.icons.map((icon) => icon.sizes);
  assert.ok(iconSizes.includes('192x192'));
  assert.ok(iconSizes.includes('512x512'));
  assert.ok(manifest.icons.some((icon) => icon.purpose === 'maskable'));

  // All shell, manifest, and service-worker references stay relative so the
  // app can be hosted at a domain root or under a static-host subpath.
  const referencePattern = /(?:href|src)="([^"]+)"/g;
  for (const match of html.matchAll(referencePattern)) {
    const reference = match[1];
    if (reference.startsWith('#') || reference.startsWith('data:')) {
      continue;
    }
    assert.ok(
      reference.startsWith('./'),
      `index.html reference should be relative: ${reference}`,
    );
  }
  for (const icon of manifest.icons) {
    assert.ok(!icon.src.startsWith('/'), `${icon.src} should be relative`);
  }

  const precacheBlock = sw.match(/const PRECACHE_PATHS = \[([\s\S]*?)\];/);
  assert.ok(precacheBlock);
  for (const match of precacheBlock[1].matchAll(/'([^']+)'/g)) {
    assert.ok(match[1].startsWith('./'), `${match[1]} should be relative`);
  }
  assert.match(sw, /new URL\(path, self\.registration\.scope\)/);
  assert.match(sw, /const CACHE_NAME = 'trade-command-shell-v11';/);
  assert.match(pwa, /navigator\.serviceWorker\.register\('\.\/sw\.js'/);
  assert.match(pwa, /scope:\s*'\.\/'/);
  assert.doesNotMatch(sw, /['"]\/(?:index\.html|styles\/|src\/|assets\/|sw\.js)/);
});

test('mobile stylesheet covers safe areas, touch targets, keyboard viewport, and RTL', () => {
  const css = readRootFile('styles/mobile.css');
  const html = readRootFile('index.html');

  assert.ok(
    html.indexOf('./styles/mobile.css') > html.indexOf('./styles/i18n.css'),
    'mobile.css should load after the base styles',
  );
  for (const needle of [
    'env(safe-area-inset-top',
    'env(safe-area-inset-bottom',
    'env(safe-area-inset-left',
    'env(safe-area-inset-right',
    '100dvh',
    '--visual-viewport-height',
    'overflow-x: clip',
    'font-size: 16px',
    'min-height: 44px',
    '@media (max-width: 640px)',
    'html[dir="rtl"] .nav-item',
    'text-align: center',
    '.install-help-button',
  ]) {
    assert.ok(css.includes(needle), `mobile.css should include ${needle}`);
  }
  assert.match(css, /\.modal-dialog[\s\S]*?overflow-y:\s*auto/);
});

test('install help markup includes Android, iOS, and offline/data guidance', () => {
  const html = readRootFile('index.html');
  for (const id of [
    'install-help-button',
    'install-help-dialog',
    'install-platform-note',
    'install-android-title',
    'install-ios-title',
    'install-offline-title',
    'install-app-button',
    'install-action-status',
    'install-help-close',
    'install-help-done',
  ]) {
    assert.ok(html.includes(`id="${id}"`), `index.html should include #${id}`);
  }
  assert.match(html, /Install app or Add to Home screen/);
  assert.match(html, /Tap the Share button/);
  assert.match(html, /Add to Home Screen/);
  assert.match(html, /separate local storage/);
  assert.match(html, /JSON backup/);
});

test('install platform detection handles Android, iOS, and desktop browsers', () => {
  assert.equal(
    detectPlatform({
      navigatorRef: {
        userAgent:
          'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131.0.0.0 Mobile Safari/537.36',
        platform: 'Linux armv8l',
        maxTouchPoints: 5,
      },
    }),
    'android',
  );
  assert.equal(
    detectPlatform({
      navigatorRef: {
        userAgent:
          'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1',
        platform: 'iPhone',
        maxTouchPoints: 5,
      },
    }),
    'ios',
  );
  assert.equal(
    detectPlatform({
      navigatorRef: {
        userAgent:
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15',
        platform: 'MacIntel',
        maxTouchPoints: 5,
      },
    }),
    'ios',
    'iPadOS desktop-class user agent should be detected with touch points',
  );
  assert.equal(
    detectPlatform({
      navigatorRef: {
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0',
        platform: 'Win32',
        maxTouchPoints: 0,
      },
    }),
    'desktop',
  );
  assert.equal(detectPlatform({ navigatorRef: null }), 'other');

  assert.equal(platformNoteKey('android'), 'install.platform.android');
  assert.equal(platformNoteKey('ios'), 'install.platform.ios');
  assert.equal(platformNoteKey('unknown'), 'install.platform.other');
});

test('installable-app detection recognizes standalone and iOS standalone modes', () => {
  assert.equal(
    isStandaloneMode({
      windowRef: { matchMedia: () => ({ matches: true }) },
      navigatorRef: {},
    }),
    true,
  );
  assert.equal(
    isStandaloneMode({
      windowRef: { matchMedia: () => ({ matches: false }) },
      navigatorRef: { standalone: true },
    }),
    true,
  );
  assert.equal(
    isStandaloneMode({
      windowRef: { matchMedia: () => ({ matches: false }) },
      navigatorRef: {},
    }),
    false,
  );
});

function createFakeWindow({ standalone = false } = {}) {
  const listeners = new Map();
  const mediaListeners = new Set();
  return {
    addEventListener(type, handler) {
      if (!listeners.has(type)) {
        listeners.set(type, new Set());
      }
      listeners.get(type).add(handler);
    },
    removeEventListener(type, handler) {
      listeners.get(type)?.delete(handler);
    },
    dispatch(type, event = {}) {
      for (const handler of listeners.get(type) ?? []) {
        handler(event);
      }
    },
    matchMedia() {
      return {
        matches: standalone,
        addEventListener(type, handler) {
          if (type === 'change') {
            mediaListeners.add(handler);
          }
        },
        removeEventListener(type, handler) {
          if (type === 'change') {
            mediaListeners.delete(handler);
          }
        },
      };
    },
    mediaListenerCount: () => mediaListeners.size,
  };
}

test('install prompt lifecycle captures beforeinstallprompt, prompts once, and tracks installation', async () => {
  const windowRef = createFakeWindow();
  const navigatorRef = {
    userAgent:
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131.0.0.0 Mobile Safari/537.36',
    platform: 'Linux armv8l',
    maxTouchPoints: 5,
  };
  const statuses = [];
  const install = initInstallExperience({
    windowRef,
    navigatorRef,
    onChange: (status) => statuses.push(status),
  });

  assert.equal(install.getPlatform(), 'android');
  assert.equal(install.canInstall(), false);
  assert.equal(install.isInstalled(), false);

  let prevented = false;
  let promptCalls = 0;
  windowRef.dispatch('beforeinstallprompt', {
    preventDefault() {
      prevented = true;
    },
    async prompt() {
      promptCalls += 1;
    },
    userChoice: Promise.resolve({ outcome: 'accepted' }),
  });

  assert.equal(prevented, true);
  assert.equal(install.canInstall(), true);
  assert.equal(statuses.at(-1).canInstall, true);

  const first = await install.promptInstall();
  assert.equal(first.outcome, 'accepted');
  assert.equal(promptCalls, 1);
  assert.equal(install.canInstall(), false, 'install prompt is single-use');

  const second = await install.promptInstall();
  assert.equal(second.outcome, 'unavailable');
  assert.equal(promptCalls, 1);

  windowRef.dispatch('appinstalled');
  assert.equal(install.isInstalled(), true);
  assert.equal(install.canInstall(), false);
  assert.equal(statuses.at(-1).installed, true);

  install.dispose();
  assert.equal(windowRef.mediaListenerCount(), 0);
  windowRef.dispatch('beforeinstallprompt', {
    preventDefault() {},
    prompt: async () => {},
    userChoice: Promise.resolve({ outcome: 'accepted' }),
  });
  assert.equal(install.canInstall(), false, 'disposed listener ignores events');
});

test('install prompt reports dismissed and failed outcomes without throwing', async () => {
  const dismissedWindow = createFakeWindow();
  const dismissed = initInstallExperience({
    windowRef: dismissedWindow,
    navigatorRef: { userAgent: 'Android', maxTouchPoints: 5 },
  });
  dismissedWindow.dispatch('beforeinstallprompt', {
    preventDefault() {},
    prompt: async () => {},
    userChoice: Promise.resolve({ outcome: 'dismissed' }),
  });
  assert.equal((await dismissed.promptInstall()).outcome, 'dismissed');
  dismissed.dispose();

  const failedWindow = createFakeWindow();
  const failed = initInstallExperience({
    windowRef: failedWindow,
    navigatorRef: { userAgent: 'Android', maxTouchPoints: 5 },
  });
  failedWindow.dispatch('beforeinstallprompt', {
    preventDefault() {},
    prompt: async () => {
      throw new Error('prompt unavailable');
    },
    userChoice: Promise.resolve({ outcome: 'accepted' }),
  });
  assert.equal((await failed.promptInstall()).outcome, 'failed');
  assert.equal(failed.canInstall(), false);
  failed.dispose();
});

test('standalone install mode starts as installed and the media change listener cleans up', () => {
  const windowRef = createFakeWindow({ standalone: true });
  const changes = [];
  const install = initInstallExperience({
    windowRef,
    navigatorRef: { userAgent: 'iPhone', platform: 'iPhone', maxTouchPoints: 5 },
    onChange: (status) => changes.push(status),
  });
  assert.equal(install.isInstalled(), true);
  assert.equal(install.canInstall(), false);
  assert.equal(install.getPlatform(), 'ios');
  assert.equal(windowRef.mediaListenerCount(), 1);
  install.dispose();
  assert.equal(windowRef.mediaListenerCount(), 0);
});

test('visual viewport helper publishes CSS variables and cleans up listeners', () => {
  const properties = new Map();
  const root = {
    style: {
      setProperty(name, value) {
        properties.set(name, value);
      },
    },
  };
  const windowListeners = new Map();
  const viewportListeners = new Map();
  const frames = [];
  const visualViewport = {
    height: 780,
    offsetTop: 0,
    addEventListener(type, handler) {
      viewportListeners.set(type, handler);
    },
    removeEventListener(type) {
      viewportListeners.delete(type);
    },
    dispatch(type) {
      viewportListeners.get(type)?.();
    },
  };
  const windowRef = {
    innerHeight: 800,
    visualViewport,
    documentElement: root,
    addEventListener(type, handler) {
      windowListeners.set(type, handler);
    },
    removeEventListener(type) {
      windowListeners.delete(type);
    },
    requestAnimationFrame(callback) {
      frames.push(callback);
      return frames.length;
    },
    cancelAnimationFrame() {},
  };

  const helper = initViewportCss({ windowRef, documentRef: { documentElement: root } });
  assert.equal(properties.get('--visual-viewport-height'), '780px');
  assert.equal(properties.get('--visual-viewport-top'), '0px');

  visualViewport.height = 420;
  visualViewport.offsetTop = 12;
  visualViewport.dispatch('resize');
  assert.equal(frames.length, 1);
  frames.shift()();
  assert.equal(properties.get('--visual-viewport-height'), '420px');
  assert.equal(properties.get('--visual-viewport-top'), '12px');

  windowRef.dispatchEvent = () => {};
  helper.update();
  assert.equal(properties.get('--visual-viewport-top'), '12px');

  helper.dispose();
  assert.equal(viewportListeners.size, 0);
  assert.equal(windowListeners.size, 0);
});
