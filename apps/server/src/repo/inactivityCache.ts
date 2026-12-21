import { universeNow, type GroupContext } from '../context.js';
import type { DB } from '../db.js';
import type { EventBus } from '../events.js';
import { groupUniverse } from '../notify.js';
import { economyOf, primeEconomy, type Economy } from './economy.js';
import type { GroupSignals } from './inactivity.js';

/**
 * Precomputed inactivity signals (table `inactivity_signals`, migration 109). Collecting the signals of every player
 * (`groupSignals`) reads the statistics, spy reports and battles of two inactivity periods and takes about a second
 * in a big universe; the overview, the farm finder and the player page need them on every load. They are stored per
 * group and production settings and used while
 * - no table they are read from changed since (the migration's triggers set `dirty` on every write, so no code path
 *   can forget to say so),
 * - they are at most `MAX_AGE` old: the window moves with the clock, so data leaving it at its start counts until then,
 * - and they come from this code (`VERSION`).
 * Otherwise the request collects them itself and stores them. After data events of a group its dirty signals are
 * collected again in the background (`startSignalRefresh`), so the next page load finds them ready.
 * A query of `groupSignals` on a further table needs dirty triggers for it in a migration (see 109).
 */

/** Raise when the signals or their meaning change: stored ones of an older version are collected again. */
export const VERSION = 2;
/** Stored signals are used up to this age (seconds of the universe's clock). */
export const MAX_AGE = 10 * 60;
/** Background refresh: this long after a data event of a group, and at most once per this interval per group. */
const QUIET_MS = 5_000;
const MIN_INTERVAL_MS = 60_000;
/**
 * While a group has the hub open, its signals are also collected again this long (seconds) before they reach
 * `MAX_AGE`, checked every `RENEW_CHECK_MS`: a page load after a quiet while then finds them ready, instead of
 * collecting them in the request while every other request waits.
 */
export const RENEW_BEFORE = 3 * 60;
const RENEW_CHECK_MS = 60_000;

const economyKey = (e: Pick<Economy, 'resourceSpeed' | 'storageFactor'>) => `${e.resourceSpeed}:${e.storageFactor}`;

type Row = { version: number; as_of: number; stamp: number; dirty: number };

/** Parsed signals by group and economy, as long as the row's stamp matches (saves parsing them on every request). */
const parsed = new Map<string, { stamp: number; signals: GroupSignals }>();
let lastStamp = 0;
/** A stamp per write, increasing also within the same millisecond. */
const nextStamp = () => (lastStamp = Math.max(lastStamp + 1, Date.now()));

/** The group's signals at the universe's now: stored ones while valid, else `collect()` (stored for the next). */
export function currentSignals(db: DB, ctx: GroupContext, collect: () => GroupSignals): GroupSignals {
  const key = economyKey(economyOf(db, ctx));
  const row = db
    .prepare('SELECT version, as_of, stamp, dirty FROM inactivity_signals WHERE group_id = ? AND eco_key = ?')
    .get(ctx.groupId, key) as Row | undefined;
  if (row && !row.dirty && row.version === VERSION && ctx.now >= row.as_of && ctx.now - row.as_of <= MAX_AGE) {
    const memo = parsed.get(`${ctx.groupId}:${key}`);
    if (memo?.stamp === row.stamp) return memo.signals;
    const data = db.prepare('SELECT data FROM inactivity_signals WHERE group_id = ? AND eco_key = ?').pluck().get(ctx.groupId, key) as string;
    const signals = JSON.parse(data) as GroupSignals;
    parsed.set(`${ctx.groupId}:${key}`, { stamp: row.stamp, signals });
    return signals;
  }
  const signals = collect();
  store(db, ctx.groupId, key, signals);
  return signals;
}

