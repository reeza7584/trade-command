/**
 * Registers the offline service worker and reports a truthful connection /
 * offline-readiness status to the shell. It never blocks app startup.
 */
export function initPwa({ onStatus = () => {} } = {}) {
  let disposed = false;
  let swReady = false;
  let swFailed = false;
  let watchedWorker = null;
  let workerStateHandler = null;
  let registration = null;
  let updateTimer = null;
  let reloadingForUpdate = false;
  let hadController = false;
  let lastUpdateCheck = 0;

  const supportsServiceWorker =
    'serviceWorker' in navigator && window.isSecureContext !== false;
  const UPDATE_CHECK_INTERVAL_MS = 15 * 60 * 1000;

  const emit = () => {
    if (disposed) {
      return;
    }

    const online = navigator.onLine !== false;

    if (!online) {
      if (swReady) {
        onStatus({
          state: 'offline',
          statusKey: 'pwa.offlineWorking',
          label: 'Offline · working locally',
        });
      } else if (swFailed || !supportsServiceWorker) {
        onStatus({
          state: 'offline',
          statusKey: 'pwa.offlineCacheUnavailable',
          label: 'Offline · cache unavailable',
        });
      } else {
        onStatus({
          state: 'offline',
          statusKey: 'pwa.offline',
          label: 'Offline',
        });
      }
      return;
    }

    if (swReady) {
      onStatus({
        state: 'ready',
        statusKey: 'pwa.ready',
        label: 'Offline ready',
      });
    } else if (swFailed || !supportsServiceWorker) {
      onStatus({
        state: 'local',
        statusKey: 'pwa.localOnly',
        label: 'Local only',
      });
    } else {
      onStatus({
        state: 'loading',
        statusKey: 'pwa.preparing',
        label: 'Preparing offline mode',
      });
    }
  };

  const checkForUpdate = ({ force = false } = {}) => {
    if (
      disposed ||
      !registration ||
      navigator.onLine === false
    ) {
      return;
    }
    const now = Date.now();
    if (!force && now - lastUpdateCheck < UPDATE_CHECK_INTERVAL_MS) {
      return;
    }
    lastUpdateCheck = now;
    registration.update().catch(() => {
      // Offline or temporarily unreachable update checks are non-fatal.
    });
  };

  const handleOnline = () => {
    emit();
    checkForUpdate({ force: true });
  };
  const handleOffline = () => emit();
  const handleVisibilityChange = () => {
    if (document.visibilityState === 'visible') {
      checkForUpdate();
    }
  };
  const handleControllerChange = () => {
    if (!hadController) {
      hadController = true;
      return;
    }
    if (disposed || reloadingForUpdate) {
      return;
    }
    // A newer service worker has taken control. Reload once so the page
    // switches to the new shell; local database and localStorage are untouched.
    reloadingForUpdate = true;
    window.location.reload();
  };

  window.addEventListener('online', handleOnline);
  window.addEventListener('offline', handleOffline);
  document.addEventListener('visibilitychange', handleVisibilityChange);

  const watchWorker = (worker) => {
    if (!worker) {
      return;
    }

    if (watchedWorker && workerStateHandler) {
      watchedWorker.removeEventListener('statechange', workerStateHandler);
    }

    watchedWorker = worker;
    workerStateHandler = () => {
      if (worker.state === 'activated') {
        swReady = true;
        emit();
      } else if (worker.state === 'installed') {
        if (navigator.serviceWorker.controller) {
          worker.postMessage({ type: 'SKIP_WAITING' });
        }
      } else if (worker.state === 'redundant') {
        swFailed = true;
        emit();
      }
    };
    worker.addEventListener('statechange', workerStateHandler);
    workerStateHandler();
  };

  if (supportsServiceWorker) {
    hadController = Boolean(navigator.serviceWorker.controller);
    navigator.serviceWorker.addEventListener(
      'controllerchange',
      handleControllerChange,
    );
  }

  const register = async () => {
    if (disposed) {
      return;
    }

    if (!supportsServiceWorker) {
      swFailed = true;
      emit();
      return;
    }

    try {
      registration = await navigator.serviceWorker.register('./sw.js', {
        scope: './',
        updateViaCache: 'none',
      });

      registration.addEventListener('updatefound', () => {
        const installing = registration.installing;
        if (!installing) {
          return;
        }
        watchWorker(installing);
        const stateHandler = () => {
          if (
            installing.state === 'installed' &&
            navigator.serviceWorker.controller
          ) {
            installing.postMessage({ type: 'SKIP_WAITING' });
          }
          if (
            installing.state === 'activated' ||
            installing.state === 'redundant'
          ) {
            installing.removeEventListener('statechange', stateHandler);
          }
        };
        installing.addEventListener('statechange', stateHandler);
        stateHandler();
      });

      if (registration.waiting && navigator.serviceWorker.controller) {
        registration.waiting.postMessage({ type: 'SKIP_WAITING' });
      }

      if (registration.active) {
        swReady = true;
        emit();
      } else {
        watchWorker(registration.installing ?? registration.waiting);
        navigator.serviceWorker.ready
          .then(() => {
            if (!disposed) {
              swReady = true;
              emit();
            }
          })
          .catch(() => {
            if (!disposed) {
              swFailed = true;
              emit();
            }
          });
      }

      checkForUpdate({ force: true });
      if (updateTimer === null) {
        updateTimer = window.setInterval(
          () => checkForUpdate(),
          UPDATE_CHECK_INTERVAL_MS,
        );
      }
    } catch (error) {
      console.warn(
        'TRADE COMMAND: offline cache registration failed. The app still works locally.',
        error,
      );
      swFailed = true;
      emit();
    }
  };

  emit();

  if (document.readyState === 'complete') {
    register();
  } else {
    window.addEventListener('load', register, { once: true });
  }

  const dispose = () => {
    disposed = true;
    window.removeEventListener('online', handleOnline);
    window.removeEventListener('offline', handleOffline);
    window.removeEventListener('load', register);
    document.removeEventListener('visibilitychange', handleVisibilityChange);
    if (supportsServiceWorker) {
      navigator.serviceWorker.removeEventListener(
        'controllerchange',
        handleControllerChange,
      );
    }
    if (updateTimer !== null) {
      window.clearInterval(updateTimer);
      updateTimer = null;
    }
    if (watchedWorker && workerStateHandler) {
      watchedWorker.removeEventListener('statechange', workerStateHandler);
    }
  };

  return {
    dispose,
    refresh: emit,
  };
}
