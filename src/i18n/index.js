import { en } from './en.js';
import { fa } from './fa.js';
import { staticFa } from './static-fa.js';
import { translateRuntimeMessageFa } from './runtime-fa.js';

export const LANGUAGES = Object.freeze(['en', 'fa']);
export const LANGUAGE_STORAGE_KEY = 'trade-command.language';
export const DEFAULT_LANGUAGE = 'en';

const DICTIONARIES = Object.freeze({ en, fa });
const STATIC_DICTIONARIES = Object.freeze({ en: null, fa: staticFa });

let currentLanguage = null;
let staticOriginalsCaptured = false;
const textOriginals = new WeakMap();
const textApplied = new WeakMap();
const attrOriginals = new WeakMap();
const attrApplied = new WeakMap();

function normalizeLanguage(value) {
  return value === 'fa' ? 'fa' : 'en';
}

function storageGet() {
  try {
    const storage = globalThis.localStorage;
    return storage ? storage.getItem(LANGUAGE_STORAGE_KEY) : null;
  } catch {
    return null;
  }
}

function storageSet(value) {
  try {
    const storage = globalThis.localStorage;
    if (storage) {
      storage.setItem(LANGUAGE_STORAGE_KEY, value);
    }
  } catch {
    // Storage can be unavailable in private or restricted contexts.
  }
}

function detectLanguage() {
  const stored = storageGet();
  if (stored === 'en' || stored === 'fa') {
    return stored;
  }
  return DEFAULT_LANGUAGE;
}

export function getLanguage() {
  if (currentLanguage === null) {
    currentLanguage = detectLanguage();
  }
  return currentLanguage;
}

export function getLocale() {
  return getLanguage() === 'fa' ? 'fa-IR' : 'en-US';
}

export function isRtl() {
  return getLanguage() === 'fa';
}

export function translateRuntimeMessage(message) {
  if (getLanguage() !== 'fa' || typeof message !== 'string') {
    return typeof message === 'string' ? message : '';
  }
  return translateRuntimeMessageFa(message);
}

export function t(key, params = {}) {
  const language = getLanguage();
  const dictionary = DICTIONARIES[language] ?? DICTIONARIES.en;
  let resolvedKey = key;
  const pluralValue = params?._count ?? params?.count;
  if (
    typeof pluralValue === 'number' &&
    (Object.hasOwn(dictionary, `${key}_one`) ||
      Object.hasOwn(dictionary, `${key}_other`))
  ) {
    resolvedKey = `${key}_${pluralValue === 1 ? 'one' : 'other'}`;
  }
  const template =
    dictionary[resolvedKey] ??
    DICTIONARIES.en[resolvedKey] ??
    dictionary[key] ??
    DICTIONARIES.en[key] ??
    key;
  return String(template).replace(/\{(\w+)\}/g, (match, name) =>
    Object.hasOwn(params, name) ? String(params[name]) : match,
  );
}

export function hasTranslation(key, language = getLanguage()) {
  return Object.hasOwn(DICTIONARIES[language] ?? {}, key);
}

export function applyDocumentLanguage(language = getLanguage()) {
  if (typeof document === 'undefined') {
    return;
  }
  const normalized = normalizeLanguage(language);
  document.documentElement.lang = normalized;
  document.documentElement.dir = normalized === 'fa' ? 'rtl' : 'ltr';
  const description = document.querySelector('meta[name="description"]');
  if (description) {
    const key = 'meta.description';
    if (!attrOriginals.has(description)) {
      attrOriginals.set(description, { content: description.getAttribute('content') ?? '' });
    }
    const originals = attrOriginals.get(description);
    description.setAttribute(
      'content',
      normalized === 'fa' ? t(key) : originals.content,
    );
  }
}

function normalizeText(value) {
  return value.replace(/\s+/g, ' ').trim();
}

