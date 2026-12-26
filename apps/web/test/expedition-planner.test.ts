// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp, defineComponent, h, nextTick, shallowRef, type App } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import { UNIVERSE_DEFAULTS } from '@pr0hub/core/universe';
import { DEFAULT_UNITS } from '@pr0hub/core/units';
import { runWave } from '@pr0hub/expedition';
import type { PlanJob } from '../src/expeditionPlan';

const ctx = shallowRef({ universe: { slug: 'u', settings: UNIVERSE_DEFAULTS, deck: [] } });
vi.mock('../src/composables', async (original) => ({ ...(await original<object>()), useUni: () => ({ ctx, uni: shallowRef('u') }) }));
vi.mock('../src/live', async (original) => ({ ...(await original<object>()), useLiveReload: () => {} }));
vi.mock('../src/tours', () => ({ useAutoTour: () => {} }));
vi.mock('../src/api', async (original) => ({
  ...(await original<object>()),
  uniApi: async (_: string, path: string) => {
    if (path === '/imperium')
      return {
        empire: {
          time: 1000,
          data: { research: { 124: 9, 115: 10, 117: 8, 118: 6 }, planets: [{ name: 'Home', coords: { g: 1, s: 10, p: 5 }, type: 'planet', values: { 203: 30 } }] },
        },
        fleets: null,
      };
    if (path.startsWith('/stats')) return { rows: [{ rank: 1, points: 30_000_000, name: 'Top' }] };
    throw new Error('not synced');
  },
}));

const { default: ExpeditionPlanner } = await import('../src/components/ExpeditionPlanner.vue');
const { i18n, setLocale } = await import('../src/i18n');

/** The planner's worker without the battle engine, answering in the page's thread. */
class FakeWorker {
  onmessage: ((e: { data: unknown }) => void) | null = null;
  postMessage(job: PlanJob) {
    const baseline = job.baseline ? runWave(job.baseline, DEFAULT_UNITS).candidates[0] : null;
    this.onmessage?.({ data: { id: job.id, ...runWave(job, DEFAULT_UNITS), baseline } });
  }
  terminate() {}
}

let app: App;
let root: HTMLElement;
/** Lets the page load and its delayed search (250 ms) run. */
const settle = async () => {
  await vi.advanceTimersByTimeAsync(400);
  await nextTick();
};

beforeEach(async () => {
  vi.useFakeTimers();
  vi.stubGlobal('Worker', FakeWorker);
  setLocale('de');
  root = document.createElement('div');
  document.body.append(root);
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:p(.*)*', component: { render: () => null } }] });
  app = createApp(defineComponent({ render: () => h(ExpeditionPlanner, { slots: null }) })).use(router).use(i18n);
  app.mount(root);
  await settle();
});
afterEach(() => {
  app.unmount();
  document.body.replaceChildren();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('expedition planner', () => {
  it('plans with ships still to be built and shows what they bring', async () => {
    const row = root.querySelector('[data-tour="expo-plan-planned"]')!;
    expect(root.querySelector('.gain')).toBeNull();
    const select = row.querySelector('select')!;
    select.value = '203';
    select.dispatchEvent(new Event('change'));
    await nextTick();
    const input = row.querySelector('input')!;
    input.value = '3000';
    input.dispatchEvent(new Event('change'));
    await settle();
    const text = root.querySelector('.gain')!.textContent!.replace(/\s+/g, ' ');
    expect(text).toContain('Noch zu bauen: Großer Transporter');
    expect(text).toMatch(/\+\S+ .*DSE\/h/);
    expect(text).toContain('Baukosten nach etwa');

    row.querySelector<HTMLButtonElement>('.planned-x')!.click();
    await settle();
    expect(row.querySelector('input')).toBeNull();
    expect(root.querySelector('.gain')).toBeNull();
  });

  it('shows the best fleet of all ships and what is missing for it', async () => {
    const [own, any, escort] = root.querySelectorAll<HTMLButtonElement>('[data-tour="expo-plan-pool"] button');
    any.click();
    await settle();
    expect(root.querySelector('[data-tour="expo-plan-planned"]')).toBeNull();
    expect(root.querySelector('[data-tour="expo-plan-use"]')!.textContent).toContain('Sturmtransporter');
    expect(root.querySelector('.gain')!.textContent).toContain('Noch zu bauen:');
    expect(root.querySelector('.home-ship')).not.toBeNull();
    escort.click();
    await settle();
    expect(escort.classList.contains('active')).toBe(true);
    const lead = [...root.querySelectorAll('select')].find((s) => s.querySelector('option[value="best"]'))!;
    expect(lead.value).toBe('best');
    const fleet = root.querySelector('.fleet')!.textContent!;
    const escorts = [...lead.options].map((o) => o.textContent!).slice(3);
    expect(escorts.some((n) => fleet.includes(n))).toBe(true);
    any.click();
    await settle();
    expect(lead.value).toBe('auto');
    own.click();
    await settle();
    expect(root.querySelector('.gain')).toBeNull();
  });
});
