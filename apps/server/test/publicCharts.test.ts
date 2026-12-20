import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';

process.env.WEB_DIR = '/nonexistent';

const { buildApp } = await import('../src/app.js');
const { openDb } = await import('../src/db.js');
const { hashPassword } = await import('../src/auth.js');
const { step, crawlerState } = await import('../src/crawler.js');
const { pollBattleHall } = await import('../src/hallPoller.js');

const fixture = (name: string) => readFileSync(new URL(`../../../packages/parser/test/fixtures/${name}`, import.meta.url), 'utf8');

const db = openDb(':memory:');
const app = buildApp(db, { logger: false });
const log = { info: () => {}, warn: () => {} };
let admin: Record<string, string>;

/** The public battle hall's template (index.php?page=battleHall). */
const row = (rank: number, rid: string, a: string, d: string, time: string, units: string, result: 'a' | 'r' | 'd' = 'a') =>
  `<tr><td>${rank}</td><td><a href="game.php?page=raport&amp;raport=${rid}" target="_blank">` +
  (result === 'd'
    ? `${a}<b> VS </b>${d}`
    : `<span class="${result === 'a' ? 'colorPositive' : 'colorNegative'}">${a}</span><span style="color:#FFFFFF"><b> VS </b></span>` +
      `<span class="${result === 'a' ? 'colorNegative' : 'colorPositive'}">${d}</span>`) +
  `</a></td><td>${time}</td><td>${units}</td></tr>`;
/** The universe select of the public page (a game with several universes): the game's own, untranslated names. */
const UNI_NAMES: Record<number, string> = { 1: 'Universum 1', 3: 'Universum 3', 7: 'Universum 7', 8: 'Universe 8', 9: 'April Uni' };
const uniSelect = (url: string) => {
  if (url.includes('beta.')) return '';
  const id = url.includes('/april/') ? 9 : Number(url.match(/\/uni(\d+)/)?.[1] ?? 8);
  const options = Object.entries(UNI_NAMES).map(([v, n]) => `<option value="${v}"${Number(v) === id ? ' selected="selected"' : ''}>${n}</option>`);
  return `<form id="stats"><select name="universe" id="universe" class="changeUni">${options.join('')}</select></form>`;
};
const page = (rows: string[], url = '') =>
  `<html><head><title>Battle Hall</title></head><body id="battleHall">${uniSelect(url)}<table><tr><th>Platz</th><th>Besitzer</th><th>Datum</th><th>Einheiten</th></tr>${rows.join('')}` +
  `<tr><td colspan="4"><p>Legende</p></td></tr></table></body></html>`;

const REPORT = '93a44dd012ff05992739d1afd749df1d';
const ids = { big: 'aa'.repeat(16), old: 'bb'.repeat(16), farewell: 'cc'.repeat(16), small: 'dd'.repeat(16) };
const hall = [
  row(1, ids.big, 'Alpha', 'Beta &amp; Gamma', '01. Nov 2026, 10:00:00', '9.000.000'),
  row(2, ids.old, 'Delta', 'Epsilon', '01. Nov 2026, 11:00:00', '8.000.000'),
  row(3, REPORT, 'pUsteblUme', 'Arys', '01. Nov 2026, 12:00:00', '7.000.000'),
  row(4, ids.small, 'Zeta', 'Eta', '01. Nov 2026, 13:00:00', '1.000.000'),
];
const farewells = (url: string) => page([row(1, ids.farewell, 'Theta', 'Iota', '01. Nov 2026, 09:00:00', '99.000.000')], url);

const fetcherOf = (rows: string[]) =>
  (async (url: string) => ({
    ok: true,
    text: async () =>
      url.includes('page=battleHall') ? (url.endsWith('memorial=1') ? farewells(url) : page(rows, url)) : url.includes(REPORT) ? fixture('raport-public.html') : 'Invalid Battle Report ID',
  })) as unknown as typeof fetch;

const get = (url: string) => app.inject({ method: 'GET', url: `/hub/api/public/battle-charts${url}` });

