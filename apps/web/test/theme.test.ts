// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { session } from '../src/api';
import { applyTheme, theme, THEME_COLORS, THEME_KEY } from '../src/theme';

const html = document.documentElement;
const meta = () => document.querySelector('meta[name="theme-color"]')!;

beforeEach(() => {
  html.className = '';
  localStorage.clear();
  document.head.innerHTML = '<meta name="theme-color" content="#0d1117">';
  theme.value = 'classic';
});
afterEach(() => vi.unstubAllGlobals());

describe('applyTheme', () => {
  it('switches the class on <html>, the browser colour and the device copy', () => {
    applyTheme('space');
    expect(html.classList.contains('space')).toBe(true);
    expect(theme.value).toBe('space');
    expect(meta().getAttribute('content')).toBe(THEME_COLORS.space);
    expect(localStorage.getItem(THEME_KEY)).toBe('space');

    applyTheme('classic');
    expect(html.classList.contains('space')).toBe(false);
    expect(theme.value).toBe('classic');
    expect(meta().getAttribute('content')).toBe('#0d1117');
    expect(localStorage.getItem(THEME_KEY)).toBeNull();
  });

  it('treats anything unknown (or a missing value) as classic', () => {
    applyTheme('space');
    applyTheme(undefined);
    expect(html.classList.contains('space')).toBe(false);
    applyTheme('space');
    applyTheme('dark');
    expect(theme.value).toBe('classic');
  });
});

describe('inline script of index.html', () => {
  const source = readFileSync(join(__dirname, '../index.html'), 'utf8').match(/<script>([\s\S]*?)<\/script>/)![1];
  const run = () => new Function(source)();

  it('shows the stored look before the app starts, classic without one', () => {
    run();
    expect(html.classList.contains('space')).toBe(false);
    expect(meta().getAttribute('content')).toBe('#0d1117');
    localStorage.setItem(THEME_KEY, 'space');
    run();
    expect(html.classList.contains('space')).toBe(true);
    expect(meta().getAttribute('content')).toBe(THEME_COLORS.space);
  });

  it('reads the key the app writes', () => {
    expect(source).toContain(`'${THEME_KEY}'`);
    expect(source).toContain(THEME_COLORS.space);
  });
});

describe('loadMe', () => {
  const answer = (theme: string | undefined) =>
    vi.stubGlobal('fetch', async () =>
      new Response(JSON.stringify({ user: { id: 1, username: 'u', isAdmin: false, lang: 'de', dateFormat: 'auto', tours: { enabled: false, seen: [] }, theme }, groups: [] }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );

  it("takes the account's look over this device's copy", async () => {
    const { loadMe } = await import('../src/api');
    answer('space');
    await loadMe();
    expect(html.classList.contains('space')).toBe(true);
    expect(localStorage.getItem(THEME_KEY)).toBe('space');

    // switched back on another device: this one follows on the next load
    answer('classic');
    await loadMe();
    expect(html.classList.contains('space')).toBe(false);
    expect(localStorage.getItem(THEME_KEY)).toBeNull();
    expect(session.me?.user?.theme).toBe('classic');
  });
});
