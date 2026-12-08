import { beforeAll, describe, expect, it } from 'vitest';
import { productionOf } from '@pr0hub/core/production';

process.env.WEB_DIR = '/nonexistent';

const { buildApp } = await import('../src/app.js');
const { openDb, now } = await import('../src/db.js');
const { hashPassword } = await import('../src/auth.js');

const db = openDb(':memory:');
const app = buildApp(db, { logger: false });
const t = now();
const H = 3600;
let group = 0;
let farm = 0;
let headers: Record<string, string>;

async function login(username: string, password: string) {
  const res = await app.inject({ method: 'POST', url: '/hub/api/auth/login', payload: { username, password } });
  return `hub_session=${res.cookies.find((c) => c.name === 'hub_session')!.value}`;
}
const MINES = { 1: 24, 2: 20, 3: 14, 4: 24, 22: 9, 23: 9, 24: 9 };
const RESEARCH = { 113: 10, 131: 5, 132: 4 };
const FLEET = { 212: 100 };
const prod = (levels: Record<number, number>) => productionOf({ levels: { ...levels, ...FLEET }, research: RESEARCH, temp: 43, resourceSpeed: 2 });
const START = { 901: 100_000, 902: 80_000, 903: 50_000 };

let nextPos = 1;
/** Two reports 4 h apart on a new position, the second with `delta` on top of the production. */
async function hints(delta: number[], o: { type?: string; end?: Record<number, number>; before?: Record<number, unknown>; loot?: boolean; after?: Record<number, unknown> } = {}) {
  const s = nextPos++;
  const type = o.type ?? 'planet';
  const p = prod(MINES);
  const hours = type === 'moon' ? 0 : 4;
  const end = Object.fromEntries(([901, 902, 903] as const).map((r, k) => [r, Math.floor(START[r] + hours * p[r] + delta[k])]));
  const add = (time: number, sections: object) =>
    db
      .prepare("INSERT INTO spy_reports (group_id, g, s, p, planet_type, player_id, player_name, report_time, sections) VALUES (?, 1, ?, 8, ?, ?, 'Farm', ?, ?)")
      .run(group, s, type, farm, time, JSON.stringify(sections));
  add(t - 5 * H, { 900: { ...START, 911: p.energy }, 0: MINES, 100: RESEARCH, 200: FLEET, ...o.before });
  add(t - H, { 900: { ...end, 911: prod(o.end ?? MINES).energy }, 0: o.end ?? MINES, 100: RESEARCH, 200: FLEET, ...o.after });
  if (o.loot) {
    db.prepare(
      `INSERT INTO battle_reports (group_id, dedupe_key, time, g, s, p, planet_type, lost_attacker, lost_defender, loot_metal, loot_crystal, loot_deuterium, debris_metal, debris_crystal)
       VALUES (?, ?, ?, 1, ?, 8, ?, 0, 0, 1, 1, 1, 0, 0)`,
    ).run(group, `b${s}`, t - 2 * H, s, type);
  }
  const res = await app.inject({ method: 'GET', url: `/hub/api/u8/spy/1/${s}/8?type=${type}`, headers });
  return res.json().reports[0].resourceChange;
}

beforeAll(async () => {
  await app.ready();
  db.prepare('INSERT INTO users (username, password_hash, is_admin) VALUES (?, ?, 1)').run('admin', hashPassword('adminpass'));
  const cookie = await login('admin', 'adminpass');
  await app.inject({ method: 'POST', url: '/hub/api/admin/universes', payload: { slug: 'u8', name: 'Universum 8' }, headers: { cookie } });
  db.prepare("UPDATE universes SET settings = json_set(COALESCE(settings, '{}'), '$.resourceMultiplier', 5000) WHERE slug = 'u8'").run();
  group = (await app.inject({ method: 'POST', url: '/hub/api/admin/groups', payload: { universe: 'u8', name: 'A' }, headers: { cookie } })).json().id;
  headers = { cookie, 'x-hub-group': String(group) };
  farm = Number(db.prepare("INSERT INTO players (group_id, name) VALUES (?, 'Farm')").run(group).lastInsertRowid);
});

describe('resource hints between spy reports', () => {
  it('says nothing when production explains the resources', async () => {
    expect(await hints([0, 0, 0])).toBeNull();
  });
  it('tells deuterium alone used, at most the amount really used', async () => {
    const c = await hints([0, 0, -200]);
    expect(c).toMatchObject({ since: t - 5 * H, hints: ['deuterium'], diff: { 901: 0, 902: 0 } });
    expect(c.diff[903]).toBeLessThan(-100);
    expect(c.diff[903]).toBeGreaterThanOrEqual(-200);
  });
  it('tells resources used, arrived, both and raided', async () => {
    expect((await hints([-20_000, -5000, 0])).hints).toEqual(['spent']);
    expect((await hints([30_000, 0, 0])).hints).toEqual(['arrival']);
    expect((await hints([30_000, -9000, 0])).hints).toEqual(['spent', 'arrival']);
    expect((await hints([-30_000, -30_000, -9000], { loot: true })).hints).toEqual(['raid']);
  });
  it('tells a raid by others from lost defense, not from missiles used', async () => {
    const half = [-50_000, -40_000, -25_000];
    expect((await hints(half, { before: { 400: { 401: 100, 502: 5 } }, after: { 400: { 401: 70, 502: 5 } } })).hints).toEqual(['raid']);
    expect((await hints(half, { before: { 400: { 401: 100 } }, after: { 400: {} } })).hints).toEqual(['raid']);
    expect((await hints(half, { before: { 400: { 401: 100, 502: 5 } }, after: { 400: { 401: 100, 502: 0 } } })).hints).toEqual(['spent']);
    // defense not visible in the newer report
    expect((await hints(half, { before: { 400: { 401: 100 } } })).hints).toEqual(['spent']);
    // lost, but nothing taken
    expect(await hints([0, 0, 0], { before: { 400: { 401: 100 } }, after: { 400: { 401: 70 } } })).toBeNull();
  });
  it('allows for a mine finished in between', async () => {
    const end = { ...MINES, 1: 25 };
    const more = 2 * (prod(end)[901] - prod(MINES)[901]);
    expect(await hints([more, 0, 0], { end })).toBeNull();
  });
  it('a moon produces nothing', async () => {
    expect(await hints([0, 0, 0], { type: 'moon' })).toBeNull();
    expect((await hints([0, 0, -5000], { type: 'moon' })).hints).toEqual(['deuterium']);
  });
  it('needs the buildings of the newer report', async () => {
    expect(await hints([50_000, 0, 0], { after: { 0: undefined } })).toBeNull();
  });
  it('comes with the latest reports too', async () => {
    const res = (await app.inject({ method: 'GET', url: '/hub/api/u8/spy-reports', headers })).json();
    expect(res.some((r: { resourceChange: unknown }) => r.resourceChange)).toBe(true);
  });
});