beforeAll(async () => {
  await app.ready();
  db.prepare('INSERT INTO users (username, password_hash, is_admin) VALUES (?, ?, 1)').run('admin', hashPassword('adminpass'));
  const res = await app.inject({ method: 'POST', url: '/hub/api/auth/login', payload: { username: 'admin', password: 'adminpass' } });
  admin = { cookie: `hub_session=${res.cookies.find((c) => c.name === 'hub_session')!.value}` };
  // a universe without any group: its public hall is read all the same
  await app.inject({ method: 'POST', url: '/hub/api/admin/universes', headers: admin, payload: { slug: 'u8', name: 'Universum 8' } });
  await app.inject({ method: 'PUT', url: '/hub/api/admin/universes/u8', headers: admin, payload: { settings: { gameUrl: 'https://pr0game.com/uni8' } } });
});

describe('public battle charts', () => {
  it('lists no universe before the first poll', async () => {
    const res = await get('');
    expect(res.statusCode).toBe(200);
    expect(res.headers['cache-control']).toBe('public, max-age=300');
    expect(res.json()).toEqual({ universes: [] });
    expect((await get('/u8')).json()).toMatchObject({ updatedAt: null, entries: [], unitNames: {} });
  });

  it('polls the public hall of a universe without groups and archives the reports without coordinates and research', async () => {
    // no group in the universe: nothing for groups, the public hall gets the entries
    expect(await pollBattleHall(db, log, fetcherOf(hall))).toEqual({});
    const stored = db.prepare('SELECT report_id, memorial FROM public_battle_hall ORDER BY units DESC').all();
    expect(stored).toEqual([
      { report_id: ids.farewell, memorial: 1 },
      { report_id: ids.big, memorial: 0 },
      { report_id: ids.old, memorial: 0 },
      { report_id: REPORT, memorial: 0 },
      { report_id: ids.small, memorial: 0 },
    ]);
    // the crawler archives the reports of the public hall; deleted ones are marked
    crawlerState.clear();
    for (let i = 0; i < 5; i++) expect(await step(db, log, fetcherOf(hall))).toBe('done');
    expect(await step(db, log, fetcherOf(hall))).toBe('idle');
    const statuses = Object.fromEntries(db.prepare('SELECT report_id, report_status FROM public_battle_hall').all().map((r: any) => [r.report_id, r.report_status]));
    expect(statuses).toMatchObject({ [REPORT]: 'archived', [ids.big]: 'gone' });
    const json = db.prepare('SELECT report FROM public_battle_hall WHERE report_id = ?').pluck().get(REPORT) as string;
    expect(json).not.toMatch(/"(from|target|research|coords)"/);

    const list = (await get('')).json();
    // named as the game names it (its universe select), not with the hub's own name or slug
    expect(list.universes).toEqual([{ key: '8', gameUni: 8, server: null, name: 'Universe 8', endedAt: null, battles: 4, updatedAt: expect.any(Number) }]);
  });

  it('answers the top places of a universe without login, farewell battles left out', async () => {
    const res = await get('/8');
    expect(res.statusCode).toBe(200);
    const chart = res.json();
    expect(chart).toMatchObject({ universe: { key: '8', gameUni: 8, server: null, name: 'Universe 8', endedAt: null }, kind: 'single', period: 'all', top: 3, draws: false });
    expect(chart.entries.map((e: any) => [e.rank, e.reportId, e.units])).toEqual([
      [1, ids.big, 9000000],
      [2, ids.old, 8000000],
      [3, REPORT, 7000000],
    ]);
    expect(chart.entries[0]).toMatchObject({
      attackers: ['Alpha'],
      defenders: ['Beta', 'Gamma'],
      winner: 'attacker',
      time: Date.UTC(2026, 10, 1, 10) / 1000,
      report: null,
      reportStatus: 'gone',
      url: `https://pr0game.com/uni8/game.php?page=raport&raport=${ids.big}`,
    });
    const report = chart.entries[2].report;
    expect(report).toMatchObject({ lost: { attacker: 3280000 }, debris: { metal: 3560500 } });
    expect(report.fleets[0]).toMatchObject({ side: 'attacker', name: 'pUsteblUme' });
    expect(report.fleets[0].start['207']).toBe(6445);
    expect(report.fleets[0].end['207']).toBe(6402);
    expect(chart.unitNames['207']).toEqual({ de: expect.any(String), en: expect.any(String) });
    // places are clamped to 1..10
    expect((await get('/8?top=10')).json().entries).toHaveLength(4);
    expect((await get('/8?top=50')).json().top).toBe(10);
    expect((await get('/8?top=0')).json().entries).toHaveLength(1);
  });

  it('shows the current hall for all time and every battle of the last days for week and month', async () => {
    const t = Math.floor(Date.now() / 1000);
    const setTime = db.prepare('UPDATE public_battle_hall SET time = ? WHERE report_id = ?');
    setTime.run(t - 2 * 86400, ids.big);
    setTime.run(t - 20 * 86400, ids.old);
    setTime.run(t - 60 * 86400, REPORT);
    setTime.run(t - 3 * 86400, ids.small);
    // the next poll no longer lists the biggest battle (taken out by the game team)
    db.prepare('UPDATE public_battle_hall SET last_seen = last_seen - 10').run();
    expect(await pollBattleHall(db, log, fetcherOf(hall.slice(1)))).toEqual({});
    const places = async (q: string) => (await get(`/8?top=10&${q}`)).json().entries.map((e: any) => e.reportId);
    expect(await places('period=all')).toEqual([ids.old, REPORT, ids.small]);
    expect(await places('period=week')).toEqual([ids.big, ids.small]);
    expect(await places('period=month')).toEqual([ids.big, ids.old, ids.small]);
    // the names stored first stay (deleted account)
    expect(await pollBattleHall(db, log, fetcherOf([hall[0].replace('Gamma', '-')]))).toEqual({});
    expect((await get('/8?period=week')).json().entries[0].defenders).toEqual(['Beta', 'Gamma']);
  });

  it('tells singles (one player won alone) from albums (the winning side had several), draws only when asked', async () => {
    const more = {
      acsLost: 'e1'.repeat(16),
      draw: 'e2'.repeat(16),
      acsDefense: 'e3'.repeat(16),
      acsWon: 'e4'.repeat(16),
      bigDraw: 'e5'.repeat(16),
    };
    const extra = [
      // an ACS attack shot down by one defender: the defender's single
      row(5, more.acsLost, 'Omega &amp; Psi', 'Chi', '02. Nov 2026, 10:00:00', '6.000.000', 'r'),
      row(6, more.draw, 'Phi', 'Tau', '02. Nov 2026, 11:00:00', '5.000.000', 'd'),
      row(7, more.acsDefense, 'Rho', 'Sigma &amp; Ypsilon', '02. Nov 2026, 12:00:00', '4.000.000', 'r'),
      row(8, more.acsWon, 'Kappa &amp; Lambda', 'My', '02. Nov 2026, 13:00:00', '3.000.000'),
      row(9, more.bigDraw, 'Ny &amp; Xi', 'Pi', '02. Nov 2026, 14:00:00', '2.000.000', 'd'),
    ];
    expect(await pollBattleHall(db, log, fetcherOf([...hall, ...extra]))).toEqual({});
    const places = async (q: string) => (await get(`/8?top=10&${q}`)).json().entries.map((e: any) => e.reportId);
    expect(await places('kind=single')).toEqual([ids.big, ids.old, REPORT, more.acsLost, ids.small]);
    expect(await places('kind=single&draws=true')).toEqual([ids.big, ids.old, REPORT, more.acsLost, more.draw, ids.small]);
    expect(await places('kind=album')).toEqual([more.acsDefense, more.acsWon]);
    expect(await places('kind=album&draws=1')).toEqual([more.acsDefense, more.acsWon, more.bigDraw]);
    expect((await get('/8?kind=album&draws=1')).json()).toMatchObject({ kind: 'album', draws: true });
    expect((await get('/8?kind=ep')).json().code).toBe('invalid_kind');
  });

  it('refuses unknown periods and universes', async () => {
    const bad = await get('/8?period=year');
    expect(bad.statusCode).toBe(400);
    expect(bad.json().code).toBe('invalid_period');
    expect((await get('/nope')).statusCode).toBe(404);
    // the hub's slug is no key of a universe the game names
    expect((await get('/u8')).statusCode).toBe(404);
  });

  it('archives a report once for the public hall and the groups of the universe', async () => {
    const group = (await app.inject({ method: 'POST', url: '/hub/api/admin/groups', headers: admin, payload: { universe: 'u8', name: 'A' } })).json().id;
    const urls: string[] = [];
    const base = fetcherOf(hall);
    const fetcher = (async (url: string) => (urls.push(url), base(url))) as unknown as typeof fetch;
    db.prepare("UPDATE public_battle_hall SET report = NULL, report_status = NULL, report_tries = 0 WHERE report_id = ?").run(REPORT);
    expect(await pollBattleHall(db, log, fetcher)).toEqual({ u8: 5 });
    crawlerState.clear();
    while ((await step(db, log, fetcher)) === 'done');
    expect(urls.filter((u) => u.includes(REPORT))).toHaveLength(1);
    expect(db.prepare('SELECT report_status FROM public_battle_hall WHERE report_id = ?').pluck().get(REPORT)).toBe('archived');
    expect(db.prepare('SELECT COUNT(*) FROM combat_reports WHERE group_id = ? AND report_id = ?').pluck().get(group, REPORT)).toBe(1);
    // a report archived before keeps its status when the game deleted it since
    expect(db.prepare('SELECT report_status FROM battle_hall WHERE group_id = ? AND report_id = ?').pluck().get(group, REPORT)).toBe('archived');
  });

  it('names universes as the game does, other game servers with their server, the hub slug only without a unique key', async () => {
    const create = async (slug: string, name: string, gameUrl: string) => {
      await app.inject({ method: 'POST', url: '/hub/api/admin/universes', headers: admin, payload: { slug, name } });
      await app.inject({ method: 'PUT', url: `/hub/api/admin/universes/${slug}`, headers: admin, payload: { settings: { gameUrl } } });
    };
    // a speed universe with its own name, its id only in the page's select
    await create('apr', 'Hub intern April', 'https://pr0game.com/april/');
    await create('u1', 'Hub intern 1', 'https://pr0game.com/uni1/');
    // the test system: same id and name as the game's universe 1, told apart by its server
    await create('t1', 'Hub intern Test', 'https://test.pr0game.com/uni1/');
    // another server without the select: the id from the URL, no name
    await create('b8', 'Hub intern Beta', 'https://beta.pr0game.com/uni8/');
    // two universes of the hub on the same game universe: their slugs
    await create('x1', 'Hub intern X1', 'https://www.pr0game.com/uni3/');
    await create('x2', 'Hub intern X2', 'https://pr0game.com/uni3');
    await pollBattleHall(db, log, fetcherOf(hall));
    const list = (await get('')).json().universes;
    expect(list.map((u: any) => [u.key, u.gameUni, u.server, u.name])).toEqual([
      ['9', 9, null, 'April Uni'],
      ['8', 8, null, 'Universe 8'],
      ['x1', 3, null, 'Universum 3'],
      ['x2', 3, null, 'Universum 3'],
      ['1', 1, null, 'Universum 1'],
      ['beta-8', 8, 'beta', null],
      ['test-1', 1, 'test', 'Universum 1'],
    ]);
    expect(JSON.stringify(list)).not.toMatch(/Hub intern|u8|"t1"/);
    expect((await get('/9')).json().universe).toEqual({ key: '9', gameUni: 9, server: null, name: 'April Uni', endedAt: null });
    expect((await get('/test-1')).json().universe).toEqual({ key: 'test-1', gameUni: 1, server: 'test', name: 'Universum 1', endedAt: null });
    expect((await get('/beta-8')).json().universe).toEqual({ key: 'beta-8', gameUni: 8, server: 'beta', name: null, endedAt: null });
    expect((await get('/x2')).json().universe.key).toBe('x2');
    expect((await get('/3')).statusCode).toBe(404);
    expect((await get('/t1')).statusCode).toBe(404);
    // a page without the select keeps the name seen before
    db.prepare("UPDATE universes SET settings = json_set(settings, '$.gameUrl', 'https://beta.pr0game.com/april/') WHERE slug = 'apr'").run();
    await pollBattleHall(db, log, fetcherOf(hall));
    expect((await get('/beta-9')).json().universe).toMatchObject({ gameUni: 9, server: 'beta', name: 'April Uni' });
  });

  it('tells the game server from the game URL', async () => {
    const { gameServer } = await import('../src/repo/publicBattleHall.js');
    expect(gameServer('https://pr0game.com/uni8/')).toBeNull();
    expect(gameServer('https://www.pr0game.com/uni8/')).toBeNull();
    expect(gameServer('https://test.pr0game.com/uni1/')).toBe('test');
    expect(gameServer('https://TEST.pr0game.com')).toBe('test');
    expect(gameServer('https://pr0game.example.org/uni1/')).toBe('pr0game.example.org');
    expect(gameServer('')).toBeNull();
    expect(gameServer(null)).toBeNull();
  });
});
