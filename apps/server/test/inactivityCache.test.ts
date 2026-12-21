import { beforeAll, describe, expect, it, vi } from 'vitest';

process.env.WEB_DIR = '/nonexistent';

const { openDb } = await import('../src/db.js');
const { getUniverse, resolveGroup } = await import('../src/context.js');
const { groupSignals, inactivities } = await import('../src/repo/inactivity.js');
const { currentSignals, refreshSignals, startSignalRefresh, MAX_AGE, RENEW_BEFORE } = await import('../src/repo/inactivityCache.js');
const { EventBus } = await import('../src/events.js');

type Ctx = ReturnType<typeof resolveGroup>;

const db = openDb(':memory:');
const T = Math.floor(Date.now() / 1000);
let group = 0;
let alice = 0;
let bob = 0;
let player = 0;

const user = (id: number, name: string) => ({ id, username: name, isAdmin: false, lang: 'de', dateFormat: 'auto' });
/** A fresh request context (the per-request caches start empty), at `now`. */
const ctxOf = (userId: number, now = T): Ctx => ({ ...resolveGroup(db, user(userId, userId === alice ? 'alice' : 'bob'), getUniverse(db, 'u1'), group), now });
const dirty = () => db.prepare('SELECT dirty FROM inactivity_signals WHERE group_id = ?').pluck().get(group);

/** Counts how often the signals had to be collected. */
function counting(ctx: Ctx) {
  let n = 0;
  return {
    get: () => currentSignals(db, ctx, () => (n++, groupSignals(db, ctx, ctx.now))),
    get count() {
      return n;
    },
  };
}

beforeAll(() => {
  db.prepare("INSERT INTO universes (slug, name, settings) VALUES ('u1', 'U1', '{}')").run();
  group = Number(db.prepare("INSERT INTO groups (universe_id, name) VALUES ((SELECT id FROM universes WHERE slug = 'u1'), 'A')").run().lastInsertRowid);
  alice = Number(db.prepare("INSERT INTO users (username, password_hash) VALUES ('alice', 'x')").run().lastInsertRowid);
  bob = Number(db.prepare("INSERT INTO users (username, password_hash) VALUES ('bob', 'x')").run().lastInsertRowid);
  for (const id of [alice, bob]) db.prepare('INSERT INTO group_members (group_id, user_id) VALUES (?, ?)').run(group, id);
  player = Number(db.prepare("INSERT INTO players (group_id, name) VALUES (?, 'Target')").run(group).lastInsertRowid);
  db.prepare("INSERT INTO stat_snapshots (group_id, who, type, stat_time) VALUES (?, 'player', 1, ?)").run(group, T - 3600);
  db.prepare('INSERT INTO player_scores (snapshot_id, player_id, rank, points) VALUES ((SELECT MAX(id) FROM stat_snapshots), ?, 1, 1000)').run(player);
});

