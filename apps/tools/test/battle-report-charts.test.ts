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
  uniName,
  wrapNames,
  type Chart,
  type ChartEntry,
  type ChartReport,
  type Ctx2D,
} from '../src/battleCharts';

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

const chartOf = (top: number, entries: ChartEntry[], period: Chart['period'] = 'all', kind: Chart['kind'] = 'single', draws = false): Chart => ({
  universe: { key: '8', gameUni: 8, server: null, name: 'Universe 8', endedAt: null },
  kind,
  period,
  top,
  draws,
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
    shadowColor: '',
    shadowBlur: 0,
    globalAlpha: 1,
    letterSpacing: '0px',
    save: () => {},
    restore: () => {},
    clip: () => {},
    closePath: () => {},
    translate: () => {},
    scale: () => {},
  };
  return ctx;
}

const opts = {
  t: (key: string, vars?: Record<string, string | number>) => key + (vars ? JSON.stringify(vars) : ''),
  num: (n: number) => String(n),
  date: (e: number) => `d${e}`,
  site: 'example.org/battle-report-charts/',
};

describe('battle report charts state', () => {
  it('names a universe as the game does, else from its id in the page language', () => {
    const t = (key: string, vars?: Record<string, string | number>) => `${key}:${vars?.n}`;
    expect(uniName({ key: '9', gameUni: 9, server: null, name: 'April Uni' }, t)).toBe('April Uni');
    expect(uniName({ key: '8', gameUni: 8, server: null, name: null }, t)).toBe('uniN:8');
    expect(uniName({ key: 'b8', gameUni: null, server: null, name: null }, t)).toBe('b8');
    // other game servers: the test system in the page language, any other as it is
    expect(uniName({ key: 'test-1', gameUni: 1, server: 'test', name: 'Universum 1' }, t)).toBe('Universum 1 · testServer:undefined');
    expect(uniName({ key: 'beta-8', gameUni: 8, server: 'beta', name: null }, t)).toBe('uniN:8 · beta');
  });

  it('keeps universe, places and period in the share link', () => {
    const s = { uni: '8', kind: 'album' as const, top: 10 as const, period: 'week' as const, draws: true };
    expect(encodeHash(s)).toBe('u=8&k=album&n=10&p=week&d=1');
    const back = emptyState();
    expect(applyHash(back, '#' + encodeHash(s))).toBe(true);
    expect(back).toEqual(s);
    expect(applyHash(emptyState(), 'x=1')).toBe(false);
    // a link without the draws key leaves them out
    const plain = { ...emptyState(), draws: true };
    applyHash(plain, 'u=8&n=5');
    expect(plain).toEqual({ uni: '8', kind: 'single', top: 5, period: 'all', draws: false });
    expect(cleanState({ uni: '../x', kind: 'ep', top: 7, period: 'year', draws: 'yes' })).toEqual({ uni: '', kind: 'single', top: 3, period: 'all', draws: false });
    expect(chartUrl(s, '8')).toBe('/hub/api/public/battle-charts/8?kind=album&top=10&period=week&draws=true');
    expect(chartUrl(emptyState(), '8')).toBe('/hub/api/public/battle-charts/8?kind=single&top=3&period=all');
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

describe('battle report charts image', () => {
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
    expect(podium.texts).toContain('imgTitle{"n":3,"kind":"kind_single"}');
    expect(podium.texts).toContain('IMGKICKER{"UNI":"UNIVERSE 8"}');
    expect(podium.texts).toContain('9999999');
    expect(podium.texts).toContain('example.org/battle-report-charts/');
    expect(podium.texts).toContain('imgSource');

    // without the footer: no address, no source, a shorter image
    const bare = fakeCtx();
    const hBare = drawChart(bare, chartOf(3, [entry(1), entry(2), entry(3)]), { ...opts, source: false });
    expect(hBare).toBeLessThan(h3);
    expect(bare.texts).not.toContain('example.org/battle-report-charts/');
    expect(bare.texts).not.toContain('imgSource');
    expect(bare.texts).toContain('9999999');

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

  it('draws the same content in the space style', () => {
    const space = { ...opts, style: 'space' as const };
    const podium = fakeCtx();
    const h3 = drawChart(podium, chartOf(3, [entry(1), entry(2), entry(3)]), space);
    expect(drawChart(fakeCtx(), chartOf(3, [entry(1), entry(2), entry(3)]), space, false)).toBe(h3);
    expect(podium.texts).toContain('kind_single');
    expect(podium.texts).toContain('Top 3');
    expect(podium.texts).toContain('IMGKICKER{"UNI":"UNIVERSE 8"}');
    expect(podium.texts).toContain('9999999');
    expect(podium.texts).toContain('example.org/battle-report-charts/');
    expect(podium.texts).toContain('IMGSOURCE');

    const bare = fakeCtx();
    expect(drawChart(bare, chartOf(3, [entry(1), entry(2), entry(3)]), { ...space, source: false })).toBeLessThan(h3);
    expect(bare.texts).not.toContain('example.org/battle-report-charts/');

    const list = fakeCtx();
    const entries = Array.from({ length: 10 }, (_, i) => entry(i + 1, i === 0 ? { report } : {}));
    expect(drawChart(list, chartOf(10, entries), space)).toBeGreaterThan(h3);
    expect(list.texts).toContain('10');
    expect(list.texts.some((s) => s.includes('imgLosses'))).toBe(true);

    const empty = fakeCtx();
    drawChart(empty, chartOf(5, [], 'week'), space);
    expect(empty.texts).toContain('empty');
  });
});

describe('battle report charts page', () => {
  const urls: string[] = [];
  beforeAll(async () => {
    const html = readFileSync(resolve(import.meta.dirname, '../battle-report-charts/index.html'), 'utf8');
    document.body.innerHTML = html.slice(html.indexOf('<body>') + 6, html.indexOf('<script', html.indexOf('<body>')));
    localStorage.setItem('pr0tools.lang', JSON.stringify('en'));
    location.hash = '#u=8&n=3&p=all';
    vi.stubGlobal('fetch', async (url: string) => {
      urls.push(url);
      const body = url.endsWith('/battle-charts')
        ? { universes: [{ key: '9', gameUni: 9, server: null, name: 'April Uni', endedAt: null, battles: 7, updatedAt: 1 }, { key: '8', gameUni: 8, server: null, name: 'Universe 8', endedAt: null, battles: 120, updatedAt: 1798100000 }, { key: 'test-1', gameUni: 1, server: 'test', name: 'Universum 1', endedAt: null, battles: 2, updatedAt: 1 }, { key: '7', gameUni: 7, server: null, name: null, endedAt: 1, battles: 3, updatedAt: 1 }] }
        : url.includes('kind=album')
          ? chartOf(5, [entry(1, { attackers: ['Kappa', 'Lambda'], defenders: ['My'] })], 'month', 'album', url.includes('draws=true'))
          : url.includes('top=3')
            ? chartOf(3, [entry(1, { report }), entry(2, { reportStatus: 'gone' }), entry(3)])
            : chartOf(5, [1, 2, 3, 4, 5].map((r) => entry(r)), 'month');
      return { ok: true, json: async () => body } as Response;
    });
    await import('../battle-report-charts/main.js');
    await vi.waitFor(() => expect(document.querySelectorAll('.place')).toHaveLength(3));
  });

  it('shows the linked universe as a podium with the report of place 1', () => {
    expect(urls).toEqual(['/hub/api/public/battle-charts', '/hub/api/public/battle-charts/8?kind=single&top=3&period=all']);
    expect(document.querySelector('#kindSeg [aria-pressed="true"]')?.textContent).toBe('Single Charts');
    expect((document.getElementById('drawsIn') as HTMLInputElement).checked).toBe(false);
    expect((document.getElementById('uniSel') as HTMLSelectElement).value).toBe('8');
    // the game's names; one the game has not shown yet named from its id in the page language
    expect([...document.querySelectorAll('#uniSel option')].map((o) => o.textContent)).toEqual(['April Uni', 'Universe 8', 'Universum 1 · test system', 'Universe 7 (ended)']);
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
    expect(urls.at(-1)).toBe('/hub/api/public/battle-charts/8?kind=single&top=5&period=month');
    expect(document.getElementById('detailsCard')?.hidden).toBe(true);
    expect(document.querySelectorAll('.row.open')).toHaveLength(1);
    (document.querySelector('.row-head[data-rank="4"]') as HTMLButtonElement).click();
    expect(document.querySelector('.row.open .badge')?.textContent).toBe('4');
    expect(document.querySelector('.row.open')?.textContent).toContain('not archived yet');
    expect(JSON.parse(localStorage.getItem('pr0kbcharts.state.v1')!)).toEqual({ uni: '8', kind: 'single', top: 5, period: 'month', draws: false });
  });

  it('switches to the album charts and counts draws on request', async () => {
    (document.querySelector('#kindSeg [data-kind="album"]') as HTMLButtonElement).click();
    await vi.waitFor(() => expect(document.querySelectorAll('.chart-list .row')).toHaveLength(1));
    expect(urls.at(-1)).toBe('/hub/api/public/battle-charts/8?kind=album&top=5&period=month');
    expect(document.querySelector('.row-names')?.textContent).toContain('Kappa & Lambda');
    const draws = document.getElementById('drawsIn') as HTMLInputElement;
    draws.checked = true;
    draws.dispatchEvent(new Event('change', { bubbles: true }));
    await vi.waitFor(() => expect(urls.at(-1)).toBe('/hub/api/public/battle-charts/8?kind=album&top=5&period=month&draws=true'));
    expect(JSON.parse(localStorage.getItem('pr0kbcharts.state.v1')!)).toMatchObject({ kind: 'album', draws: true });
  });

  it('leaves the source out of the image on request and remembers it', async () => {
    (document.getElementById('imageBtn') as HTMLButtonElement).click();
    const source = document.getElementById('imageSourceIn') as HTMLInputElement;
    expect(source.checked).toBe(true);
    source.checked = false;
    source.dispatchEvent(new Event('change', { bubbles: true }));
    expect(localStorage.getItem('pr0kbcharts.imageSource.v1')).toBe('false');
    // jsdom has no canvas: the dialog reports it, the switch stays as chosen
    await vi.waitFor(() => expect(document.getElementById('imagePreview')?.textContent).toBe('The image could not be created.'));
    (document.querySelector('#imageDialog [data-close]') as HTMLButtonElement).click();
    (document.getElementById('imageBtn') as HTMLButtonElement).click();
    expect(source.checked).toBe(false);
    (document.querySelector('#imageDialog [data-close]') as HTMLButtonElement).click();
  });

  it('switches to German', () => {
    (document.querySelector('#langSeg [data-lang="de"]') as HTMLButtonElement).click();
    expect(document.querySelector('#periodSeg [aria-pressed="true"]')?.textContent).toBe('Letzte 30 Tage');
    expect(document.querySelector('#kindSeg [aria-pressed="true"]')?.textContent).toBe('Album Charts');
    expect(document.getElementById('chart')?.textContent).toContain('9.999.999');
    expect(document.getElementById('uniSel')?.textContent).toContain('Universum 1 · Test-System');
  });
});
