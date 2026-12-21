import { inactiveDaysOf } from '../config.js';
import type { GroupContext } from '../context.js';
import type { DB } from '../db.js';

export type Score = { points: number; rank: number; time: number };

/** Version of a group's statistics: raised by triggers on every write to its scores and updates (migration 121). */
export function scoreVersion(db: DB, groupId: number): number {
  return (db.prepare('SELECT version FROM score_versions WHERE group_id = ?').pluck().get(groupId) as number | undefined) ?? 0;
}

/** Results per database, group and key, with the statistics version they were worked out at. */
const memos = new WeakMap<DB, Map<string, { version: number; value: unknown }>>();
/** Keys kept per database (the keys carry a time that moves with the newest update, so old ones fall out). */
const MEMO_MAX = 64;

/**
 * `compute()` once per version of the group's statistics and `key`, for what depends on nothing but the group's
 * scores and updates (and what the key holds). The result is shared by the requests: callers must not change it.
 */
export function byScores<T>(db: DB, groupId: number, key: string, compute: () => T): T {
  let memo = memos.get(db);
  if (!memo) memos.set(db, (memo = new Map()));
  const k = `${groupId}:${key}`;
  const version = scoreVersion(db, groupId);
  const hit = memo.get(k);
  if (hit && hit.version === version) return hit.value as T;
  const value = compute();
  memo.delete(k);
  if (memo.size >= MEMO_MAX) memo.delete(memo.keys().next().value!);
  memo.set(k, { version, value });
  return value;
}

/**
 * Newest synced score per category (1 total … 5 defense) of the given players: player id → type → score; with `before`
 * (Unix seconds) the newest from a statistics update before then.
 */
export function latestScores(
  db: DB,
  groupId: number,
  playerIds: number[],
  types: number[] = [1, 2, 3, 4, 5],
  before = Number.MAX_SAFE_INTEGER,
): Map<number, Record<number, Score>> {
  const out = new Map<number, Record<number, Score>>();
  if (!playerIds.length) return out;
  // one index lookup per player and category (see migration 055), not an aggregate over the whole history
  const rows = db
    .prepare(
      `SELECT ps.player_id, ps.type, ps.points, ps.rank, ps.stat_time AS time
       FROM json_each(?) id JOIN players p ON p.id = id.value AND p.group_id = ? CROSS JOIN json_each(?) t
       JOIN player_scores ps ON ps.rowid = (
         SELECT rowid FROM player_scores WHERE player_id = p.id AND type = t.value AND stat_time < ? ORDER BY stat_time DESC LIMIT 1)`,
    )
    .all(JSON.stringify(playerIds), groupId, JSON.stringify(types), before) as ({ player_id: number; type: number } & Score)[];
  for (const r of rows) out.set(r.player_id, { ...out.get(r.player_id), [r.type]: { points: r.points, rank: r.rank, time: r.time } });
  return out;
}

/** Statistics categories that add up to the total points: fleet, research, buildings, defense. */
export const PART_TYPES = [2, 3, 4, 5] as const;
/** Page times of the same statistics update may differ by a few minutes. */
const SAME_UPDATE = 15 * 60;

/** One statistics update of a player: total points and rank, the categories when all of them were synced for it. */
export type PlayerUpdate = { time: number; points: number; rank: number; parts: Record<number, number> | null };

/**
 * Points a player gained from one update to the next. Points only grow by spending resources, but they also drop when
 * fleet or defense is destroyed: a raided player who built or researched meanwhile can end with fewer total points.
 * So the gains of the categories are added up (losses left out) when both updates have all of them, else the change
 * of the total counts.
 */
export function pointsGain(prev: PlayerUpdate, cur: PlayerUpdate): number {
  if (!prev.parts || !cur.parts) return cur.points - prev.points;
  let gain = 0;
  for (const t of PART_TYPES) gain += Math.max(0, cur.parts[t] - prev.parts[t]);
  return gain;
}

/**
 * Statistics updates of the group's players (all, or `playerIds`) between `from` and `to`, oldest first: player id →
 * updates of the total points, each with the categories synced for the same update.
 */
