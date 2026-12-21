import { gunzipSync, gzipSync } from 'node:zlib';
import { parseUniverseStats, type UniverseStatsPlayer } from '@pr0hub/core/universeStats';
import { config } from './config.js';
import type { DB } from './db.js';

type Log = { info: (o: object, m: string) => void; warn: (o: object, m: string) => void };

/**
 * Archive of pr0game's public statistics files (`stats_Universe_N.json`, parsed in `@pr0hub/core/universeStats`):
 * the game only ever serves its newest snapshot (a week old), so the hub keeps each one it sees and the universe
 * statistics tool compares two of them. Public game data, kept outside the groups.
 */

/** Stores a snapshot unless it is already archived; true if it is new. */
export function storeUniverseStats(db: DB, uni: number, text: string): { stored: boolean; takenAt: number } | null {
  const parsed = parseUniverseStats(text);
  if (!parsed) return null;
  const res = db
    .prepare('INSERT OR IGNORE INTO universe_stats (uni, taken_at, players, data_gz) VALUES (?, ?, ?, ?)')
    .run(uni, parsed.takenAt, parsed.players.length, gzipSync(text));
  return { stored: res.changes > 0, takenAt: parsed.takenAt };
}

export function listUniverseStats(db: DB): { uni: number; snapshots: { takenAt: number; fetchedAt: number; players: number }[] }[] {
  const rows = db
    .prepare('SELECT uni, taken_at AS takenAt, fetched_at AS fetchedAt, players FROM universe_stats ORDER BY uni, taken_at DESC')
    .all() as { uni: number; takenAt: number; fetchedAt: number; players: number }[];
  const out = new Map<number, { uni: number; snapshots: { takenAt: number; fetchedAt: number; players: number }[] }>();
  for (const { uni, ...s } of rows) {
    if (!out.has(uni)) out.set(uni, { uni, snapshots: [] });
    out.get(uni)!.snapshots.push(s);
  }
  return [...out.values()];
}

/* the last snapshots read, unpacked (a new week's page views ask for the same two) */
const cache = new Map<string, UniverseStatsPlayer[]>();

export function readUniverseStats(db: DB, uni: number, takenAt: number): UniverseStatsPlayer[] | null {
  const key = `${uni}:${takenAt}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const gz = db.prepare('SELECT data_gz FROM universe_stats WHERE uni = ? AND taken_at = ?').pluck().get(uni, takenAt) as Buffer | undefined;
  if (!gz) return null;
  const players = parseUniverseStats(gunzipSync(gz).toString('utf8'))?.players ?? [];
  cache.set(key, players);
  if (cache.size > 8) cache.delete(cache.keys().next().value!);
  return players;
}

/* ETag of each file at the last poll: an unchanged file answers 304 without its body */
const etags = new Map<string, string>();

/** Reads the statistics file of every configured universe and archives new snapshots; returns the new ones. */
export async function pollUniverseStats(db: DB, log: Log, fetcher = fetch): Promise<Record<number, number>> {
  const added: Record<number, number> = {};
  for (const uni of config.universeStats.universes) {
    const url = config.universeStats.url.replace('{uni}', String(uni));
    try {
      const headers: Record<string, string> = { 'user-agent': 'pr0game-hub universe statistics archive' };
      const etag = etags.get(url);
      if (etag) headers['if-none-match'] = etag;
      const res = await fetcher(url, { headers, signal: AbortSignal.timeout(60_000) });
      // universes without the file (none, closed or registration only) answer 404
      if (res.status === 304 || res.status === 404) continue;
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const result = storeUniverseStats(db, uni, await res.text());
      if (!result) {
        log.warn({ uni, url }, 'universe statistics: not a statistics file');
        continue;
      }
      const tag = res.headers.get('etag');
      if (tag) etags.set(url, tag);
      if (result.stored) added[uni] = result.takenAt;
    } catch (e) {
      log.warn({ uni, url, reason: (e as Error).message }, 'universe statistics fetch failed');
    }
  }
  if (Object.keys(added).length) log.info({ added }, 'universe statistics archived');
  return added;
}

/** Polls the statistics files a minute after the start, then every config.universeStats.hours hours (0 = off). */
export function startUniverseStatsPoller(db: DB, log: Log) {
  if (!(config.universeStats.hours > 0) || !config.universeStats.universes.length) return () => {};
  let busy = false;
  const run = async () => {
    if (busy) return;
    busy = true;
    try {
      await pollUniverseStats(db, log);
    } finally {
      busy = false;
    }
  };
  const first = setTimeout(run, 60_000);
  const timer = setInterval(run, config.universeStats.hours * 3600_000);
  return () => {
    clearTimeout(first);
    clearInterval(timer);
  };
}
