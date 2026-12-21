// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { applyTexts, bindLang, copy, fmtNum, initTexts, lang, setLang, setTheme, storedLang, storedTheme, t, theme } from '../shared/shell.js';

const TEXTS = { de: { title: 'Rechner', hello: 'Hallo {name}' }, en: { title: 'Calculator', hello: 'Hello {name}', onlyEn: 'English only' } };

describe('tool shell', () => {
  beforeEach(() => localStorage.clear());

  it('takes the stored language, then the one of the loot calculator, else English', () => {
    vi.stubGlobal('navigator', { ...navigator, language: 'de-DE' });
    expect(storedLang()).toBe('en');
    vi.unstubAllGlobals();
    localStorage.setItem('pr0loot.lang.v1', JSON.stringify('de'));
    expect(storedLang()).toBe('de');
    localStorage.setItem('pr0tools.lang', JSON.stringify('en'));
    expect(storedLang()).toBe('en');
    localStorage.setItem('pr0tools.lang', JSON.stringify('xx'));
    expect(storedLang()).toBe('de'); // invalid choice: the loot calculator's one still counts
  });

  it('fills placeholders, falls back to English and merges the shared header texts', () => {
    localStorage.setItem('pr0tools.lang', JSON.stringify('de'));
    expect(initTexts(TEXTS)).toBe('de');
    expect(t('hello', { name: 'Rolf' })).toBe('Hallo Rolf');
    expect(t('onlyEn')).toBe('English only');
    expect(t('share')).toBe('Link teilen');
    expect(t('missing')).toBe('missing');
    setLang('en');
    expect(lang()).toBe('en');
    expect(JSON.parse(localStorage.getItem('pr0tools.lang')!)).toBe('en');
    setLang('fr');
    expect(lang()).toBe('en');
  });

  it('applies the static texts of the markup', () => {
    document.body.innerHTML = '<span data-t="title"></span><input data-t-ph="hello"><button data-t-tip="share" data-t-aria="share"></button>'
      + '<div id="langSeg"><button data-lang="de"></button><button data-lang="en"></button></div>';
    initTexts(TEXTS);
    setLang('de');
    applyTexts();
    expect(document.querySelector('span')!.textContent).toBe('Rechner');
    expect(document.querySelector('input')!.placeholder).toBe('Hallo {name}');
    expect(document.querySelector('button')!.getAttribute('data-tip')).toBe('Link teilen');
    expect(document.documentElement.lang).toBe('de');
    expect(document.title).toBe('Rechner · pr0game');
    expect(document.querySelector('[data-lang="de"]')!.getAttribute('aria-pressed')).toBe('true');
  });

  it('copies without the clipboard API and confirms in the toast', () => {
    document.body.innerHTML = '<div class="toast" id="toast"></div>';
    vi.stubGlobal('navigator', { ...navigator, clipboard: undefined });
    copy('https://example.org/#a=1', 'Link copied');
    expect(document.getElementById('toast')!.textContent).toBe('Link copied');
    expect(document.getElementById('toast')!.classList.contains('show')).toBe(true);
    vi.unstubAllGlobals();
  });

  it('formats numbers like the game', () => {
    expect(fmtNum(1234567, 'de')).toBe('1.234.567');
    expect(fmtNum(-1234.4, 'en')).toBe('-1,234');
  });

  it('switches between the space and the classic style next to the language switch', () => {
    expect(storedTheme()).toBe('space');
    document.body.innerHTML = '<div class="seg small" id="langSeg"><button data-lang="en"></button><button data-lang="de"></button></div>';
    document.documentElement.classList.add('space');
    initTexts(TEXTS);
    bindLang();
    const btn = document.getElementById('themeBtn')!;
    expect(btn.previousElementSibling?.id).toBe('langSeg');
    expect(btn.title).toBe('Classic style');
    expect(btn.getAttribute('aria-pressed')).toBe('true');
    const seen: string[] = [];
    document.addEventListener('pr0tools:theme', (e) => seen.push((e as CustomEvent<string>).detail));
    btn.click();
    expect(theme()).toBe('classic');
    expect(document.documentElement.classList.contains('space')).toBe(false);
    expect(storedTheme()).toBe('classic');
    expect(btn.title).toBe('New style');
    setTheme('space');
    expect(theme()).toBe('space');
    setTheme('neon');
    expect(theme()).toBe('space');
    expect(seen).toEqual(['classic', 'space']);
    // a second binding adds no second button
    bindLang();
    expect(document.querySelectorAll('#themeBtn')).toHaveLength(1);
  });
});
