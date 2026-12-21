// One-off repair of the sync time of foreign espionage stored before `hostile_spying.created_at` (migration 107):
// those rows got the time of the espionage, which let a message synced the next day fill a missed day of the sync
// streak. Imports only the parser and types, so db.ts can run it as a data migration without an import cycle.
import { gunzipSync } from 'node:zlib';
import { localToEpoch, parsePage, type HubRecord } from '@pr0hub/core';
import type { DB } from '../db.js';

/** Records of a stored raw sync. */
export type RawParse = (raw: { url: string | null; html_gz: Buffer | null; text_gz: Buffer | null }) => HubRecord[];

const parseRaw: RawParse = (raw) => {
  try {
    return parsePage({
      html: raw.html_gz ? gunzipSync(raw.html_gz).toString('utf8') : null,
      text: raw.text_gz ? gunzipSync(raw.text_gz).toString('utf8') : null,
      url: raw.url,
    }).records;
  } catch {
    return [];
  }
};

const zoneOf = (settings: string) => (JSON.parse(settings) as { timezone?: string }).timezone || 'Europe/Berlin';

/**
 * Sets `created_at` of the rows that still carry the espionage time (`created_at = time`) to when they were synced:
 * 1. the first stored raw messages sync that brought the message (exact; raw syncs are kept a few days only);
 * 2. else the first day with a messages sync of the member that brought something new (sync_credits kind 'sync') at
 *    or after the espionage: the message came with the first look at the messages after it. The espionage's own day
 *    keeps its time; a later day takes the time of that day's newest messages sync;
 * 3. rows before the group's first counted messages sync, or without one after them (synced by someone else), stay.
 * Returns how many rows moved to a later day or time.
 */
export function repairHostileSyncTimes(db: DB, parse: RawParse = parseRaw): number {
  const rows = db
    .prepare(
      `SELECT h.id, h.group_id, h.user_id, h.msg_id, h.time, h.from_player, h.from_g, h.from_s, h.from_p, h.target_g, h.target_s, h.target_p, u.settings
       FROM hostile_spying h JOIN groups g ON g.id = h.group_id JOIN universes u ON u.id = g.universe_id
       WHERE h.time IS NOT NULL AND h.created_at = h.time`,
    )
    .all() as {
    id: number; group_id: number; user_id: number | null; msg_id: number | null; time: number; from_player: string;
    from_g: number; from_s: number; from_p: number; target_g: number; target_s: number; target_p: number; settings: string;
  }[];
  if (!rows.length) return 0;
  const set = db.prepare('UPDATE hostile_spying SET created_at = ? WHERE id = ?');
  const synced = new Map<number, number>();
  const byMsg = new Map<string, (typeof rows)[number]>();
  const byContent = new Map<string, (typeof rows)[number]>();
  const contentKey = (group: number, time: number, from: string, f: number[], t: number[]) => JSON.stringify([group, time, from, f, t]);
  for (const r of rows) {
    if (r.msg_id != null) byMsg.set(`${r.group_id}:${r.msg_id}`, r);
    byContent.set(contentKey(r.group_id, r.time, r.from_player, [r.from_g, r.from_s, r.from_p], [r.target_g, r.target_s, r.target_p]), r);
  }

  // 1. raw messages syncs that stored foreign espionage, oldest first
  const raws = db
    .prepare(
      `SELECT r.id, r.group_id, r.created_at, r.url, p.html_gz, p.text_gz, u.settings
       FROM raw_ingests r LEFT JOIN raw_ingest_pages p ON p.id = r.id JOIN groups g ON g.id = r.group_id JOIN universes u ON u.id = g.universe_id
       WHERE r.page_type = 'messages' AND COALESCE(json_extract(r.summary, '$.counts.hostile_spying.new'), 0) > 0
       ORDER BY r.created_at, r.id`,
    )
    .iterate() as Iterable<{ id: number; group_id: number; created_at: number; url: string | null; html_gz: Buffer | null; text_gz: Buffer | null; settings: string }>;
  for (const raw of raws) {
    const tz = zoneOf(raw.settings);
    for (const rec of parse(raw)) {
      if (rec.kind !== 'hostileSpy') continue;
      const time = rec.time ? localToEpoch(rec.time, tz, raw.created_at) : null;
      const row =
        (rec.msgId != null ? byMsg.get(`${raw.group_id}:${rec.msgId}`) : undefined) ??
        (time != null
          ? byContent.get(contentKey(raw.group_id, time, rec.fromPlayerName, [rec.fromCoords.g, rec.fromCoords.s, rec.fromCoords.p], [rec.targetCoords.g, rec.targetCoords.s, rec.targetCoords.p]))
          : undefined);
      if (row && !synced.has(row.id) && raw.created_at >= row.time) synced.set(row.id, raw.created_at);
    }
  }

  // 2. the member's counted messages syncs
  const firstCredit = db.prepare("SELECT MIN(day) FROM sync_credits WHERE group_id = ? AND kind = 'sync' AND key = 'messages'").pluck();
  const nextSync = db.prepare(
    `SELECT day, last_at FROM sync_credits WHERE group_id = ? AND user_id = ? AND kind = 'sync' AND key = 'messages'
       AND (day > ? OR (day = ? AND (last_at IS NULL OR last_at >= ?))) ORDER BY day LIMIT 1`,
  );
  const dayFormat = new Map<string, Intl.DateTimeFormat>();
  const dayOf = (tz: string, epoch: number) => {
    let f = dayFormat.get(tz);
    if (!f) dayFormat.set(tz, (f = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' })));
    return f.format(new Date(epoch * 1000));
  };
  let moved = 0;
  for (const r of rows) {
    let at = synced.get(r.id);
    if (at == null && r.user_id != null) {
      const tz = zoneOf(r.settings);
      const day = dayOf(tz, r.time);
      const first = firstCredit.get(r.group_id) as string | null;
      if (first == null || day < first) continue;
      const next = nextSync.get(r.group_id, r.user_id, day, day, r.time) as { day: string; last_at: number | null } | undefined;
      if (!next) continue;
      at = next.day === day ? r.time : (next.last_at ?? localToEpoch(`${next.day} 12:00:00`, tz));
    }
    if (at == null || at === r.time) continue;
    set.run(at, r.id);
    moved++;
  }
  return moved;
}
