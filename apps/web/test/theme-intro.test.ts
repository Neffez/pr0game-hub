// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp, defineComponent, h, nextTick } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import { session, type Me } from '../src/api';
import ThemeIntro from '../src/components/ThemeIntro.vue';
import ThemeIntroReset from '../src/components/ThemeIntroReset.vue';
import ThemePreview from '../src/components/ThemePreview.vue';
import { i18n, setLocale } from '../src/i18n';
import { theme, THEME_KEY } from '../src/theme';

const user = (themeAsked: boolean | undefined): Me['user'] => ({
  id: 1, username: 'u', isAdmin: false, lang: 'de', dateFormat: 'auto', tours: { enabled: false, seen: [] }, theme: 'classic', themeAsked,
});

async function settle() {
  for (let i = 0; i < 4; i++) {
    await new Promise((r) => setTimeout(r, 0));
    await nextTick();
  }
}

describe('introduction of the new look', () => {
  let calls: { url: string; body: unknown }[];
  let app: ReturnType<typeof createApp> | null = null;
  const dialog = () => document.querySelector('[role="dialog"]');
  const button = (text: string) => [...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === text)!;

  async function mount(path = '/') {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/', component: { render: () => null } },
        { path: '/login', component: { render: () => null }, meta: { public: true } },
      ],
    });
    await router.push(path);
    const root = document.createElement('div');
    document.body.appendChild(root);
    app = createApp(defineComponent({ render: () => h(ThemeIntro) })).use(i18n).use(router);
    app.mount(root);
    await settle();
  }

  beforeEach(() => {
    setLocale('de');
    calls = [];
    document.documentElement.className = '';
    localStorage.clear();
    theme.value = 'classic';
    vi.stubGlobal('fetch', async (url: RequestInfo | URL, init?: RequestInit) => {
      calls.push({ url: String(url), body: init?.body ? JSON.parse(String(init.body)) : null });
      return new Response(JSON.stringify({ ok: true }), { headers: { 'content-type': 'application/json' } });
    });
  });
  afterEach(() => {
    app?.unmount();
    app = null;
    document.body.innerHTML = '';
    vi.unstubAllGlobals();
  });

  it('comes for a member without a choice; taking the new look applies and stores it, then it is gone', async () => {
    session.me = { user: user(false), groups: [] };
    await mount();
    expect(dialog()).not.toBeNull();
    expect(dialog()!.textContent).toContain('Konto → Allgemein');
    button('Neuen Stil nehmen').click();
    await settle();
    expect(document.documentElement.classList.contains('space')).toBe(true);
    expect(localStorage.getItem(THEME_KEY)).toBe('space');
    expect(calls).toEqual([{ url: expect.stringMatching(/\/api\/auth\/theme$/), body: { theme: 'space' } }]);
    expect(session.me.user!.themeAsked).toBe(true);
    expect(dialog()).toBeNull();
  });

  it('staying classic, or just closing it, is an answer too', async () => {
    session.me = { user: user(false), groups: [] };
    await mount();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await settle();
    expect(dialog()).toBeNull();
    expect(document.documentElement.classList.contains('space')).toBe(false);
    expect(calls.map((c) => c.body)).toEqual([{ theme: 'classic' }]);
    expect(session.me.user!.themeAsked).toBe(true);
  });

  it("an admin showing it again to their own account brings it back right away", async () => {
    session.me = { user: user(true), groups: [] };
    vi.stubGlobal('fetch', async (url: RequestInfo | URL, init?: RequestInit) => {
      calls.push({ url: String(url), body: init?.body ? JSON.parse(String(init.body)) : null });
      const body = String(url).endsWith('/admin/users') ? { users: [{ id: 1, username: 'u', theme: 'space', themeAsked: true }] } : { ok: true };
      return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } });
    });
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', component: { render: () => null } }] });
    await router.push('/');
    const root = document.createElement('div');
    document.body.appendChild(root);
    app = createApp(defineComponent({ render: () => [h(ThemeIntro), h(ThemeIntroReset)] })).use(i18n).use(router);
    app.mount(root);
    await settle();
    expect(dialog()).toBeNull();
    button('Erneut zeigen').click();
    await settle();
    expect(calls.at(-1)!.url).toMatch(/\/api\/admin\/users\/1\/theme-intro$/);
    expect(dialog()).not.toBeNull();
  });

  it('does not come once chosen, signed out or on public pages', async () => {
    session.me = { user: user(true), groups: [] };
    await mount();
    expect(dialog()).toBeNull();
    app!.unmount();
    session.me = { user: null, groups: [] };
    await mount();
    expect(dialog()).toBeNull();
    app!.unmount();
    session.me = { user: user(false), groups: [] };
    await mount('/login');
    expect(dialog()).toBeNull();
    expect(calls).toEqual([]);
  });
});

describe('style choice at sign-up', () => {
  it('marks the chosen tile and reports a click', async () => {
    const picked: string[] = [];
    const root = document.createElement('div');
    document.body.appendChild(root);
    const app = createApp(defineComponent({ render: () => h(ThemePreview, { modelValue: 'classic', 'onUpdate:modelValue': (v: string) => picked.push(v) }) })).use(i18n);
    app.mount(root);
    const tiles = root.querySelectorAll<HTMLButtonElement>('[role="radio"]');
    expect([...tiles].map((t) => t.getAttribute('aria-checked'))).toEqual(['true', 'false']);
    tiles[1].click();
    expect(picked).toEqual(['space']);
    app.unmount();
  });
});
