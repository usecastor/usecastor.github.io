/**
 * Shared alpine daylight / alpine night theme controller.
 *
 * The zero-FOUC bootstrap in Layout.astro has already painted the correct
 * `data-theme` before this runs; this module owns subsequent toggles:
 * explicit localStorage overrides, OS prefers-color-scheme live syncing,
 * theme-color meta updates, and the `castor:themechange` broadcast that all
 * canvases and interactive graphics listen to.
 */

const KEY = 'castor-theme';
const LIGHT_META = '#fafafa';
const DARK_META = '#09090b';

type Theme = 'light' | 'dark';

function storedTheme(): Theme | null {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'light' || v === 'dark' ? v : null;
  } catch {
    return null;
  }
}

function systemTheme(): Theme {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function currentTheme(): Theme {
  return (document.documentElement.dataset.theme as Theme) || systemTheme();
}

function syncMeta(theme: Theme) {
  const meta =
    document.querySelector<HTMLMetaElement>('meta[name="theme-color"]') ??
    (() => {
      const m = document.createElement('meta');
      m.setAttribute('name', 'theme-color');
      document.head.appendChild(m);
      return m;
    })();
  meta.setAttribute('content', theme === 'dark' ? DARK_META : LIGHT_META);
}

function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
  syncMeta(theme);
}

/** Flip to the opposite theme, persist the explicit override, and broadcast. */
export function toggleTheme() {
  const next: Theme = currentTheme() === 'dark' ? 'light' : 'dark';
  try {
    localStorage.setItem(KEY, next);
  } catch {
    // Storage unavailable (private mode): session-only flip still applies.
  }
  applyTheme(next);
  window.dispatchEvent(new CustomEvent('castor:themechange', { detail: { theme: next } }));
}

/** Reflect the active theme in a toggle button's pressed/label state. */
export function syncToggle(button: HTMLButtonElement | null, theme: Theme) {
  if (!button) return;
  const dark = theme === 'dark';
  button.setAttribute('aria-pressed', String(dark));
  button.setAttribute(
    'aria-label',
    dark ? 'Switch to daylight mode' : 'Switch to night mode',
  );
}

export function initTheme(): Theme {
  const theme = currentTheme();
  syncMeta(theme);

  // Follow OS theme changes live, but only while no explicit override exists.
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  const onSystemChange = () => {
    if (storedTheme()) return;
    const next = mq.matches ? 'dark' : 'light';
    applyTheme(next);
    window.dispatchEvent(new CustomEvent('castor:themechange', { detail: { theme: next } }));
  };
  if (typeof mq.addEventListener === 'function') {
    mq.addEventListener('change', onSystemChange);
  }

  return theme;
}