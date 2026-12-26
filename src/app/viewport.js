/**
 * Publishes the visual viewport height as a CSS custom property so dialogs and
 * focused fields stay usable when mobile on-screen keyboards or browser bars
 * shrink the visible area. Desktop behavior is unchanged.
 */
export function initViewportCss({
  windowRef = globalThis.window,
  documentRef = globalThis.document,
} = {}) {
  if (!windowRef || !documentRef) {
    return { update() {}, dispose() {} };
  }

  const root = documentRef.documentElement;
  if (!root?.style?.setProperty) {
    return { update() {}, dispose() {} };
  }

  const visualViewport = windowRef.visualViewport ?? null;
  let frame = null;
  let disposed = false;

  const update = () => {
    if (disposed) {
      return;
    }
    const height = visualViewport?.height ?? windowRef.innerHeight;
    if (Number.isFinite(height) && height > 0) {
      root.style.setProperty(
        '--visual-viewport-height',
        `${Math.round(height)}px`,
      );
    }
    const offsetTop = visualViewport?.offsetTop ?? 0;
    if (Number.isFinite(offsetTop)) {
      root.style.setProperty(
        '--visual-viewport-top',
        `${Math.round(offsetTop)}px`,
      );
    }
  };

  const schedule = () => {
    if (disposed || frame !== null) {
      return;
    }
    if (typeof windowRef.requestAnimationFrame === 'function') {
      frame = windowRef.requestAnimationFrame(() => {
        frame = null;
        update();
      });
    } else {
      frame = setTimeout(() => {
        frame = null;
        update();
      }, 0);
    }
  };

  update();
  if (typeof visualViewport?.addEventListener === 'function') {
    visualViewport.addEventListener('resize', schedule);
    visualViewport.addEventListener('scroll', schedule);
  }
  if (typeof windowRef.addEventListener === 'function') {
    windowRef.addEventListener('resize', schedule);
    windowRef.addEventListener('orientationchange', schedule);
  }

  return {
    update,
    dispose() {
      disposed = true;
      if (frame !== null) {
        if (typeof windowRef.cancelAnimationFrame === 'function') {
          windowRef.cancelAnimationFrame(frame);
        } else {
          clearTimeout(frame);
        }
        frame = null;
      }
      if (typeof visualViewport?.removeEventListener === 'function') {
        visualViewport.removeEventListener('resize', schedule);
        visualViewport.removeEventListener('scroll', schedule);
      }
      if (typeof windowRef.removeEventListener === 'function') {
        windowRef.removeEventListener('resize', schedule);
        windowRef.removeEventListener('orientationchange', schedule);
      }
    },
  };
}
