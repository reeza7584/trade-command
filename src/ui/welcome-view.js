/**
 * First-run welcome screen shown when the local database has zero accounts.
 * All markup text lives in index.html so the static English/Persian dictionary
 * translates it; this module only controls visibility and the primary action.
 */

const WORKSPACE_VIEW_IDS = [
  'dashboard',
  'journal-view',
  'calculator-view',
  'instruments-view',
];

let refs = null;

function getRefs() {
  if (refs) {
    return refs;
  }

  const ids = ['welcome-view', 'welcome-create-button'];
  refs = {};
  for (const id of ids) {
    const element = document.getElementById(id);
    if (!element) {
      throw new Error(`Welcome markup is missing the "${id}" element.`);
    }
    refs[id] = element;
  }
  return refs;
}

export function showWelcomeView() {
  const elements = getRefs();
  elements['welcome-view'].hidden = false;
  document.querySelector('.app-shell')?.classList.add('is-empty');

  const loading = document.getElementById('dashboard-loading');
  if (loading) {
    loading.hidden = true;
  }
  const error = document.getElementById('app-error');
  if (error) {
    error.hidden = true;
  }
  for (const id of WORKSPACE_VIEW_IDS) {
    const view = document.getElementById(id);
    if (view) {
      view.hidden = true;
    }
  }
}

export function hideWelcomeView() {
  const elements = getRefs();
  elements['welcome-view'].hidden = true;
  document.querySelector('.app-shell')?.classList.remove('is-empty');
}

export function bindWelcomeAction(onCreate) {
  const elements = getRefs();
  elements['welcome-create-button'].addEventListener('click', () => {
    if (typeof onCreate === 'function') {
      onCreate();
    }
  });
}
