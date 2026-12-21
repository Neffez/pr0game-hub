import { ref } from 'vue';

/**
 * Look of the hub: 'classic' (the default) or 'space' (the style of the pr0game tools). The choice belongs to the
 * account (`theme` of /api/auth/me, set with POST /api/auth/theme); a copy in localStorage lets the inline script in
 * index.html set the class `space` on <html> before the first paint, so no frame shows the wrong look.
 */
export const THEMES = ['classic', 'space'] as const;
export type Theme = (typeof THEMES)[number];

/** Key of the copy, read by the inline script in index.html (keep both in step). */
export const THEME_KEY = 'hub.theme';
/** `theme-color` of the browser chrome per look: the page background. */
export const THEME_COLORS: Record<Theme, string> = { classic: '#0d1117', space: '#06060a' };

export const isTheme = (value: unknown): value is Theme => (THEMES as readonly unknown[]).includes(value);

/** What the page shows now (the inline script may have set it before the app started). */
export const theme = ref<Theme>(typeof document !== 'undefined' && document.documentElement.classList?.contains('space') ? 'space' : 'classic');

/** Shows a look (class on <html>, browser colour) and keeps it as this device's copy; anything unknown is classic. */
export function applyTheme(value: unknown) {
  const next: Theme = isTheme(value) ? value : 'classic';
  theme.value = next;
  const root = document.documentElement;
  root.classList.toggle('space', next === 'space');
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLORS[next]);
  try {
    if (next === 'classic') localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, next);
  } catch {
    // private mode or storage full: the look still applies, the next load starts classic
  }
}

/** Value of a CSS variable of the current look (chart colours), with a fallback outside the browser. */
export function cssVar(name: string, fallback: string) {
  if (typeof document === 'undefined' || typeof getComputedStyle !== 'function') return fallback;
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}
