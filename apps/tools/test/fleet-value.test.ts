// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { parseFleetPage } from '@pr0hub/core/fleetPages';
import {
  applyHash,
  cleanState,
  empireFleets,
  emptyState,
  encodeHash,
  fleetValue,
  fromFleetPage,
  isPageSource,
  lostAmounts,
  parseFleetBlocks,
  parseFleetLines,
  parsePaste,
  parseRate,
  parseSpyFleets,
  relabelEmpireFleets,
  unitValue,
} from '../src/fleetValue';

const fixture = (name: string) => readFileSync(resolve(import.meta.dirname, '../../../packages/parser/test/fixtures', name), 'utf8');
const RATE = { m: 2.48, k: 0.65 };

/** Fleet blocks as the battle simulator shows them (no start and end line of a report). */
const BLOCKS = `Angreifer Angreifer Nr.1 ([1:33:7] (P))
Bewaff. 190% - Schilde 170% - Hülle 180%
Typ
L. Jäger
S. Jäger
Schlachtschiff
Schlachtkreuzer
Anzahl
47
14
40
130
Bewaff.
4.465
3.990
76.000
172.900
Schilde
799
602
13.600
88.400
Hülle
33.840
25.200
432.000
1.638.000
Verteidiger Verteidiger Nr.1 ([1:33:7] (P))
Bewaff. 190% - Schilde 170% - Hülle 180%
Typ
L. Jäger
S. Jäger
Kreuzer
Schlachtschiff
Schlachtkreuzer
Sturmtransporter
Anzahl
82
36
31
183
1
57
Bewaff.
7.790
Hülle
102.600`;