describe('precomputed inactivity signals', () => {
  it('stores them and uses them while nothing changed', () => {
    const a = counting(ctxOf(alice));
    a.get();
    const b = counting(ctxOf(bob, T + 60));
    b.get();
    expect([a.count, b.count]).toEqual([1, 0]);
    expect(dirty()).toBe(0);
  });

  it('becomes dirty on writes to the tables the signals are read from, whatever writes them', () => {
    const writes = [
      () => db.prepare("INSERT INTO spy_reports (group_id, g, s, p, planet_type, report_time, sections) VALUES (?, 1, 1, 1, 'planet', ?, '{}')").run(group, T - 100),
      () => db.prepare("INSERT INTO player_activity (group_id, player_id, time, source, dedupe_key) VALUES (?, ?, ?, 'manual', 'm1')").run(group, player, T - 50),
      () => db.prepare('INSERT INTO player_status_log (player_id, status, seen_at) VALUES (?, ?, ?)').run(player, '["inactive"]', T - 40),
      () => db.prepare("UPDATE players SET status = '[\"inactive\"]' WHERE id = ?").run(player),
      () => db.prepare('UPDATE player_scores SET points = 1200 WHERE player_id = ?').run(player),
      () => db.prepare('UPDATE users SET message_share = 1 WHERE id = ?').run(bob),
      () => db.prepare("UPDATE universes SET settings = '{\"inactiveDays\":5}' WHERE slug = 'u1'").run(),
      () => db.prepare('DELETE FROM spy_reports WHERE group_id = ?').run(group),
    ];
    for (const write of writes) {
      counting(ctxOf(alice)).get();
      expect(dirty()).toBe(0);
      write();
      expect(dirty()).toBe(1);
      const c = counting(ctxOf(alice));
      c.get();
      expect(c.count).toBe(1);
    }
  });

  it('does not become dirty on writes that change nothing it reads', () => {
    counting(ctxOf(alice)).get();
    db.prepare('UPDATE players SET last_seen = last_seen + 1, note = ? WHERE id = ?').run('farm', player);
    db.prepare('UPDATE group_members SET last_seen_at = ? WHERE user_id = ?').run(T, alice);
    expect(dirty()).toBe(0);
  });

  it('collects them again once older than MAX_AGE (the window moves with the clock)', () => {
    counting(ctxOf(alice)).get();
    const within = counting(ctxOf(alice, T + MAX_AGE));
    within.get();
    expect(within.count).toBe(0);
    const later = counting(ctxOf(alice, T + MAX_AGE + 1));
    later.get();
    expect(later.count).toBe(1);
  });

  it('collects them again when stored by another version of the code', () => {
    counting(ctxOf(alice)).get();
    db.prepare('UPDATE inactivity_signals SET version = 0 WHERE group_id = ?').run(group);
    const c = counting(ctxOf(alice));
    c.get();
    expect(c.count).toBe(1);
  });

  it('adds the viewer’s own messages to the stored signals: a private message proves activity only for its member', () => {
    const now = T + 2 * MAX_AGE;
    db.prepare("UPDATE players SET status = '[]' WHERE id = ?").run(player);
    db.prepare('UPDATE users SET message_share = 0').run();
    db.prepare(
      "INSERT INTO player_messages (group_id, user_id, dedupe_key, time, from_name, recipients, subject, body) VALUES (?, ?, 'pm1', ?, 'Target', '[]', 's', 'b')",
    ).run(group, alice, now - 30);
    // bob's request stores the signals, alice's uses them
    expect(inactivities(db, ctxOf(bob, now)).get(player)?.lastActive).not.toBe(now - 30);
    expect(dirty()).toBe(0);
    expect(inactivities(db, ctxOf(alice, now)).get(player)?.lastActive).toBe(now - 30);
    expect(inactivities(db, ctxOf(bob, now)).get(player)?.lastActive).not.toBe(now - 30);
    // shared now: for everybody
    db.prepare('UPDATE player_messages SET share = 1').run();
    expect(inactivities(db, ctxOf(bob, now)).get(player)?.lastActive).toBe(now - 30);
  });

  it('gives the same as collecting at the time of the request', () => {
    const now = T + 3 * MAX_AGE;
    counting(ctxOf(alice, now - 60)).get();
    const cached = inactivities(db, ctxOf(alice, now));
    db.prepare('DELETE FROM inactivity_signals').run();
    expect(cached).toEqual(inactivities(db, ctxOf(alice, now)));
  });

  it('refreshes dirty signals in the background, and only those', () => {
    counting(ctxOf(alice)).get();
    const collected: number[] = [];
    const collect = (ctx: Ctx) => (collected.push(ctx.groupId), groupSignals(db, ctx, ctx.now));
    expect(refreshSignals(db, group, collect)).toBe(0);
    db.prepare("INSERT INTO player_activity (group_id, player_id, time, source, dedupe_key) VALUES (?, ?, ?, 'fleet', 'f1')").run(group, player, T - 30);
    expect(refreshSignals(db, group, collect)).toBe(1);
    expect(collected).toEqual([group]);
    expect(dirty()).toBe(0);
    // the refresh runs at the real clock, which may be past T by now: a request before it would not use its signals
    const c = counting(ctxOf(alice, T + 60));
    c.get();
    expect(c.count).toBe(0);
  });

  it('renews signals about to expire on request, and only those', () => {
    const asOf = () => db.prepare('SELECT as_of FROM inactivity_signals WHERE group_id = ?').pluck().get(group) as number;
    const collect = (ctx: Ctx) => groupSignals(db, ctx, ctx.now);
    const t = Math.floor(Date.now() / 1000);
    db.prepare('DELETE FROM inactivity_signals').run();
    counting(ctxOf(alice, t - 60)).get();
    expect(refreshSignals(db, group, collect, true)).toBe(0);
    db.prepare('DELETE FROM inactivity_signals').run();
    counting(ctxOf(alice, t - (MAX_AGE - RENEW_BEFORE) - 10)).get();
    // not dirty: only a renewal collects them
    expect(refreshSignals(db, group, collect)).toBe(0);
    expect(refreshSignals(db, group, collect, true)).toBe(1);
    expect(asOf()).toBeGreaterThanOrEqual(t);
  });

  it('renews the signals of groups with the hub open every minute', () => {
    vi.useFakeTimers();
    try {
      const bus = new EventBus();
      let runs = 0;
      const stop = startSignalRefresh(db, bus, (ctx) => (runs++, groupSignals(db, ctx, ctx.now)));
      db.prepare('UPDATE inactivity_signals SET as_of = as_of - ?').run(MAX_AGE);
      vi.advanceTimersByTime(60_000);
      // nobody connected
      expect(runs).toBe(0);
      const leave = bus.subscribe(group, { userId: alice, isAdmin: false, send: () => {} });
      vi.advanceTimersByTime(60_000);
      expect(runs).toBe(1);
      // fresh now: the next check leaves them
      vi.advanceTimersByTime(60_000);
      expect(runs).toBe(1);
      leave();
      stop();
    } finally {
      vi.useRealTimers();
    }
  });

  it('refreshes after data events, at most once a minute per group', () => {
    vi.useFakeTimers();
    try {
      const bus = new EventBus();
      let runs = 0;
      const stop = startSignalRefresh(db, bus, (ctx) => (runs++, groupSignals(db, ctx, ctx.now)));
      const write = (key: string) => {
        db.prepare("INSERT INTO player_activity (group_id, player_id, time, source, dedupe_key) VALUES (?, ?, ?, 'fleet', ?)").run(group, player, T - 20, key);
        bus.publish(group, { type: 'data', tables: ['player_activity'] });
      };
      write('e1');
      vi.advanceTimersByTime(4_000);
      expect(runs).toBe(0);
      vi.advanceTimersByTime(1_000);
      expect([runs, dirty()]).toEqual([1, 0]);
      // more pastes right after: the next refresh waits for the minute
      write('e2');
      vi.advanceTimersByTime(30_000);
      write('e3');
      vi.advanceTimersByTime(20_000);
      expect([runs, dirty()]).toEqual([1, 1]);
      vi.advanceTimersByTime(10_000);
      expect([runs, dirty()]).toEqual([2, 0]);
      // nothing dirty: an event collects nothing
      bus.publish(group, { type: 'data', tables: ['comments'] });
      vi.advanceTimersByTime(120_000);
      expect(runs).toBe(2);
      stop();
    } finally {
      vi.useRealTimers();
    }
  });
});
