import { beforeAll, describe, expect, it } from 'vitest';

process.env.WEB_DIR = '/nonexistent';

const { buildApp } = await import('../src/app.js');
const { openDb } = await import('../src/db.js');
const { hashPassword } = await import('../src/auth.js');
const { defended, empireFleetPoints, memberSide, ranksAt, realUnits, withBalance } =await import('../src/repo/rank.js');
const { resolveGroup, getUniverse } = await import('../src/context.js');

const db = openDb(':memory:');
const app = buildApp(db, { logger: false });
let group = 0;
let carolId = 0;
let daveId = 0;
let carol: Record<string, string>;
const T = 1_780_000_000;

async function login(username: string, password: string) {
  const res = await app.inject({ method: 'POST', url: '/hub/api/auth/login', payload: { username, password } });
  return `hub_session=${res.cookies.find((c) => c.name === 'hub_session')!.value}`;
}

const battle = db.prepare(
  `INSERT INTO battle_reports (group_id, user_id, dedupe_key, time, g, s, p, planet_type, outcome, lost_attacker, lost_defender,
     loot_metal, loot_crystal, loot_deuterium, debris_metal, debris_crystal, created_at)
   VALUES (?, ?, ?, ?, ?, ?, ?, 'planet', ?, ?, ?, ?, 0, 0, 0, 0, ?)`,
);
let n = 0;
/** a battle of the member at target position `p` (system 1:1), at T + `dt` */
const fight = (user: number, p: number, outcome: string | null, lostAtt: number, lostDef: number, loot: number, dt = n) =>
  battle.run(group, user, `k${++n}`, T + dt, 1, 1, p, outcome, lostAtt, lostDef, loot, T + dt);

beforeAll(async () => {
  await app.ready();
  db.prepare('INSERT INTO users (username, password_hash, is_admin) VALUES (?, ?, 1)').run('admin', hashPassword('adminpass'));
  carolId = Number(db.prepare('INSERT INTO users (username, password_hash) VALUES (?, ?)').run('carol', hashPassword('carolpass')).lastInsertRowid);
  daveId = Number(db.prepare("INSERT INTO users (username, password_hash) VALUES ('dave', 'x')").run().lastInsertRowid);
  const cookie = await login('admin', 'adminpass');
  await app.inject({ method: 'POST', url: '/hub/api/admin/universes', payload: { slug: 'u8', name: 'Universum 8' }, headers: { cookie } });
  group = (await app.inject({ method: 'POST', url: '/hub/api/admin/groups', payload: { universe: 'u8', name: 'A' }, headers: { cookie } })).json().id;
  for (const id of [carolId, daveId]) db.prepare('INSERT INTO group_members (group_id, user_id) VALUES (?, ?)').run(group, id);
  carol = { cookie: await login('carol', 'carolpass'), 'x-hub-group': String(group) };

  // players: the members (by name), two enemies and an ally of the own in-game alliance
  const ally = Number(db.prepare("INSERT INTO alliances (group_id, name, tag) VALUES (?, 'Own', 'OWN')").run(group).lastInsertRowid);
  const player = (name: string, allianceId: number | null) =>
    Number(db.prepare('INSERT INTO players (group_id, name, alliance_id) VALUES (?, ?, ?)').run(group, name, allianceId).lastInsertRowid);
  const carolP = player('carol', ally);
  const daveP = player('dave', ally);
  const enemy1 = player('Enemy1', null);
  const enemy2 = player('Enemy2', null);
  const friend = player('Friend', ally);
  // planets at 1:1:p owned by the enemies (1, 2) and the ally (3)
  [enemy1, enemy2, friend].forEach((id, i) => db.prepare("INSERT INTO planets (group_id, g, s, p, name, player_id) VALUES (?, 1, 1, ?, 'x', ?)").run(group, i + 1, id));

  // statistics: carol leads fleet and total, dave research and buildings (a later update overrides the first)
  const snap = (type: number, time: number) =>
    Number(db.prepare("INSERT INTO stat_snapshots (group_id, who, type, stat_time) VALUES (?, 'player', ?, ?)").run(group, type, time).lastInsertRowid);
  const score = (s: number, playerId: number, points: number, type: number, time: number) =>
    db.prepare('INSERT INTO player_scores (snapshot_id, player_id, rank, points, type, stat_time) VALUES (?, ?, 1, ?, ?, ?)').run(s, playerId, points, type, time);
  for (const [type, c, d] of [[1, 5000, 4000], [2, 3000, 1000], [3, 100, 900], [4, 800, 2000]]) {
    const s = snap(type, T);
    score(s, carolP, c, type, T);
    score(s, daveP, d, type, T);
  }
  // fleet: dave overtakes in a later update
  const later = snap(2, T + 1000);
  score(later, daveP, 3500, 2, T + 1000);

  // carol: two wins with losses for the enemy, a farm run (enemy lost nothing), one more win; a defeat against the ally
  // does not break her streak
  fight(carolId, 1, 'win', 100, 5000, 20000);
  fight(carolId, 2, 'win', 0, 3000, 10000);
  fight(carolId, 1, 'win', 0, 0, 500);
  fight(carolId, 3, 'lose', 2000, 0, 0);
  fight(carolId, 2, 'win', 0, 1000, 1000);
  // an expedition fight (position 16) counts for nothing: neither losses nor the streak
  fight(carolId, 16, 'lose', 7777, 0, 0);
  // dave: a win, a defeat against an enemy breaks it, then two wins; loses a lot, attacks only one player
  fight(daveId, 1, 'win', 0, 100, 100);
  fight(daveId, 1, 'lose', 9000, 0, 0);
  fight(daveId, 1, 'win', 0, 200, 200);
  fight(daveId, 1, 'draw', 50, 50, 0);
  fight(daveId, 1, 'win', 0, 300, 50000);
});

