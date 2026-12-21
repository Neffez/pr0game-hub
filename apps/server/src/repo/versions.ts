import type { DB } from '../db.js';

/**
 * Counters per group that triggers raise on every write to the tables a result is worked out from (migrations 121
 * `score_versions` and 122 `planet_list_versions`): such a result can be kept in memory until its counter moves.
 */
export type VersionTable = 'score_versions' | 'planet_list_versions';

export function groupVersion(db: DB, table: VersionTable, groupId: number): number {
  return (db.prepare(`SELECT version FROM ${table} WHERE group_id = ?`).pluck().get(groupId) as number | undefined) ?? 0;
}

/** Results per database, counter, group and key, with the counter's value they were worked out at. */
const memos = new WeakMap<DB, Map<string, { version: number; value: unknown }>>();
/** Keys kept per database (keys may carry a time that moves, so old ones fall out). */
const MEMO_MAX = 64;

/**
 * `compute()` once per value of the group's counter in `table` and `key`, for results that depend on nothing but the
 * counted tables (and what the key holds). The result is shared by the requests: callers must not change it.
 */
export function byVersion<T>(db: DB, table: VersionTable, groupId: number, key: string, compute: () => T): T {
  let memo = memos.get(db);
  if (!memo) memos.set(db, (memo = new Map()));
  const k = `${table}:${groupId}:${key}`;
  const version = groupVersion(db, table, groupId);
  const hit = memo.get(k);
  if (hit && hit.version === version) return hit.value as T;
  const value = compute();
  memo.delete(k);
  if (memo.size >= MEMO_MAX) memo.delete(memo.keys().next().value!);
  memo.set(k, { version, value });
  return value;
}
