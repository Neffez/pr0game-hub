import { existsSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';

process.env.WEB_DIR = '/nonexistent';

const { buildApp } = await import('../src/app.js');
const { openDb, now } = await import('../src/db.js');
const { hashPassword } = await import('../src/auth.js');
const { parsePlanRequest } = await import('../src/routes/expeditionPlan.js');

/** The worker runs the Battlerust engine, built by `pnpm build:battle` (Docker); without it the plans are skipped. */
const hasEngine = existsSync(new URL('../../../packages/battle/wasm/battlerust_bg.wasm', import.meta.url));

const db = openDb(':memory:');
const app = buildApp(db, { logger: false });

let bearer: Record<string, string>;
let group: number;

const url = '/hub/api/u8/expeditions/plan';
const post = (payload: unknown) => app.inject({ method: 'POST', url, headers: { ...bearer, 'x-hub-group': String(group) }, payload: payload as object });

beforeAll(async () => {
  await app.ready();
  db.prepare('INSERT INTO users (username, password_hash, is_admin) VALUES (?, ?, 1)').run('admin', hashPassword('adminpass'));
  const login = await app.inject({ method: 'POST', url: '/hub/api/auth/login', payload: { username: 'admin', password: 'adminpass' } });
  const h = { headers: { cookie: `hub_session=${login.cookies.find((c) => c.name === 'hub_session')!.value}` } };
  await app.inject({ method: 'POST', url: '/hub/api/admin/universes', payload: { slug: 'u8', settings: {} }, ...h });
  group = (await app.inject({ method: 'POST', url: '/hub/api/admin/groups', payload: { universe: 'u8', name: 'A' }, ...h })).json().id;
  const token = (await app.inject({ method: 'POST', url: '/hub/api/auth/tokens', ...h, payload: { name: 'agent' } })).json().token;
  bearer = { authorization: `Bearer ${token}` };
});

describe('expedition plan API', () => {
  it('checks the request', async () => {
    expect(parsePlanRequest(undefined)).toEqual({ settings: {}, wake: null, runs: 20 });
    expect(parsePlanRequest({ night: '07:30', lead: 207, use: { 209: true }, speed: 50 }).settings).toEqual({ night: '07:30', lead: 207, use: { 209: true }, speed: 50 });
    expect(parsePlanRequest({ night: 1_900_000_000 }).wake).toBe(1_900_000_000);
    for (const body of [{ speed: 55 }, { goal: 'fast' }, { use: { 401: true } }, { night: '25:00' }, { start: '1:2' }, { runs: 500 }]) {
      expect(() => parsePlanRequest(body)).toThrow();
    }
    const res = await post({ speed: 55 });
    expect(res.statusCode).toBe(400);
    expect(res.json().code).toBe('plan_invalid');
  });

  it('answers without a suggestion before an empire page is synced', async () => {
    const res = await post({});
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ reason: 'no_empire', suggestions: [], start: null, link: null });
  });

  it.skipIf(!hasEngine)("plans the caller's next wave from the moon with battles", async () => {
    const t = now();
    const empire = {
      kind: 'empire',
      planets: [
        { name: 'Home', coords: { g: 1, s: 10, p: 5 }, type: 'planet', values: { 203: 600, 204: 3000, 207: 4, 210: 3 } },
        { name: 'Moon', coords: { g: 1, s: 10, p: 5 }, type: 'moon', values: { 203: 300 } },
      ],
      research: { 124: 9, 115: 10, 117: 8, 118: 6, 109: 12, 110: 12, 111: 12 },
    };
    db.prepare('INSERT INTO empire_snapshots (group_id, user_id, created_at, data) VALUES (?, 1, ?, ?)').run(group, t - 600, JSON.stringify(empire));
    const player = db.prepare("INSERT INTO players (group_id, name) VALUES (?, 'Top')").run(group).lastInsertRowid;
    const snap = db.prepare("INSERT INTO stat_snapshots (group_id, who, type, stat_time) VALUES (?, 'player', 1, ?)").run(group, t - 3600).lastInsertRowid;
    db.prepare('INSERT INTO player_scores (snapshot_id, player_id, rank, points) VALUES (?, ?, 1, 150000000)').run(snap, player);
    const expo = db.prepare("INSERT INTO expeditions (group_id, user_id, dedupe_key, time, g, s, p, event, size) VALUES (?, 1, ?, ?, 1, 10, 16, 'Res', 'Small')");
    for (let i = 0; i < 9; i++) expo.run(group, `e${i}`, t - 3600 * (i + 1));

    const res = await post({ runs: 3, night: '07:00' });
    expect(res.statusCode).toBe(200);
    const r = res.json();
    expect(r.reason).toBeNull();
    expect(r.start).toMatchObject({ coords: [1, 10, 5], moon: true, name: 'Moon' });
    expect(r.wave).toBe(3);
    // nine of the group's expeditions in the start system: the wave of three moves on
    expect(r.target).toEqual([1, 9]);
    expect(r).toMatchObject({ topPoints: 150000000, topPlayer: 'Top', caps: { ships: 12500, resources: 25000 }, battles: true });
    expect(r.suggestions.length).toBeGreaterThan(0);
    const best = r.suggestions[0];
    expect(best.fleet[207] ?? 0).toBeLessThanOrEqual(1);
    expect(best.combatKnown).toBe(true);
    expect(best.trip.back).toBeGreaterThanOrEqual(r.night.wake);
    expect(best.events.some((e: { type: string; win: number | null }) => e.type === 'Pirates' && e.win != null)).toBe(true);
    expect(r.link).toContain('expedition-calculator/#tp=150000000');

    const without = (await post({ use: { 203: false, 204: false, 207: false } })).json();
    expect(without).toMatchObject({ reason: 'no_ships', suggestions: [] });
    // battles in a worker thread: slower while the other suites run
  }, 60_000);
});
