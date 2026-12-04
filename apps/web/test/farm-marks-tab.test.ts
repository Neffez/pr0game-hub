// @vitest-environment happy-dom
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp, defineComponent, h, nextTick, ref } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import type { FarmTarget } from '../src/apiTypes';
import { provideUni, type UniContext } from '../src/composables';
import { loadFarmMarks } from '../src/farmMarks';
import { i18n, loadLocale, setLocale } from '../src/i18n';
import FarmView from '../src/views/FarmView.vue';

const now = Math.floor(Date.now() / 1000);
const ctx = {
  universe: { id: 1, slug: 'u8', name: 'U8', deck: [], settings: { galaxies: 9, systems: 400, positions: 15, fleetSpeed: 2500, timezone: 'Europe/Berlin', gameUrl: '' } },
  group: { id: 1, name: 'A', role: 'member' }, members: [], me: { id: 1, username: 'me', isAdmin: false },
  own: { research: {}, planets: [{ name: 'Ares', type: 'planet', coords: { g: 1, s: 100, p: 12 } }] },
} as unknown as UniContext;

function target(s: number, name: string, status: string[]): FarmTarget {
  return {
    g: 1, s, p: 8, type: 'planet', name: null,
    player: { id: s, name, status, ally_tag: null, points: 1000 },
    report: { time: now - 600, resources: { 901: 100_000, 902: 0, 903: 0 }, count: 1 },
    levels: null, projected: { 901: 100_000, 902: 0, 903: 0 }, perHour: { 901: 0, 902: 0, 903: 0 }, full: { 901: false, 902: false, 903: false },
    loot: { 901: 50_000, 902: 0, 903: 0 },
    fleet: null, defense: null, lastBattle: null, inactivity: null, changes: { 1: null, 2: null, 5: null }, espionage: null,
    strength: { fleet: null, fleetFrom: null, defense: null, defenseFrom: null, grown: false }, fleetDebris: null, fleetLost: null,
  };
}
const mark = (id: number, s: number, player: string | null) => ({
  id, g: 1, s, p: 8, planet_type: 'planet', note: null, created_at: now - 3600, player_id: player ? s : null, player_name: player, planet_name: 'Kolonie',
});

async function settle() {
  for (let i = 0; i < 6; i++) {
    await new Promise((r) => setTimeout(r, 0));
    await nextTick();
  }
}

describe('farm finder: own farm list tab', () => {
  let root: HTMLElement;
  const farmCalls: number[] = [];

  beforeAll(async () => {
    await loadLocale('de');
    setLocale('de');
    localStorage.clear();
    // stored filters of the target list must not hide a marked target here
    localStorage.setItem('hub.farm.filter', JSON.stringify({ hideVacation: true, minLoot: 10_000_000 }));
    vi.stubGlobal('fetch', async (input: RequestInfo | URL) => {
      const url = String(input);
      const json = (body: unknown) => new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } });
      const farm = /\/farm\?days=(\d+)/.exec(url);
      if (farm) {
        farmCalls.push(Number(farm[1]));
        return json({
          targets: [target(101, 'Urlauber', ['vacation']), target(102, 'Fremder', [])],
          resourceSpeed: 1, speedSource: 'settings', storageFactor: 1, own: { points: null, from: null, time: null, ships: null }, rate: { m: 3, k: 2, source: 'default' }, days: Number(farm[1]), now,
        });
      }
      if (url.includes('/farm-marks')) return json([mark(1, 101, 'Urlauber'), mark(2, 300, 'Alt')]);
      return json([]);
    });
    await loadFarmMarks('u8');
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:uni/:page', component: { render: () => null } }] });
    await router.push('/u8/farm?tab=marks');
    root = document.createElement('div');
    document.body.append(root);
    createApp(defineComponent({ setup: () => { provideUni(ref(ctx)); return () => h(FarmView); } })).use(router).use(i18n).mount(root);
    await settle();
  });
  afterAll(() => vi.unstubAllGlobals());

  it('loads the 30 days of the spy priority', () => {
    expect(farmCalls).toEqual([30]);
  });

  it('shows marked targets with a report whatever the filters, and only those', () => {
    const rows = [...root.querySelectorAll('[data-tour="farm-marks"] tbody tr')].map((tr) => tr.querySelector('.farm-player')!.textContent!.trim());
    expect(rows).toEqual(['Urlauber']);
  });

  it('lists the marked targets without a report below', () => {
    const missing = root.querySelector('.marks-missing')!;
    expect(missing.textContent).toContain('Ohne Spionagebericht der letzten 30 Tage (1)');
    expect(missing.textContent).toContain('1:300:8');
    expect(missing.textContent).toContain('Alt');
  });
});