function store(db: DB, groupId: number, key: string, signals: GroupSignals) {
  const stamp = nextStamp();
  db.prepare(
    `INSERT INTO inactivity_signals (group_id, eco_key, version, as_of, stamp, dirty, data) VALUES (?, ?, ?, ?, ?, 0, ?)
     ON CONFLICT (group_id, eco_key) DO UPDATE SET version = excluded.version, as_of = excluded.as_of, stamp = excluded.stamp, dirty = 0, data = excluded.data`,
  ).run(groupId, key, VERSION, signals.asOf, stamp, JSON.stringify(signals));
  parsed.set(`${groupId}:${key}`, { stamp, signals });
}

/**
 * Collects the group's stored signals again that are dirty or of an older version (only those: a group nobody looks
 * at has none); with `renew` also those that expire within `RENEW_BEFORE`. Returns how many.
 */
export function refreshSignals(db: DB, groupId: number, collect: (ctx: GroupContext) => GroupSignals, renew = false): number {
  const universe = groupUniverse(db, groupId);
  if (!universe) return 0;
  // as_of is on the universe's clock; without `renew` no row is old enough
  const staleBefore = renew ? universeNow(universe) - (MAX_AGE - RENEW_BEFORE) : -Infinity;
  const rows = db
    .prepare('SELECT eco_key FROM inactivity_signals WHERE group_id = ? AND (dirty = 1 OR version != ? OR as_of <= ?)')
    .pluck()
    .all(groupId, VERSION, staleBefore) as string[];
  if (!rows.length) return 0;
  const group = db.prepare('SELECT name, tag FROM groups WHERE id = ?').get(groupId) as { name: string; tag: string | null } | undefined;
  if (!group) return 0;
  for (const key of rows) {
    const [resourceSpeed, storageFactor] = key.split(':').map(Number);
    // nobody's request: no own messages (they are added per viewer), the production settings of the stored row
    const ctx: GroupContext = {
      user: { id: 0, username: '', isAdmin: false, lang: 'de', dateFormat: 'auto' },
      universe,
      groupId,
      groupName: group.name,
      groupTag: group.tag,
      role: 'member',
      now: universeNow(universe),
    };
    primeEconomy(ctx, { resourceSpeed, storageFactor, speedSource: 'settings' });
    store(db, groupId, key, collect(ctx));
  }
  return rows.length;
}

/**
 * Refreshes dirty signals shortly after data events of a group (at most once per minute), and renews the signals of
 * groups with the hub open before they expire (see `RENEW_BEFORE`); returns the stop.
 */
export function startSignalRefresh(
  db: DB,
  bus: EventBus,
  collect: (ctx: GroupContext) => GroupSignals,
  log?: { warn: (obj: object, msg: string) => void },
): () => void {
  const timers = new Map<number, ReturnType<typeof setTimeout>>();
  const lastRun = new Map<number, number>();
  const run = (groupId: number, renew: boolean) => {
    lastRun.set(groupId, Date.now());
    try {
      refreshSignals(db, groupId, collect, renew);
    } catch (err) {
      log?.warn({ err, groupId }, 'inactivity signals refresh failed');
    }
  };
  const stop = bus.onPublish((groupId, e) => {
    // a refresh already planned picks up whatever is dirty when it runs
    if (e.type !== 'data' || timers.has(groupId)) return;
    const wait = Math.max(QUIET_MS, (lastRun.get(groupId) ?? 0) + MIN_INTERVAL_MS - Date.now());
    timers.set(
      groupId,
      setTimeout(() => {
        timers.delete(groupId);
        run(groupId, false);
      }, wait),
    );
  });
  const renewal = setInterval(() => {
    for (const groupId of bus.connectedGroups()) {
      // a refresh after data events is planned: it runs soon anyway
      if (!timers.has(groupId)) run(groupId, true);
    }
  }, RENEW_CHECK_MS);
  return () => {
    stop();
    clearInterval(renewal);
    for (const t of timers.values()) clearTimeout(t);
    timers.clear();
  };
}