describe('rank badge', () => {
  const ctx = () => resolveGroup(db, { id: carolId, username: 'carol', isAdmin: false } as never, getUniverse(db, 'u8'), group);

  it('gives each condition to its leader', () => {
    const ranks = ranksAt(db, ctx(), [carolId, daveId], [T + 10_000]).get(T + 10_000)!;
    const c = ranks.get(carolId)!;
    const d = ranks.get(daveId)!;
    expect(c.values).toMatchObject({ totalPoints: 5000, fleetPoints: 3000, unitsDestroyed: 9000, unitsLost: 2100, resources: 31500, winStreak: 3, playersAttacked: 2 });
    expect(d.values).toMatchObject({ fleetPoints: 3500, unitsDestroyed: 650, unitsLost: 9050, resources: 50300, winStreak: 2, playersAttacked: 1 });
    // 31500 / 2100 = 15 against 50300 / 9050 ≈ 5.56
    expect(c.values.profitRatio).toBe(15);
    expect(c.holds.sort()).toEqual(['playersAttacked', 'profitRatio', 'totalPoints', 'unitsDestroyed', 'winStreak']);
    expect(d.holds.sort()).toEqual(['buildingPoints', 'fleetPoints', 'researchPoints', 'resources', 'unitsLost']);
    expect(c.points).toBe(5);
    expect(d.points).toBe(5);
  });

  it('looks only at the data before the end', () => {
    // before dave's later fleet update and before most battles
    const ranks = ranksAt(db, ctx(), [carolId, daveId], [T + 3]).get(T + 3)!;
    expect(ranks.get(carolId)!.holds).toContain('fleetPoints');
    expect(ranks.get(carolId)!.values.winStreak).toBe(2);
  });

  it('counts only the last 30 days for the ratio of loot to losses', () => {
    // carol's battles take place at T + 0…5, dave's at T + 6…10: 30 days after T + 8 only dave's last three remain
    const end = T + 30 * 86_400 + 8;
    const ranks = ranksAt(db, ctx(), [carolId, daveId], [end]).get(end)!;
    // dave: loot 200 + 0 + 50000 against the draw's 50 lost
    expect(ranks.get(daveId)!.values.profitRatio).toBe(1004);
    expect(ranks.get(carolId)!.values.profitRatio).toBe(0);
    expect(ranks.get(daveId)!.holds).toContain('profitRatio');
    // the other conditions keep the whole history
    expect(ranks.get(carolId)!.values.resources).toBe(31500);
    // nothing left in the window: nobody holds it
    const later = T + 40 * 86_400;
    const none = ranksAt(db, ctx(), [carolId, daveId], [later]).get(later)!;
    expect([...none.values()].some((r) => r.holds.includes('profitRatio'))).toBe(false);
  });

  it('shares a tie and leaves a condition nobody has open', () => {
    db.prepare('INSERT INTO group_members (group_id, user_id) VALUES (?, ?)').run(group, Number(db.prepare("INSERT INTO users (username, password_hash) VALUES ('erin', 'x')").run().lastInsertRowid));
    const erin = db.prepare("SELECT id FROM users WHERE username = 'erin'").pluck().get() as number;
    const ranks = ranksAt(db, ctx(), [carolId, daveId, erin], [T + 10_000]).get(T + 10_000)!;
    expect(ranks.get(erin)!.points).toBe(0);
    // carol catches up in research: both hold it
    const carolP = db.prepare("SELECT id FROM players WHERE group_id = ? AND name = 'carol'").pluck().get(group) as number;
    const s = Number(db.prepare("INSERT INTO stat_snapshots (group_id, who, type, stat_time) VALUES (?, 'player', 3, ?)").run(group, T + 5000).lastInsertRowid);
    db.prepare('INSERT INTO player_scores (snapshot_id, player_id, rank, points, type, stat_time) VALUES (?, ?, 1, 900, 3, ?)').run(s, carolP, T + 5000);
    const tie = ranksAt(db, ctx(), [carolId, daveId], [T + 6000]).get(T + 6000)!;
    expect(tie.get(carolId)!.holds).toContain('researchPoints');
    expect(tie.get(daveId)!.holds).toContain('researchPoints');
  });

  it('takes the fleet points from a newer empire page', () => {
    const erin = db.prepare("SELECT id FROM users WHERE username = 'erin'").pluck().get() as number;
    const page = (user: number, time: number, rec: object) =>
      db.prepare('INSERT INTO empire_snapshots (group_id, user_id, created_at, data) VALUES (?, ?, ?, ?)').run(group, user, time, JSON.stringify(rec));
    const planet = (ships: Record<number, number>) => ({ coords: { g: 5, s: 5, p: 5 }, type: 'planet', name: 'x', values: ships });
    // dave: a page with the ships in flight after his newest fleet statistics (T + 1000) wins over them
    const dave = { planets: [planet({ 202: 1000 })], research: {}, flyingShips: { 203: 100 } };
    page(daveId, T + 2000, dave);
    // carol: a page older than her statistics leaves them
    page(carolId, T - 10, { planets: [planet({ 202: 99999 })], research: {}, flyingShips: {} });
    // erin: no statistics at all, a page without the ships in flight is taken as it is
    page(erin, T + 3000, { planets: [planet({ 202: 10 })], research: {} });
    const c = ctx();
    const ranks = ranksAt(db, c, [carolId, daveId, erin], [T + 10_000]).get(T + 10_000)!;
    const davePoints = empireFleetPoints(c, dave as never);
    expect(davePoints.points).toBeGreaterThan(3500);
    expect(ranks.get(daveId)!).toMatchObject({ fleetSource: 'empire', values: { fleetPoints: davePoints.points } });
    expect(ranks.get(daveId)!.holds).toContain('fleetPoints');
    expect(ranks.get(carolId)!).toMatchObject({ fleetSource: 'stats', values: { fleetPoints: 3000 } });
    expect(ranks.get(erin)!.fleetSource).toBe('empire');
    expect(ranks.get(erin)!.values.fleetPoints).toBeGreaterThan(0);
    // before the pages: the statistics again
    expect(ranksAt(db, c, [daveId], [T + 1500]).get(T + 1500)!.get(daveId)!).toMatchObject({ fleetSource: 'stats', values: { fleetPoints: 3500 } });
  });

  it('takes the own fleets\' share of an ACS from the combat report', () => {
    // small cargo 202 (2000 + 2000), light fighter 204 (3000 + 1000): carol's fleet holds 40,000 of the side's 100,000
    const fleets: [number, string, [number, number, number][]][] = [
      [0, 'Carol', [[202, 10, 10]]],
      [0, 'Bob', [[204, 15, 10]]],
      [1, 'Enemy1', [[204, 30, 0]]],
    ];
    expect(realUnits(fleets, 0, new Set(['carol']), 120_000)).toEqual({ destroyed: 48_000, lost: 0 });
    expect(realUnits(fleets, 0, new Set(['bob']), 120_000)).toEqual({ destroyed: 72_000, lost: 20_000 });
    expect(realUnits(fleets, 0, new Set(['nobody']), 120_000)).toBeNull();
  });

  it('takes the side from the combat report: a fleet holding at an ally\'s planet defends it', () => {
    const fleets: [number, string, [number, number, number][]][] = [
      [0, 'Enemy2', [[204, 1000, 0]]],
      [1, 'Friend', [[202, 10, 10]]],
      [1, 'Erin', [[204, 10, 5]]],
    ];
    expect(memberSide(fleets, new Set(['erin']))).toBe(1);
    expect(memberSide(fleets, new Set(['enemy2']))).toBe(0);
    expect(memberSide(fleets, new Set(['nobody']))).toBeNull();
    expect(defended(fleets, new Set(['erin']), false)).toBe(true);
    expect(defended(null, new Set(['erin']), true)).toBe(true);
    expect(defended(null, new Set(['erin']), false)).toBe(false);

    // erin holds at the ally's planet 1:1:3, the enemy attacks and loses 4,000,000; erin's fleet loses 5 light fighters
    const erin = db.prepare("SELECT id FROM users WHERE username = 'erin'").pluck().get() as number;
    db.prepare(
      `INSERT INTO combat_reports (group_id, report_id, time, winner, rounds, lost_attacker, lost_defender, debris_metal, debris_crystal, fleets)
       VALUES (?, 'hold1', ?, 'defender', 6, 4000000, 20000, 0, 0, ?)`,
    ).run(group, T + 20, JSON.stringify(fleets));
    const row = db
      .prepare(
        `INSERT INTO battle_reports (group_id, user_id, dedupe_key, report_id, time, g, s, p, planet_type, outcome, lost_attacker, lost_defender,
           loot_metal, loot_crystal, loot_deuterium, debris_metal, debris_crystal, created_at)
         VALUES (?, ?, 'hold1', 'hold1', ?, 1, 1, 3, 'planet', 'win', 4000000, 20000, 0, 0, 0, 0, 0, ?)`,
      )
      .run(group, erin, T + 20, T + 20);
    try {
      const e = ranksAt(db, ctx(), [erin], [T + 10_000]).get(T + 10_000)!.get(erin)!;
      // own losses 5 × 4000; destroyed in the share of erin's 40,000 of the defenders' 80,000
      expect(e.values).toMatchObject({ unitsLost: 20_000, unitsDestroyed: 2_000_000, resources: 0, playersAttacked: 0 });
    } finally {
      db.prepare('DELETE FROM battle_reports WHERE id = ?').run(row.lastInsertRowid);
      db.prepare("DELETE FROM combat_reports WHERE group_id = ? AND report_id = 'hold1'").run(group);
    }
  });

  it('starts from the player card and adds the battles after it', () => {
    const daveP = db.prepare("SELECT id FROM players WHERE group_id = ? AND name = 'dave'").pluck().get(group) as number;
    // a card synced after dave's third battle (battles take place at T + n)
    const cardTime = T + 7;
    db.prepare(
      `INSERT INTO player_combat_stats (group_id, player_id, seen_at, wins, draws, losses, destroyed, lost, debris_metal, debris_crystal,
         real_destroyed, real_lost, real_debris_metal, real_debris_crystal) VALUES (?, ?, ?, 3, 0, 1, 99, 99, 0, 0, 100000, 4000, 0, 0)`,
    ).run(group, daveP, cardTime);
    const c = ctx();
    const d = ranksAt(db, c, [daveId], [T + 10_000]).get(T + 10_000)!.get(daveId)!;
    // dave's battles at T + 8 (win: destroyed 200), T + 9 (draw: 50 / 50) and T + 10 (win: destroyed 300) come after the card
    expect(d).toMatchObject({ combatCard: cardTime, values: { unitsDestroyed: 100_550, unitsLost: 4050 } });
    // before the card: battle reports only
    expect(ranksAt(db, c, [daveId], [T + 7]).get(T + 7)!.get(daveId)!).toMatchObject({ combatCard: null });
  });

  it('raises units destroyed or lost to the balance of a newer Units statistic', () => {
    expect(withBalance(8000, 100, 20_000)).toEqual({ destroyed: 20_100, lost: 100 });
    expect(withBalance(8000, 100, -500)).toEqual({ destroyed: 8000, lost: 8500 });
    expect(withBalance(8000, 100, 7900)).toEqual({ destroyed: 8000, lost: 100 });
    const pid = (name: string) => db.prepare('SELECT id FROM players WHERE group_id = ? AND name = ?').pluck().get(group, name) as number;
    const units = (playerId: number, points: number, time: number) => {
      const s = Number(db.prepare("INSERT INTO stat_snapshots (group_id, who, type, stat_time) VALUES (?, 'player', 7, ?)").run(group, time).lastInsertRowid);
      db.prepare('INSERT INTO player_scores (snapshot_id, player_id, rank, points, type, stat_time) VALUES (?, ?, 1, ?, 7, ?)').run(s, playerId, points, time);
      return s;
    };
    // carol (no card): battles up to T + 2 destroyed 8000 and lost 100, the statistic says 20,000 more destroyed than lost;
    // her battles after it (T + 3: lost 2000, T + 4: destroyed 1000) come on top. Dave's statistic is older than his card.
    const snaps = [units(pid('carol'), 20_000, T + 2), units(pid('dave'), 999_999, T + 5)];
    const c = ctx();
    const ranks = ranksAt(db, c, [carolId, daveId], [T + 10_000]).get(T + 10_000)!;
    expect(ranks.get(carolId)!).toMatchObject({ combatCard: null, unitsStat: T + 2, values: { unitsDestroyed: 21_100, unitsLost: 2100 } });
    expect(ranks.get(daveId)!).toMatchObject({ unitsStat: null, values: { unitsDestroyed: 100_550, unitsLost: 4050 } });
    // before the statistic: battle reports only
    expect(ranksAt(db, c, [carolId], [T + 2]).get(T + 2)!.get(carolId)!).toMatchObject({ unitsStat: null, values: { unitsDestroyed: 8000 } });
    for (const s of snaps) {
      db.prepare('DELETE FROM player_scores WHERE snapshot_id = ?').run(s);
      db.prepare('DELETE FROM stat_snapshots WHERE id = ?').run(s);
    }
  });

  it('is part of the achievements and the recap', async () => {
    const res = await app.inject({ method: 'GET', url: '/hub/api/u8/achievements', headers: carol });
    expect(res.statusCode).toBe(200);
    const me = res.json().members.find((m: { userId: number }) => m.userId === carolId);
    expect(me.rank.points).toBeGreaterThan(0);
    const recap = await app.inject({ method: 'GET', url: '/hub/api/u8/recap?period=start', headers: carol });
    expect(recap.statusCode).toBe(200);
    expect(Array.isArray(recap.json().ranks)).toBe(true);
  });
});
