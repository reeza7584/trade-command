import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { posix, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));

function readRootFile(relativePath) {
  return readFileSync(resolve(ROOT, relativePath), 'utf8');
}

function toFileSystemPath(relativePath) {
  return relativePath.replace(/^\.\//, '');
}

function extractPrecachePaths() {
  const source = readRootFile('sw.js');
  const block = source.match(/const PRECACHE_PATHS = \[([\s\S]*?)\];/);
  assert.ok(block, 'sw.js should declare PRECACHE_PATHS');
  return [...block[1].matchAll(/'([^']+)'/g)].map((match) => match[1]);
}

test('service worker precache list has no duplicates and all files exist', () => {
  const precachePaths = extractPrecachePaths();

  assert.equal(new Set(precachePaths).size, precachePaths.length);
  assert.ok(precachePaths.includes('./'));
  assert.ok(precachePaths.includes('./index.html'));
  assert.ok(precachePaths.includes('./manifest.webmanifest'));

  for (const relativePath of precachePaths) {
    if (relativePath === './') {
      continue;
    }

    assert.ok(relativePath.startsWith('./'), `${relativePath} should be relative`);
    assert.ok(
      existsSync(resolve(ROOT, toFileSystemPath(relativePath))),
      `${relativePath} should exist on disk`,
    );
  }
});

test('every ES module reachable from src/main.js is precached', () => {
  const precache = new Set(extractPrecachePaths());
  const importPattern =
    /(?:import|export)\s+(?:[^'"]*?\s+from\s+)?['"]([^'"]+)['"]/g;
  const queue = ['src/main.js'];
  const visited = new Set();

  while (queue.length > 0) {
    const current = queue.shift();
    if (visited.has(current)) {
      continue;
    }
    visited.add(current);

    assert.ok(existsSync(resolve(ROOT, current)), `${current} should exist`);
    assert.ok(precache.has(`./${current}`), `${current} should be precached`);

    const source = readRootFile(current);
    for (const match of source.matchAll(importPattern)) {
      const specifier = match[1];
      if (!specifier.startsWith('.')) {
        continue;
      }
      const resolved = posix.normalize(
        posix.join(posix.dirname(current), specifier),
      );
      queue.push(resolved);
    }
  }
});

test('index.html local assets and manifest icons are precached', () => {
  const precache = new Set(extractPrecachePaths());
  const html = readRootFile('index.html');

  const localReferences = [
    ...html.matchAll(/(?:href|src)="(\.\/[^"]+)"/g),
  ].map((match) => match[1]);

  assert.ok(localReferences.length > 0, 'index.html should reference local assets');
  for (const reference of localReferences) {
    assert.ok(precache.has(reference), `${reference} should be precached`);
    assert.ok(
      existsSync(resolve(ROOT, toFileSystemPath(reference))),
      `${reference} should exist`,
    );
  }

  assert.doesNotMatch(
    html,
    /<(?:link|script)[^>]+(?:href|src)="https?:\/\//,
    'app shell should not depend on remote assets',
  );

  const manifest = JSON.parse(readRootFile('manifest.webmanifest'));
  assert.equal(manifest.start_url, './');
  assert.equal(manifest.scope, './');
  assert.equal(manifest.display, 'standalone');

  for (const icon of manifest.icons) {
    assert.ok(precache.has(`./${icon.src}`), `${icon.src} should be precached`);
    assert.ok(existsSync(resolve(ROOT, icon.src)), `${icon.src} should exist`);
  }
});

test('PWA update lifecycle activates new workers, replaces old shell caches, and preserves data', () => {
  const sw = readRootFile('sw.js');
  assert.match(sw, /cache:\s*'reload'/);
  assert.match(sw, /self\.skipWaiting\(\)/);
  assert.match(sw, /self\.clients\.claim\(\)/);
  assert.match(sw, /key\.startsWith\('trade-command-shell-'\)/);
  assert.match(sw, /caches\.delete\(key\)/);
  assert.match(sw, /SKIP_WAITING/);
  assert.doesNotMatch(sw, /deleteDatabase|indexedDB/i);

  const pwa = readRootFile('src/app/pwa.js');
  assert.match(pwa, /updateViaCache:\s*'none'/);
  assert.match(pwa, /registration\.update\(\)/);
  assert.match(pwa, /controllerchange/);
  assert.match(pwa, /window\.location\.reload\(\)/);
  assert.match(pwa, /SKIP_WAITING/);
  assert.match(pwa, /visibilitychange/);
  assert.doesNotMatch(pwa, /deleteDatabase|indexedDB/i);
});

test('generated PNG icons have valid dimensions and signatures', () => {
  const icons = [
    ['assets/icons/icon-180.png', 180],
    ['assets/icons/icon-192.png', 192],
    ['assets/icons/icon-512.png', 512],
    ['assets/icons/icon-maskable-512.png', 512],
  ];

  for (const [relativePath, expectedSize] of icons) {
    const buffer = readFileSync(resolve(ROOT, relativePath));
    assert.deepEqual(
      [...buffer.subarray(0, 8)],
      [137, 80, 78, 71, 13, 10, 26, 10],
      `${relativePath} should be a PNG`,
    );
    assert.equal(buffer.readUInt32BE(16), expectedSize, `${relativePath} width`);
    assert.equal(buffer.readUInt32BE(20), expectedSize, `${relativePath} height`);
  }
});

test('desktop shortcut icon is a valid multi-size ICO built from the app mark', () => {
  const buffer = readFileSync(resolve(ROOT, 'assets/icons/trade-command.ico'));

  assert.equal(buffer.readUInt16LE(0), 0, 'ICO reserved field');
  assert.equal(buffer.readUInt16LE(2), 1, 'ICO type should be icon');
  const count = buffer.readUInt16LE(4);
  assert.ok(count >= 4, 'ICO should contain multiple sizes');

  const sizes = [];
  for (let index = 0; index < count; index += 1) {
    const entry = 6 + index * 16;
    const width = buffer[entry] === 0 ? 256 : buffer[entry];
    const height = buffer[entry + 1] === 0 ? 256 : buffer[entry + 1];
    const byteLength = buffer.readUInt32LE(entry + 8);
    const offset = buffer.readUInt32LE(entry + 12);

    assert.equal(width, height, 'ICO entries should be square');
    assert.ok(offset + byteLength <= buffer.length, 'ICO payload in bounds');
    assert.deepEqual(
      [...buffer.subarray(offset, offset + 8)],
      [137, 80, 78, 71, 13, 10, 26, 10],
      `ICO ${width}px entry should be a PNG`,
    );
    assert.equal(buffer.readUInt32BE(offset + 16), width);
    assert.equal(buffer.readUInt32BE(offset + 20), height);
    sizes.push(width);
  }

  for (const expected of [16, 32, 48, 256]) {
    assert.ok(sizes.includes(expected), `ICO should include ${expected}px`);
  }
});
