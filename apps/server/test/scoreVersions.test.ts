import { describe, expect, it } from 'vitest';
import { openDb } from '../src/db.js';
import { byScores, pointsStallsCached, scoreVersion } from '../src/repo/stats.js';
import { groupVersion } from '../src/repo/versions.js';

function setup() {
  const db = openDb(':memory:');
  db.prepare("INSERT INTO universes (slug, name, settings) VALUES ('u1', 'U1', '{}')").run();
  const group = (name: string) => Number(db.prepare("INSERT INTO groups (universe_id, name) VALUES ((SELECT id FROM universes WHERE slug = 'u1'), ?)").run(name).lastInsertRowid);
  const a = group('A');
  const b = group('B');
  const player = Number(db.prepare("INSERT INTO players (group_id, name) VALUES (?, 'P')").run(a).lastInsertRowid);
  const snapshot = (g: number, type: number, t: number) =>
    Number(db.prepare("INSERT INTO stat_snapshots (group_id, who, type, stat_time) VALUES (?, 'player', ?, ?)").run(g, type, t).lastInsertRowid);
  const score = (snap: number, points: number, t: number) =>
    db.prepare('INSERT INTO player_scores (snapshot_id, player_id, rank, points, type, stat_time) VALUES (?, ?, 1, ?, 1, ?)').run(snap, player, points, t);
  return { db, a, b, player, snapshot, score };
}

describe('statistics version per group', () => {
  it('rises with every write to the group’s scores and updates, and only the group’s', () => {
    const { db, a, b, snapshot, score } = setup();
    expect(scoreVersion(db, a)).toBe(0);
    const snap = snapshot(a, 1, 1000);
    const v1 = scoreVersion(db, a);
    expect(v1).toBeGreaterThan(0);
    score(snap, 100, 1000);
    const v2 = scoreVersion(db, a);
    expect(v2).toBeGreaterThan(v1);
    db.prepare('UPDATE player_scores SET points = 120').run();
    const v3 = scoreVersion(db, a);
    expect(v3).toBeGreaterThan(v2);
    db.prepare('DELETE FROM player_scores').run();
    expect(scoreVersion(db, a)).toBeGreaterThan(v3);
    expect(scoreVersion(db, b)).toBe(0);
  });

  it('works out a result once per version', () => {
    const { db, a, snapshot, score } = setup();
    let runs = 0;
    const get = () => byScores(db, a, 'test', () => ++runs);
    expect([get(), get()]).toEqual([1, 1]);
    score(snapshot(a, 1, 1000), 100, 1000);
    expect([get(), get()]).toEqual([2, 2]);
  });

  it('keeps the points stalls until new statistics arrive', () => {
    const { db, a, player, snapshot, score } = setup();
    score(snapshot(a, 1, 1000), 100, 1000);
    score(snapshot(a, 1, 2000), 100, 2000);
    expect(pointsStallsCached(db, a, 0).get(player)).toEqual({ time: 1000, atLeast: true });
    expect(pointsStallsCached(db, a, 0, [player + 1]).size).toBe(0);
    // a gain in a new update ends the stall
    score(snapshot(a, 1, 3000), 150, 3000);
    expect(pointsStallsCached(db, a, 0).get(player)).toBeUndefined();
  });

  it('leaves no counter behind when a group is deleted', () => {
    const { db, a, snapshot, score } = setup();
    score(snapshot(a, 1, 1000), 100, 1000);
    db.prepare('DELETE FROM groups WHERE id = ?').run(a);
    expect(db.prepare('SELECT COUNT(*) FROM score_versions WHERE group_id = ?').pluck().get(a)).toBe(0);
  });

  it('counts every change the overview planet list is built from, per group', () => {
    const { db, a, b, player } = setup();
    const v = () => groupVersion(db, 'planet_list_versions', a);
    const steps: [string, () => unknown][] = [
      ['planet', () => db.prepare('INSERT INTO planets (group_id, g, s, p, player_id) VALUES (?, 1, 2, 3, ?)').run(a, player)],
      ['spy report', () => db.prepare("INSERT INTO spy_reports (group_id, g, s, p, planet_type, report_time, sections) VALUES (?, 1, 2, 3, 'planet', 1, '{}')").run(a)],
      ['alias', () => db.prepare("INSERT INTO player_aliases (player_id, name, seen_until) VALUES (?, 'Old', 1)").run(player)],
      ['player', () => db.prepare("UPDATE players SET name = 'Q' WHERE id = ?").run(player)],
    ];
    for (const [what, step] of steps) {
      const before = v();
      step();
      expect(v(), what).toBeGreaterThan(before);
    }
    expect(groupVersion(db, 'planet_list_versions', b)).toBe(0);
    db.prepare('DELETE FROM groups WHERE id = ?').run(a);
    expect(db.prepare('SELECT COUNT(*) FROM planet_list_versions WHERE group_id = ?').pluck().get(a)).toBe(0);
  });
});
