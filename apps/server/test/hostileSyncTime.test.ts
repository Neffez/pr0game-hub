import { describe, expect, it } from 'vitest';

process.env.WEB_DIR = '/nonexistent';

const { openDb } = await import('../src/db.js');
const { repairHostileSyncTimes } = await import('../src/repo/hostileSyncTime.js');

describe('sync time of foreign espionage stored before it was recorded', () => {
  it('takes the raw sync, else the next counted messages sync, else leaves the row', () => {
    const db = openDb(':memory:');
    db.prepare("INSERT INTO universes (slug, name, settings) VALUES ('u1', 'U1', '{\"timezone\":\"UTC\"}')").run();
    const uni = db.prepare("SELECT id FROM universes WHERE slug = 'u1'").pluck().get();
    const group = Number(db.prepare("INSERT INTO groups (universe_id, name) VALUES (?, 'A')").run(uni).lastInsertRowid);
    const user = Number(db.prepare("INSERT INTO users (username, password_hash) VALUES ('rolf', 'x')").run().lastInsertRowid);
    const day = (d: number, h = 12) => Math.floor(Date.UTC(2026, 10, d, h) / 1000);
    // rows as migration 107 left them: the espionage time as sync time
    const spy = (key: string, msgId: number | null, time: number, from: number) =>
      Number(
        db
          .prepare(
            `INSERT INTO hostile_spying (group_id, user_id, dedupe_key, msg_id, time, from_player, from_g, from_s, from_p, from_type, target_g, target_s, target_p, target_type, created_at)
             VALUES (?, ?, ?, ?, ?, 'Enemy', 1, 1, ?, 'planet', 1, 2, 3, 'planet', ?)`,
          )
          .run(group, user, key, msgId, time, from, time).lastInsertRowid,
      );
    const credit = (d: string, lastAt: number | null) =>
      db.prepare("INSERT INTO sync_credits (group_id, user_id, day, kind, key, count, last_at) VALUES (?, ?, ?, 'sync', 'messages', 1, ?)").run(group, user, d, lastAt);

    // a: still in a raw sync (by message id), synced two days later
    const a = spy('a', 77, day(20), 4);
    db.prepare("INSERT INTO raw_ingests (group_id, user_id, source, page_type, summary, created_at) VALUES (?, ?, 'paste', 'messages', ?, ?)").run(
      group, user, JSON.stringify({ counts: { hostile_spying: { new: 1, duplicate: 0 } } }), day(22, 9),
    );
    // b: no raw sync; the member's messages syncs: the 18th before the espionage (10 o'clock), the 19th → that day
    credit('2026-11-17', day(17));
    credit('2026-11-18', day(18, 10));
    credit('2026-11-19', day(19, 20));
    const b = spy('b', null, day(18, 15), 5);
    // c: a messages sync later on the espionage's day → stays
    credit('2026-11-21', day(21, 23));
    const c = spy('c', null, day(21, 8), 6);
    // d: before the group's first counted messages sync → unknown, stays
    const d = spy('d', null, day(10), 7);

    const moved = repairHostileSyncTimes(db, () => [
      {
        kind: 'hostileSpy', msgId: 77, time: null, fromPlanetName: 'X', fromPlayerName: 'Enemy', fromCoords: { g: 1, s: 1, p: 4 }, fromType: 'planet',
        targetPlanetName: 'Y', targetCoords: { g: 1, s: 2, p: 3 }, targetType: 'planet',
      },
    ]);
    const at = (id: number) => db.prepare('SELECT created_at FROM hostile_spying WHERE id = ?').pluck().get(id);
    expect(moved).toBe(2);
    expect(at(a)).toBe(day(22, 9));
    expect(at(b)).toBe(day(19, 20));
    expect(at(c)).toBe(day(21, 8));
    expect(at(d)).toBe(day(10));
    // repaired rows are left alone the next time
    expect(repairHostileSyncTimes(db, () => [])).toBe(0);
  });
});
