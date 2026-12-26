/**
 * Mobile installation helpers. Captures the browser's install prompt when one
 * is offered; guidance text remains available when it is not. No data leaves
 * the device and nothing here is required for the app to run.
 */

export function detectPlatform({ navigatorRef = globalThis.navigator } = {}) {
  if (!navigatorRef) {
    return 'other';
  }
  const userAgent = String(navigatorRef.userAgent ?? '');
  const platform = String(
    navigatorRef.platform ?? navigatorRef.userAgentData?.platform ?? '',
  );
  const touchPoints = Number(navigatorRef.maxTouchPoints ?? 0);

  if (/android/i.test(userAgent)) {
    return 'android';
  }
  if (
    /iphone|ipad|ipod/i.test(userAgent) ||
    (/mac/i.test(platform) && touchPoints > 1)
  ) {
    return 'ios';
  }
  if (/windows|macintosh|mac os x|linux|cros/i.test(userAgent) || /win|mac|linux/i.test(platform)) {
    return 'desktop';
  }
  return 'other';
}

export function isStandaloneMode({
  windowRef = globalThis.window,
  navigatorRef = globalThis.navigator,
} = {}) {
  if (
    navigatorRef?.standalone === true ||
    windowRef?.navigator?.standalone === true
  ) {
    return true;
  }
  try {
    const matchMedia = windowRef?.matchMedia;
    if (typeof matchMedia === 'function') {
      return Boolean(
        matchMedia.call(windowRef, '(display-mode: standalone)').matches,
      );
    }
  } catch {
    // matchMedia can be unavailable in tests or restricted webviews.
  }
  return false;
}

export function initInstallExperience({
  windowRef = globalThis.window,
  navigatorRef = globalThis.navigator,
  onChange = () => {},
} = {}) {
  let deferredPrompt = null;
  let installed = isStandaloneMode({ windowRef, navigatorRef });
  let disposed = false;

  const emit = () => {
    if (!disposed) {
      onChange({
        platform: detectPlatform({ navigatorRef }),
        canInstall: canInstall(),
        installed,
      });
    }
  };

  const canInstall = () => Boolean(deferredPrompt) && !installed;

  const handleBeforeInstallPrompt = (event) => {
    event.preventDefault?.();
    deferredPrompt = event;
    emit();
  };

  const handleAppInstalled = () => {
    deferredPrompt = null;
    installed = true;
    emit();
  };

  const handleDisplayModeChange = () => {
    const nowStandalone = isStandaloneMode({ windowRef, navigatorRef });
    if (nowStandalone !== installed) {
      installed = nowStandalone;
      emit();
    }
  };

  const displayModeQuery =
    typeof windowRef?.matchMedia === 'function'
      ? windowRef.matchMedia('(display-mode: standalone)')
      : null;
  const canListenToMedia = typeof displayModeQuery?.addEventListener === 'function';
  const canListenToLegacyMedia = typeof displayModeQuery?.addListener === 'function';

  if (typeof windowRef?.addEventListener === 'function') {
    windowRef.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    windowRef.addEventListener('appinstalled', handleAppInstalled);
  }
  if (canListenToMedia) {
    displayModeQuery.addEventListener('change', handleDisplayModeChange);
  } else if (canListenToLegacyMedia) {
    displayModeQuery.addListener(handleDisplayModeChange);
  }

  const promptInstall = async () => {
    if (!deferredPrompt || installed) {
      return { outcome: 'unavailable' };
    }
    const promptEvent = deferredPrompt;
    // A beforeinstallprompt event can only be prompted once.
    deferredPrompt = null;
    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      const outcome = choice?.outcome === 'accepted' ? 'accepted' : 'dismissed';
      emit();
      return { outcome };
    } catch {
      emit();
      return { outcome: 'failed' };
    }
  };

  const dispose = () => {
    disposed = true;
    if (typeof windowRef?.removeEventListener === 'function') {
      windowRef.removeEventListener(
        'beforeinstallprompt',
        handleBeforeInstallPrompt,
      );
      windowRef.removeEventListener('appinstalled', handleAppInstalled);
    }
    if (canListenToMedia) {
      displayModeQuery.removeEventListener('change', handleDisplayModeChange);
    } else if (canListenToLegacyMedia) {
      displayModeQuery.removeListener(handleDisplayModeChange);
    }
  };

  return {
    canInstall,
    getPlatform: () => detectPlatform({ navigatorRef }),
    isInstalled: () => installed,
    promptInstall,
    refresh: emit,
    dispose,
  };
}
