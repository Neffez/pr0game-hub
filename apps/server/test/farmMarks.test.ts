import { beforeAll, describe, expect, it } from 'vitest';

process.env.WEB_DIR = '/nonexistent';

const { buildApp } = await import('../src/app.js');
const { openDb } = await import('../src/db.js');
const { hashPassword } = await import('../src/auth.js');

const db = openDb(':memory:');
const app = buildApp(db, { logger: false });
let groupA = 0;
let carol: Record<string, string>;
let dave: Record<string, string>;
let carolB: Record<string, string>;

async function login(username: string, password: string) {
  const res = await app.inject({ method: 'POST', url: '/hub/api/auth/login', payload: { username, password } });
  return `hub_session=${res.cookies.find((c) => c.name === 'hub_session')!.value}`;
}
const call = (method: string, url: string, headers: Record<string, string>, payload?: object) =>
  app.inject({ method: method as 'GET', url: `/hub/api/u8${url}`, headers, payload });

beforeAll(async () => {
  await app.ready();
  db.prepare('INSERT INTO users (username, password_hash, is_admin) VALUES (?, ?, 1)').run('admin', hashPassword('adminpass'));
  const carolId = db.prepare('INSERT INTO users (username, password_hash) VALUES (?, ?)').run('carol', hashPassword('carolpass')).lastInsertRowid;
  const daveId = db.prepare('INSERT INTO users (username, password_hash) VALUES (?, ?)').run('dave', hashPassword('davepass')).lastInsertRowid;
  const h = { headers: { cookie: await login('admin', 'adminpass') } };
  await app.inject({ method: 'POST', url: '/hub/api/admin/universes', payload: { slug: 'u8', name: 'Universum 8' }, ...h });
  groupA = (await app.inject({ method: 'POST', url: '/hub/api/admin/groups', payload: { universe: 'u8', name: 'A' }, ...h })).json().id;
  const groupB = (await app.inject({ method: 'POST', url: '/hub/api/admin/groups', payload: { universe: 'u8', name: 'B' }, ...h })).json().id;
  db.prepare('INSERT INTO group_members (group_id, user_id) VALUES (?, ?), (?, ?), (?, ?)').run(groupA, carolId, groupA, daveId, groupB, carolId);
  const playerId = db.prepare("INSERT INTO players (group_id, name) VALUES (?, 'Sleepy')").run(groupA).lastInsertRowid;
  db.prepare("INSERT INTO planets (group_id, g, s, p, player_id, name, has_moon, moon_name) VALUES (?, 1, 234, 5, ?, 'Home', 1, 'Mond')").run(groupA, playerId);
  const carolCookie = await login('carol', 'carolpass');
  carol = { cookie: carolCookie, 'x-hub-group': String(groupA) };
  carolB = { cookie: carolCookie, 'x-hub-group': String(groupB) };
  dave = { cookie: await login('dave', 'davepass'), 'x-hub-group': String(groupA) };
});

describe('farm list', () => {
  it('keeps the own marks with the owner, each member their own list', async () => {
    const res = await call('POST', '/farm-marks', carol, { g: 1, s: 234, p: 5, note: ' inaktiv, nicht geflaggt ' });
    expect(res.statusCode).toBe(200);
    expect((await call('POST', '/farm-marks', carol, { g: 1, s: 234, p: 5, type: 'moon' })).statusCode).toBe(200);
    // another member marks the same planet: no conflict, a list of their own
    expect((await call('POST', '/farm-marks', dave, { g: 1, s: 234, p: 5 })).statusCode).toBe(200);
    const list = (await call('GET', '/farm-marks', carol)).json();
    expect(list.map((m: any) => `${m.planet_type}:${m.planet_name}`).sort()).toEqual(['moon:Mond', 'planet:Home']);
    expect(list.find((m: any) => m.planet_type === 'planet')).toMatchObject({ g: 1, s: 234, p: 5, note: 'inaktiv, nicht geflaggt', player_name: 'Sleepy' });
    expect((await call('GET', '/farm-marks', dave)).json()).toHaveLength(1);
    expect((await call('GET', '/farm-marks', carolB)).json()).toEqual([]);
  });

  it('changes the note when marked again and removes only own marks', async () => {
    const again = await call('POST', '/farm-marks', carol, { g: 1, s: 234, p: 5, type: 'planet', note: '' });
    const list = (await call('GET', '/farm-marks', carol)).json();
    const planet = list.find((m: any) => m.planet_type === 'planet');
    expect(again.json().id).toBe(planet.id);
    expect(planet.note).toBeNull();
    expect((await call('DELETE', `/farm-marks/${planet.id}`, dave)).statusCode).toBe(404);
    expect((await call('DELETE', `/farm-marks/${planet.id}`, carol)).statusCode).toBe(200);
    expect((await call('GET', '/farm-marks', carol)).json()).toHaveLength(1);
  });

  it('refuses bad input', async () => {
    expect((await call('POST', '/farm-marks', carol, { g: 1, s: 234, p: 99 })).statusCode).toBe(400);
    expect((await call('POST', '/farm-marks', carol, { g: 1, s: 234, p: 5, type: 'debris' })).statusCode).toBe(400);
    expect((await call('POST', '/farm-marks', carol, { g: 1, s: 234, p: 5, note: 'x'.repeat(201) })).statusCode).toBe(400);
  });
});