export function playerUpdates(db: DB, groupId: number, from: number, to: number, playerIds?: number[]): Map<number, PlayerUpdate[]> {
  const rows = db
    .prepare(
      `SELECT ps.player_id, ps.type, ps.stat_time AS time, MAX(ps.points) AS points, MIN(ps.rank) AS rank FROM players p
       JOIN player_scores ps ON ps.player_id = p.id AND ps.type IN (1, 2, 3, 4, 5) AND ps.stat_time BETWEEN ? AND ?
       WHERE p.group_id = ? AND (? IS NULL OR p.id IN (SELECT value FROM json_each(?)))
       GROUP BY ps.player_id, ps.type, ps.stat_time ORDER BY ps.player_id, ps.stat_time`,
    )
    .all(from, to, groupId, playerIds ? 1 : null, JSON.stringify(playerIds ?? [])) as { player_id: number; type: number; time: number; points: number; rank: number }[];
  const totals = new Map<number, PlayerUpdate[]>();
  const parts = new Map<number, { type: number; time: number; points: number }[]>();
  for (const r of rows) {
    if (r.type === 1) {
      if (!totals.has(r.player_id)) totals.set(r.player_id, []);
      totals.get(r.player_id)!.push({ time: r.time, points: r.points, rank: r.rank, parts: null });
    } else {
      if (!parts.has(r.player_id)) parts.set(r.player_id, []);
      parts.get(r.player_id)!.push(r);
    }
  }
  for (const [id, list] of totals) {
    const own = parts.get(id);
    if (!own) continue;
    // both lists are sorted by time: a moving start keeps this linear
    let lo = 0;
    for (const u of list) {
      while (lo < own.length && own[lo].time < u.time - SAME_UPDATE) lo++;
      const near: Record<number, number> = {};
      for (let i = lo; i < own.length && own[i].time <= u.time + SAME_UPDATE; i++) near[own[i].type] ??= own[i].points;
      if (PART_TYPES.every((t) => near[t] != null)) u.parts = near;
    }
  }
  return totals;
}

/** Stat update of a player's last points gain; `atLeast`: no gain seen, the first known update (there may be older ones). */
export type PointsStall = { time: number; atLeast: boolean };

/**
 * Players without a gain in points since a synced stat update: player id → the update of the last gain.
 * Each update (from `since` on) is compared to the one before (`pointsGain`: a category that grew counts, also when
 * lost fleet or defense lowered the total); points only grow by spending resources, so the player was last online
 * before that update. Players whose newest update still has a gain are left out.
 * `playerIds` limits it to these players (all of the group otherwise).
 */
export function pointsStalls(db: DB, groupId: number, opts: { playerIds?: number[]; since?: number } = {}): Map<number, PointsStall> {
  const out = new Map<number, PointsStall>();
  for (const [id, list] of playerUpdates(db, groupId, opts.since ?? 0, Number.MAX_SAFE_INTEGER, opts.playerIds)) {
    if (list.length < 2) continue;
    let time = list[0].time;
    for (let i = 1; i < list.length; i++) if (pointsGain(list[i - 1], list[i]) > 0) time = list[i].time;
    if (time < list[list.length - 1].time) out.set(id, { time, atLeast: time === list[0].time });
  }
  return out;
}

/**
 * `pointsStalls` of the group from `since` on, kept until its statistics change (`byScores`); `playerIds` picks from
 * them (a player's stall depends on their own updates only).
 */
export function pointsStallsCached(db: DB, groupId: number, since: number, playerIds?: number[]): Map<number, PointsStall> {
  const all = byScores(db, groupId, `stalls:${since}`, () => pointsStalls(db, groupId, { since }));
  if (!playerIds) return all;
  const out = new Map<number, PointsStall>();
  for (const id of playerIds) {
    const stall = all.get(id);
    if (stall) out.set(id, stall);
  }
  return out;
}

/** The stall, unless the player was proven active after it (then the game flags them later than it tells). */
export const stallUnlessProven = (stall: PointsStall | null | undefined, lastActive: number | null | undefined): PointsStall | null =>
  stall && !(lastActive != null && lastActive > stall.time) ? stall : null;

/**
 * Lists look back twice the days until inactive from the newest update: enough for the upcoming inactivity, while
 * the whole history of every player would take long. Older gains show as "at least since" the first update in it.
 */
export const stallSince = (ctx: GroupContext, newest: number) => newest - 2 * inactiveDaysOf(ctx.universe.settings) * 86400;

/** Statistics categories of the catch-up bonus and their weight (game: buildings ×1, research ×0.8, fleet ×0.6). */
export const CATCH_UP_WEIGHTS: Record<number, number> = { 4: 1, 3: 0.8, 2: 0.6 };