describe('fleet value', () => {
  it('values units in DSE at the market rate', () => {
    expect(unitValue(204, RATE)?.dse).toBeCloseTo(3000 / 2.48 + 1000 / 0.65, 6);
    expect(unitValue(215, RATE)?.dse).toBeCloseTo(30000 / 2.48 + 40000 / 0.65 + 15000, 6);
    const v = fleetValue({ 204: 47, 205: 14, 207: 40, 215: 130 }, RATE, false);
    // pr0game's heavy fighter costs 6,500 metal and 3,500 crystal
    expect([v.m, v.k, v.d]).toEqual([5_932_000, 5_896_000, 1_950_000]);
    expect(v.dse).toBeCloseTo(13_412_704.7, 0);
    expect(v.rows[0].id).toBe(215);
    expect(v.amount).toBe(231);
  });

  it('counts defense only when asked', () => {
    expect(fleetValue({ 401: 10, 204: 1 }, RATE, false).rows.map((r) => r.id)).toEqual([204]);
    const v = fleetValue({ 401: 10, 204: 1 }, RATE, true);
    expect(v.defense.m).toBe(20_000);
    expect(v.ships.m).toBe(3_000);
  });

  it('reads fleet blocks of a simulation', () => {
    const fleets = parseFleetBlocks(BLOCKS);
    expect(fleets.map((f) => [f.name, f.side])).toEqual([['Angreifer Nr.1', 'attacker'], ['Verteidiger Nr.1', 'defender']]);
    expect(fleets[1].ships).toEqual({ 204: 82, 205: 36, 206: 31, 207: 183, 215: 1, 225: 57 });
    expect(fleetValue(fleets[1].ships, RATE, false).dse).toBeCloseTo(9_183_281.0, 0);
    const paste = parsePaste(BLOCKS);
    expect(paste.kind).toBe('fleets');
  });

  it('reads a battle report with the losses and repaired defense', () => {
    const r = parsePaste(fixture('combat-report-de.txt'));
    expect(r.kind).toBe('report');
    if (r.kind !== 'report') return;
    expect(r.fleets[0]).toMatchObject({ name: 'CVXII', side: 'attacker', ships: { 222: 3544 } });
    const def = r.fleets.find((f) => f.side === 'defender')!;
    expect(def.ships[204]).toBe(11101);
    expect(def.end).not.toBeNull();
    const lost = lostAmounts(def);
    expect(Object.values(lost).every((n) => n > 0)).toBe(true);
    expect(lostAmounts({ name: '', side: null, ships: { 204: 3 }, end: null })).toEqual({});
  });

  it('reads the empire page with ships in flight', () => {
    const r = parsePaste(fixture('empire-copy.txt'));
    expect(r.kind).toBe('empire');
    if (r.kind !== 'empire') return;
    expect(r.flying).toEqual({ 203: 214 });
    expect(r.planets[1]).toMatchObject({ name: 'Osirious', moon: true, ships: { 203: 538, 215: 326 } });
    const fleets = empireFleets(r.planets, r.flying, { moon: 'Mond', flying: 'Im Flug' });
    expect(fleets.map((f) => f.name)).toEqual(['Ares [1:100:12]', 'Osirious (Mond) [1:100:12]', 'Hephaistos [3:200:1]', 'Im Flug']);
    expect(fleets[0].ships).toEqual({ 215: 38 });
    expect(fleets[2].ships).toMatchObject({ 203: 13, 401: 36 });
  });

  it('reads spy reports: one fleet per target with ships and defense, the newest report wins', () => {
    const spy = (when: string, moon: boolean, body: string[]) => [
      'Spionagebericht',
      when,
      `Spionagebericht vom ${moon ? 'Mond Trabant' : 'Planeten Heimat'} (Alpha) [1:234:5] am ${when}`,
      'Rohstoffe', 'Metall', '1.000',
      ...body,
      'Die Wahrscheinlichkeit der Zerstörung der Spionagesonde beträgt: 3 %',
    ];
    const text = [
      ...spy('21. Okt 2026, 12:00:30', false, ['Schiffe', 'Schlachtkreuzer', '130', 'Verteidigungsanlagen', 'Raketenwerfer', '1.200', 'Abfangrakete', '20']),
      ...spy('20. Okt 2026, 12:00:30', false, ['Schiffe', 'Schlachtkreuzer', '5']),
      ...spy('20. Okt 2026, 11:00:00', true, ['Schiffe', 'Verteidigungsanlagen']),
    ].join('\n');
    const r = parsePaste(text);
    expect(r).toMatchObject({ kind: 'spy', reports: 3, seen: 3 });
    if (r.kind !== 'spy') return;
    expect(r.fleets).toEqual([{ name: 'Alpha [1:234:5]', side: null, ships: { 215: 130, 401: 1200, 502: 20 }, end: null }]);
    expect(parseSpyFleets(spy('21. Okt 2026, 12:00:30', true, []).join('\n'))).toEqual({ fleets: [], reports: 1, seen: 0 });
    const page = parsePaste(fixture('messages.txt'));
    expect(page).toMatchObject({ kind: 'spy', fleets: [{ name: 'Alpha [1:234:5]', ships: { 202: 15, 204: 2 } }] });
    const source = fromFleetPage(parseFleetPage(fixture('messages.html')));
    expect(source).toMatchObject({ kind: 'spy', fleets: [{ name: 'Alpha [1:234:5]', ships: { 202: 15 } }] });
  });

  it('relabels the fleets of an empire page in the current language', () => {
    const fleets = empireFleets(
      [{ name: 'Osirious', moon: true, coords: [1, 100, 12], ships: { 203: 1 } }, { name: 'Im Flug', moon: false, coords: [2, 1, 1], ships: { 203: 1 } }] as never,
      { 203: 5 },
      { moon: 'Mond', flying: 'Im Flug' },
    );
    relabelEmpireFleets(fleets, [{ moon: 'Mond', flying: 'Im Flug' }], { moon: 'Moon', flying: 'In flight' });
    expect(fleets.map((f) => f.name)).toEqual(['Osirious (Moon) [1:100:12]', 'Im Flug [2:1:1]', 'In flight']);
  });

  it('reads plain lines and the marketplace', () => {
    expect(parseFleetLines('Schlachtkreuzer 130\nL. Jäger: 47\nLeichter Jäger\t3\tmax\nfoo 12')).toEqual({ 215: 130, 204: 50 });
    const market = parsePaste('650.000  Kristall  ->  1.000.000  Deuterium  1,00  01h 13m 31s  03:38:42\n2.480.000  Metall  ->  1.000.000  Deuterium  1,00  02h 01m 00s  03:38:42');
    expect(market).toEqual({ kind: 'market', rate: { m: 2.48, k: 0.65 }, exact: false });
    expect(parsePaste(fixture('marketplace-exchange-de.txt'))).toEqual({ kind: 'market', rate: { m: 2.06, k: 0.74 }, exact: false });
    expect(parsePaste('nothing')).toEqual({ kind: 'none' });
  });

  it('reads page sources', () => {
    const empire = fromFleetPage(parseFleetPage(fixture('empire-real-source.html')));
    expect(empire.kind).toBe('empire');
    if (empire.kind === 'empire') {
      expect(empire.flying).toEqual({ 203: 214 });
      expect(empire.planets.some((p) => p.moon)).toBe(true);
    }
    const market = fromFleetPage(parseFleetPage(fixture('marketplace-real-source.html')));
    expect(market).toMatchObject({ kind: 'market', exact: true });
    expect(fromFleetPage(parseFleetPage(fixture('marketplace-exchange-source.html')))).toEqual({ kind: 'market', rate: { m: 2.06, k: 0.74 }, exact: true });
    const report = fromFleetPage(parseFleetPage(fixture('raport-public.html')));
    expect(report.kind).toBe('report');
    if (report.kind === 'report') expect(report.fleets.length).toBeGreaterThan(1);
    expect(isPageSource(fixture('raport-public.html'))).toBe(true);
    expect(isPageSource(BLOCKS)).toBe(false);
    expect(parseFleetPage('Schlachtkreuzer 130')).toBeNull();
    expect(fromFleetPage(null)).toEqual({ kind: 'none' });
  });

  it('parses rates', () => {
    expect(parseRate('2,48')).toBe(2.48);
    expect(parseRate('3')).toBe(3);
    expect(parseRate('0')).toBeNaN();
    expect(parseRate('x')).toBeNaN();
  });

  it('round-trips a share link and cleans stored states', () => {
    const s = emptyState();
    s.fleets = [
      { name: 'A~b|c', side: 'attacker', ships: { 204: 47, 215: 130 }, end: { 215: 100 } },
      { name: 'B', side: 'defender', ships: { 401: 5 }, end: {} },
      { name: '', side: null, ships: {}, end: null },
    ];
    s.active = 1;
    s.defense = true;
    const back = emptyState();
    expect(applyHash(back, encodeHash(s, RATE))).toEqual({ rate: RATE });
    expect(back).toEqual({ ...s, fleets: [{ ...s.fleets[0], name: 'A b c' }, s.fleets[1], s.fleets[2]] });
    expect(applyHash(emptyState(), 'd=1')).toBeNull();
    expect(cleanState({ fleets: [{ ships: { 204: 'x', 215: 2, 5: 9 } }], active: 7 })).toEqual({
      fleets: [{ name: '', side: null, ships: { 215: 2 }, end: null }],
      active: 0,
      defense: false,
    });
  });
});

