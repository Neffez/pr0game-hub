// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import {
  IMAGE_WIDTH,
  applyHash,
  chartUrl,
  cleanState,
  drawChart,
  ellipsize,
  emptyState,
  encodeHash,
  fleetRows,
  podiumOrder,
  sideTone,
  wrapNames,
  type Chart,
  type ChartEntry,
  type ChartReport,
  type Ctx2D,
} from '../src/singleCharts';

const report: ChartReport = {
  lost: { attacker: 3280000, defender: 22261000 },
  debris: { metal: 3560500, crystal: 3109500 },
  loot: { metal: 100, crystal: 50, deuterium: 0 },
  moonChance: 20,
  moonCreated: true,
  moonDestruction: false,
  fleets: [
    { side: 'attacker', name: 'pUsteblUme', start: { 207: 6445, 202: 10 }, end: { 207: 6402 } },
    { side: 'defender', name: 'Arys', start: { 401: 100, 215: 3 }, end: { 401: 20 }, repaired: { 401: 50 } },
  ],
};

const entry = (rank: number, extra: Partial<ChartEntry> = {}): ChartEntry => ({
  rank,
  reportId: String(rank).repeat(32),
  time: 1798000000 + rank,
  attackers: ['Alpha', 'Beta'],
  defenders: ['Gamma'],
  winner: 'attacker',
  units: 10_000_000 - rank,
  url: `https://pr0game.com/uni8/game.php?page=raport&raport=${String(rank).repeat(32)}`,
  report: null,
  reportStatus: null,
  ...extra,
});

const chartOf = (top: number, entries: ChartEntry[], period: Chart['period'] = 'all'): Chart => ({
  universe: { slug: 'u8', name: 'Universum 8', endedAt: null },
  period,
  top,
  updatedAt: 1798100000,
  entries,
  unitNames: { 207: { de: 'Großer Transporter', en: 'Large Cargo' }, 202: { de: 'Kleiner Transporter', en: 'Small Cargo' }, 401: { de: 'Raketenwerfer', en: 'Rocket Launcher' } },
});

/** A canvas context that records the texts it draws; every character is 10 px wide. */
function fakeCtx() {
  const texts: string[] = [];
  const gradient = { addColorStop: () => {} } as unknown as CanvasGradient;
  const ctx: Ctx2D & { texts: string[] } = {
    texts,
    font: '',
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    textAlign: 'left',
    textBaseline: 'alphabetic',
    measureText: (s: string) => ({ width: s.length * 10 }),
    fillText: (s: string) => void texts.push(s),
    fillRect: () => {},
    beginPath: () => {},
    moveTo: () => {},
    lineTo: () => {},
    arc: () => {},
    roundRect: () => {},
    fill: () => {},
    stroke: () => {},
    createLinearGradient: () => gradient,
    createRadialGradient: () => gradient,
  };
  return ctx;
}

const opts = {
  t: (key: string, vars?: Record<string, string | number>) => key + (vars ? JSON.stringify(vars) : ''),
  num: (n: number) => String(n),
  date: (e: number) => `d${e}`,
  site: 'example.org/single-charts/',
};

describe('single charts state', () => {
  it('keeps universe, places and period in the share link', () => {
    const s = { uni: 'u8', top: 10 as const, period: 'week' as const };
    expect(encodeHash(s)).toBe('u=u8&n=10&p=week');
    const back = emptyState();
    expect(applyHash(back, '#' + encodeHash(s))).toBe(true);
    expect(back).toEqual(s);
    expect(applyHash(emptyState(), 'x=1')).toBe(false);
    expect(cleanState({ uni: '../x', top: 7, period: 'year' })).toEqual({ uni: '', top: 3, period: 'all' });
    expect(chartUrl(s, 'u8')).toBe('/hub/api/public/battle-charts/u8?top=10&period=week');
  });

  it('orders the podium 2, 1, 3 and colors the winner', () => {
    expect(podiumOrder([entry(1), entry(2), entry(3)]).map((e) => e.rank)).toEqual([2, 1, 3]);
    expect(podiumOrder([entry(1)]).map((e) => e.rank)).toEqual([1]);
    expect(sideTone('attacker', 'attacker')).toBe('win');
    expect(sideTone('attacker', 'defender')).toBe('loss');
    expect(sideTone('draw', 'attacker')).toBe('');
  });

  it('counts repaired defense not as lost', () => {
    expect(fleetRows(report.fleets[1]!)).toEqual([
      { id: '215', before: 3, after: 0, repaired: 0, lost: 3 },
      { id: '401', before: 100, after: 20, repaired: 50, lost: 30 },
    ]);
  });
});