/**
 * The player with the most catch-up points in the latest statistics of each category (the game compares with the best
 * player of the universe); `time`: the oldest of those three updates.
 */
export function catchUpLeader(db: DB, groupId: number) {
  return db
    .prepare(
      `WITH latest AS (SELECT type, MAX(stat_time) AS t FROM stat_snapshots WHERE group_id = ? AND who = 'player' AND type IN (2, 3, 4) GROUP BY type)
       SELECT p.name, SUM(CASE st.type WHEN 4 THEN ps.points END) AS buildings, SUM(CASE st.type WHEN 3 THEN ps.points END) AS research,
              SUM(CASE st.type WHEN 2 THEN ps.points END) AS fleet,
              SUM(ps.points * CASE st.type WHEN 4 THEN 1 WHEN 3 THEN 0.8 ELSE 0.6 END) AS weighted,
              (SELECT MIN(t) FROM latest) AS time, (SELECT COUNT(*) FROM latest) AS types
       FROM stat_snapshots st JOIN latest l ON l.type = st.type AND l.t = st.stat_time
       JOIN player_scores ps ON ps.snapshot_id = st.id JOIN players p ON p.id = ps.player_id
       WHERE st.group_id = ? AND st.who = 'player' GROUP BY ps.player_id ORDER BY weighted DESC LIMIT 1`,
    )
    .get(groupId, groupId) as
    | { name: string; buildings: number | null; research: number | null; fleet: number | null; weighted: number; time: number; types: number }
    | undefined;
}

/** Score of a player or alliance at a past statistics update; `partial`: none at or before the asked time, the first after it. */
export type ReferenceScore = { points: number; rank: number; time: number; partial: boolean };

/**
 * Reference scores of one category for a comparison "since `since`": per player (or alliance) the newest score at or
 * before `since` (a few minutes later still count, page times differ), else the oldest one before `until` (the
 * current stand), marked partial: the page of the ranks the player was on was not synced at that time.
 */
export function referenceScores(
  db: DB,
  groupId: number,
  who: 'player' | 'alliance',
  type: number,
  ids: number[],
  since: number,
  until: number,
): Map<number, ReferenceScore> {
  const out = new Map<number, ReferenceScore>();
  if (!ids.length) return out;
  const at = since + SAME_UPDATE;
  // one index lookup per player (migration 055) or alliance (migration 114), not an aggregate over the whole history
  const lookup = (cond: string, order: 'ASC' | 'DESC') =>
    who === 'player'
      ? `SELECT p.id, ps.points, ps.rank, ps.stat_time AS time
         FROM json_each(?) id JOIN players p ON p.id = id.value AND p.group_id = ?
         JOIN player_scores ps ON ps.rowid = (
           SELECT rowid FROM player_scores WHERE player_id = p.id AND type = ? AND ${cond} ORDER BY stat_time ${order} LIMIT 1)`
      : `SELECT a.id, s.points, s.rank, st.stat_time AS time
         FROM json_each(?) id JOIN alliances a ON a.id = id.value AND a.group_id = ?
         JOIN alliance_scores s ON s.rowid = (
           SELECT s2.rowid FROM alliance_scores s2 JOIN stat_snapshots st2 ON st2.id = s2.snapshot_id
           WHERE s2.alliance_id = a.id AND st2.who = 'alliance' AND st2.type = ? AND ${cond.replaceAll('stat_time', 'st2.stat_time')}
           ORDER BY st2.stat_time ${order} LIMIT 1)
         JOIN stat_snapshots st ON st.id = s.snapshot_id`;
  type Row = { id: number; points: number; rank: number; time: number };
  for (const r of db.prepare(lookup('stat_time <= ?', 'DESC')).all(JSON.stringify(ids), groupId, type, at) as Row[]) {
    out.set(r.id, { points: r.points, rank: r.rank, time: r.time, partial: false });
  }
  const missing = ids.filter((id) => !out.has(id));
  if (missing.length) {
    const later = db.prepare(lookup('stat_time > ? AND stat_time < ?', 'ASC')).all(JSON.stringify(missing), groupId, type, at, until) as Row[];
    for (const r of later) out.set(r.id, { points: r.points, rank: r.rank, time: r.time, partial: true });
  }
  return out;
}