function translateTextNode(node, language) {
  if (!staticOriginalsCaptured) {
    textOriginals.set(node, node.nodeValue);
  }
  const original = textOriginals.get(node);
  if (original === undefined) {
    // Nodes created or cloned dynamically are localized by the view layer.
    return;
  }
  const current = node.nodeValue;
  const lastApplied = textApplied.get(node);
  if (current !== original && current !== lastApplied) {
    // Leave dynamically updated content alone; views re-render with t().
    return;
  }
  if (language !== 'fa') {
    if (current !== original) {
      node.nodeValue = original;
    }
    textApplied.set(node, original);
    return;
  }
  const normalized = normalizeText(original);
  if (!normalized || !Object.hasOwn(staticFa, normalized)) {
    if (current !== original) {
      node.nodeValue = original;
    }
    textApplied.set(node, original);
    return;
  }
  const leading = original.match(/^\s*/)?.[0] ?? '';
  const trailing = original.match(/\s*$/)?.[0] ?? '';
  const translated = `${leading}${staticFa[normalized]}${trailing}`;
  node.nodeValue = translated;
  textApplied.set(node, translated);
}

const TRANSLATED_ATTRIBUTES = ['placeholder', 'aria-label', 'title'];

function translateElementAttributes(element, language) {
  if (!staticOriginalsCaptured) {
    let originals = attrOriginals.get(element);
    if (!originals) {
      originals = {};
      attrOriginals.set(element, originals);
    }
    for (const attr of TRANSLATED_ATTRIBUTES) {
      if (element.hasAttribute(attr) && !Object.hasOwn(originals, attr)) {
        originals[attr] = element.getAttribute(attr);
      }
    }
    return;
  }
  const originals = attrOriginals.get(element);
  if (!originals) {
    // Dynamically created elements are localized by the view layer.
    return;
  }
  let applied = attrApplied.get(element);
  if (!applied) {
    applied = {};
    attrApplied.set(element, applied);
  }
  for (const attr of TRANSLATED_ATTRIBUTES) {
    if (!Object.hasOwn(originals, attr) || !element.hasAttribute(attr)) {
      continue;
    }
    const original = originals[attr];
    const current = element.getAttribute(attr);
    if (current !== original && current !== applied[attr]) {
      continue;
    }
    if (language !== 'fa') {
      if (current !== original) {
        element.setAttribute(attr, original);
      }
      applied[attr] = original;
      continue;
    }
    const normalized = normalizeText(original);
    const translated = Object.hasOwn(staticFa, normalized)
      ? staticFa[normalized]
      : original;
    if (current !== translated) {
      element.setAttribute(attr, translated);
    }
    applied[attr] = translated;
  }
}

function walkRoot(root, language) {
  if (!root) {
    return;
  }
  if (root.nodeType === 3) {
    translateTextNode(root, language);
    return;
  }
  if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) {
    return;
  }

  if (root.nodeType === 1) {
    const tag = root.tagName?.toLowerCase();
    if (tag === 'script' || tag === 'style') {
      return;
    }
    translateElementAttributes(root, language);
  }

  if (root.content && root.tagName?.toLowerCase() === 'template') {
    walkRoot(root.content, language);
    return;
  }

  for (const child of Array.from(root.childNodes ?? [])) {
    walkRoot(child, language);
  }
}

/**
 * Applies static HTML translations (and restores original English) for the
 * document shell. Dynamic views are re-rendered with t() after a language
 * change, so their content never depends on this reverse lookup.
 */
export function applyStaticTranslations(root = document, language = getLanguage()) {
  if (typeof document === 'undefined' || !root) {
    return;
  }
  const normalized = normalizeLanguage(language);
  if (!staticOriginalsCaptured) {
    // Capture originals across the whole document once, including templates.
    walkRoot(root, 'en');
    staticOriginalsCaptured = true;
  }
  walkRoot(root, normalized);
}

export function setLanguage(language, { persist = true } = {}) {
  const normalized = normalizeLanguage(language);
  currentLanguage = normalized;
  if (persist) {
    storageSet(normalized);
  }
  applyDocumentLanguage(normalized);
  return normalized;
}

export function resetLanguageCacheForTests() {
  currentLanguage = null;
  staticOriginalsCaptured = false;
}

export { en, fa, staticFa };