describe('fleet value page', () => {
  beforeAll(async () => {
    const html = readFileSync(resolve(import.meta.dirname, '../fleet-value/index.html'), 'utf8');
    document.body.innerHTML = html.slice(html.indexOf('<body>') + 6, html.indexOf('<script', html.indexOf('<body>')));
    localStorage.setItem('pr0tools.lang', JSON.stringify('en'));
    location.hash = '#rm=2.48&rk=0.65&fv=' + encodeURIComponent('X~a~204:47,215:130~');
    await import('../fleet-value/main.js');
  });

  it('opens a share link with its rate', () => {
    expect((document.getElementById('rateM') as HTMLInputElement).value).toBe('2.48');
    expect(document.getElementById('hero')?.textContent).toContain('11,651,743');
    expect(location.hash).toBe('');
  });

  it('takes pasted fleet blocks and sums the sides', () => {
    const area = document.getElementById('pasteIn') as HTMLTextAreaElement;
    area.value = BLOCKS;
    area.dispatchEvent(new Event('input', { bubbles: true }));
    expect(document.querySelectorAll('#fleetSel option')).toHaveLength(2);
    const overview = document.getElementById('overview')?.textContent ?? '';
    expect(overview).toContain('13,412,705');
    expect(overview).toContain('9,183,281');
  });

  it('edits an amount', () => {
    const input = document.querySelector('[data-unit="204"]') as HTMLInputElement;
    input.value = '0';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    expect(document.getElementById('overview')?.textContent).toContain('13,283,542');
  });

  it('takes a pasted empire page source', async () => {
    const area = document.getElementById('pasteIn') as HTMLTextAreaElement;
    area.value = fixture('empire-real-source.html');
    area.dispatchEvent(new Event('input', { bubbles: true }));
    await vi.waitFor(() => expect(area.value).toBe(''));
    expect(document.getElementById('overview')?.textContent).toContain('In flight');
  });

  it('switches to German', () => {
    (document.querySelector('#langSeg [data-lang="de"]') as HTMLButtonElement).click();
    expect((document.getElementById('rateM') as HTMLInputElement).value).toBe('2,48');
    expect(document.getElementById('overview')?.textContent).toContain('Gesamt');
  });

  it('takes a pasted spy report with only defense and counts the defense', () => {
    const area = document.getElementById('pasteIn') as HTMLTextAreaElement;
    area.value = ['Spionagebericht', 'Spionagebericht vom Mond Trabant (Beta) [2:3:4] am 21. Okt 2026, 12:00:30', 'Schiffe', 'Verteidigungsanlagen', 'Raketenwerfer', '100'].join('\n');
    area.dispatchEvent(new Event('input', { bubbles: true }));
    expect(area.value).toBe('');
    expect((document.getElementById('defenseIn') as HTMLInputElement).checked).toBe(true);
    expect((document.getElementById('fleetName') as HTMLInputElement).value).toBe('Beta [2:3:4] (M)');
    expect(document.getElementById('hero')?.textContent).toContain('80.645 DSE');
  });
});