describe('single charts image', () => {
  it('shortens and wraps names to the width', () => {
    const ctx = fakeCtx();
    expect(ellipsize(ctx, 'abcdefghij', 60)).toBe('abcde…');
    expect(ellipsize(ctx, 'abc', 60)).toBe('abc');
    expect(wrapNames(ctx, ['Alpha', 'Beta', 'Gamma'], 140, 3)).toEqual(['Alpha & Beta &', 'Gamma']);
    expect(wrapNames(ctx, ['Alpha', 'Beta', 'Gamma', 'Delta', 'Epsilon'], 100, 2)).toEqual(['Alpha &', 'Beta & Ga…']);
    expect(wrapNames(ctx, [], 100, 2)).toEqual(['–']);
  });

  it('draws a podium for a top 3 and a list for longer charts', () => {
    const podium = fakeCtx();
    const h3 = drawChart(podium, chartOf(3, [entry(1), entry(2), entry(3)]), opts);
    expect(h3).toBeGreaterThan(400);
    expect(drawChart(fakeCtx(), chartOf(3, [entry(1), entry(2), entry(3)]), opts, false)).toBe(h3);
    expect(podium.texts).toContain('imgTitle{"n":3,"uni":"Universum 8"}');
    expect(podium.texts).toContain('9999999');
    expect(podium.texts).toContain('example.org/single-charts/');

    const list = fakeCtx();
    const entries = Array.from({ length: 10 }, (_, i) => entry(i + 1, i === 0 ? { report } : {}));
    const h10 = drawChart(list, chartOf(10, entries), opts);
    expect(h10).toBeGreaterThan(h3);
    expect(list.texts).toContain('10');
    expect(list.texts.some((s) => s.includes('imgLosses'))).toBe(true);

    const empty = fakeCtx();
    drawChart(empty, chartOf(5, [], 'week'), opts);
    expect(empty.texts).toContain('empty');
    expect(IMAGE_WIDTH).toBe(1200);
  });
});

describe('single charts page', () => {
  const urls: string[] = [];
  beforeAll(async () => {
    const html = readFileSync(resolve(import.meta.dirname, '../single-charts/index.html'), 'utf8');
    document.body.innerHTML = html.slice(html.indexOf('<body>') + 6, html.indexOf('<script'));
    localStorage.setItem('pr0tools.lang', JSON.stringify('en'));
    location.hash = '#u=u8&n=3&p=all';
    vi.stubGlobal('fetch', async (url: string) => {
      urls.push(url);
      const body = url.endsWith('/battle-charts')
        ? { universes: [{ slug: 'u7', name: 'Universum 7', endedAt: 1, battles: 3, updatedAt: 1 }, { slug: 'u8', name: 'Universum 8', endedAt: null, battles: 120, updatedAt: 1798100000 }] }
        : url.includes('top=3')
          ? chartOf(3, [entry(1, { report }), entry(2, { reportStatus: 'gone' }), entry(3)])
          : chartOf(5, [1, 2, 3, 4, 5].map((r) => entry(r)), 'month');
      return { ok: true, json: async () => body } as Response;
    });
    await import('../single-charts/main.js');
    await vi.waitFor(() => expect(document.querySelectorAll('.place')).toHaveLength(3));
  });

  it('shows the linked universe as a podium with the report of place 1', () => {
    expect(urls).toEqual(['/hub/api/public/battle-charts', '/hub/api/public/battle-charts/u8?top=3&period=all']);
    expect((document.getElementById('uniSel') as HTMLSelectElement).value).toBe('u8');
    expect(document.getElementById('uniSel')?.textContent).toContain('Universum 7 (ended)');
    expect([...document.querySelectorAll('.place')].map((p) => (p as HTMLElement).dataset.rank)).toEqual(['2', '1', '3']);
    const details = document.getElementById('details')?.textContent ?? '';
    expect(details).toContain('Large Cargo');
    expect(details).toContain('3,280,000');
    expect(details).toContain('Open in game');
    expect(document.getElementById('chartMeta')?.textContent).toContain('120 battles archived');
    expect((document.getElementById('imageBtn') as HTMLButtonElement).disabled).toBe(false);
    expect(location.hash).toBe('');
  });

  it('opens the report of another place', () => {
    (document.querySelector('.place[data-rank="2"]') as HTMLButtonElement).click();
    expect(document.getElementById('details')?.textContent).toContain('deleted the battle report');
  });

  it('lists five places and opens a row', async () => {
    (document.querySelector('#topSeg [data-top="5"]') as HTMLButtonElement).click();
    (document.querySelector('#periodSeg [data-period="month"]') as HTMLButtonElement).click();
    await vi.waitFor(() => expect(document.querySelectorAll('.chart-list .row')).toHaveLength(5));
    expect(urls.at(-1)).toBe('/hub/api/public/battle-charts/u8?top=5&period=month');
    expect(document.getElementById('detailsCard')?.hidden).toBe(true);
    expect(document.querySelectorAll('.row.open')).toHaveLength(1);
    (document.querySelector('.row-head[data-rank="4"]') as HTMLButtonElement).click();
    expect(document.querySelector('.row.open .badge')?.textContent).toBe('4');
    expect(document.querySelector('.row.open')?.textContent).toContain('not archived yet');
    expect(JSON.parse(localStorage.getItem('pr0charts.state.v1')!)).toEqual({ uni: 'u8', top: 5, period: 'month' });
  });

  it('switches to German', () => {
    (document.querySelector('#langSeg [data-lang="de"]') as HTMLButtonElement).click();
    expect(document.querySelector('#periodSeg [aria-pressed="true"]')?.textContent).toBe('Letzte 30 Tage');
    expect(document.getElementById('chart')?.textContent).toContain('9.999.999');
  });
});
