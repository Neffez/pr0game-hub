import { localToEpoch, type BattleHallEntry, type CombatReportRecord, type UnitCatalog } from '@pr0hub/core';
import { keepOriginalNames } from '../battleParticipants.js';
import { now, type DB } from '../db.js';

/**
 * The public battle hall of a universe, independent of groups: what anyone sees without login in the game's public
 * battle hall (index.php?page=battleHall) and on the public report pages. The source of the public battle charts.
 */

/** A fleet of a public report: units before the battle and after the last round, no start planet, no research. */
export interface PublicFleet {
  side: 'attacker' | 'defender';
  name: string;
  /** unit id -> amount */
  start: Record<string, number>;
  end: Record<string, number>;
  /** defense of the attacked planet repaired after the battle (unit id -> structures) */
  repaired?: Record<string, number>;
}

/**
 * A battle report as its public page shows it, without coordinates and research. The page shows the first and the
 * last round only: no number of rounds.
 */
export interface PublicReport {
  lost: { attacker: number; defender: number };
  debris: { metal: number; crystal: number };
  loot: { metal: number; crystal: number; deuterium: number };
  moonChance: number | null;
  moonCreated: boolean;
  moonDestruction: boolean;
  fleets: PublicFleet[];
}

/** Only what the public report page shows: coordinates (start planets, target) and research are left out. */
export function publicReport(r: CombatReportRecord): PublicReport {
  const ids = (m: Record<number, number>) => Object.fromEntries(Object.entries(m).map(([id, n]) => [id, n]));
  return {
    lost: { attacker: r.lost.attacker, defender: r.lost.defender },
    debris: { metal: r.debris.metal, crystal: r.debris.crystal },
    loot: { metal: r.loot.metal, crystal: r.loot.crystal, deuterium: r.loot.deuterium },
    moonChance: r.moonChance ?? null,
    moonCreated: !!r.moonCreated,
    moonDestruction: !!r.moonDestruction,
    fleets: r.fleets.map((f) => ({
      side: f.side,
      name: f.name,
      start: ids(f.start),
      end: ids(f.end),
      ...(f.repaired && Object.keys(f.repaired).length ? { repaired: ids(f.repaired) } : {}),
    })),
  };
}

/**
 * Adds the entries of one public battle hall page (`memorial`: 1 the page of farewell battles, 0 the one without) to
 * the universe's public hall and marks them seen by the poll started at `seenAt`. The public page shows UTC. Names
 * stored first stay (renamed or deleted accounts); returns the number of new entries.
 */
export function recordPublicHall(db: DB, universeId: number, entries: BattleHallEntry[], memorial: 0 | 1, seenAt: number): number {
  const existing = db.prepare('SELECT attackers, defenders FROM public_battle_hall WHERE universe_id = ? AND report_id = ?');
  const insert = db.prepare(
    `INSERT INTO public_battle_hall (universe_id, report_id, time, attackers, defenders, winner, units, memorial, first_seen, last_seen)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  const update = db.prepare(
    `UPDATE public_battle_hall SET attackers = ?, defenders = ?, winner = ?, units = ?, memorial = ?, last_seen = ?
     WHERE universe_id = ? AND report_id = ?`,
  );
  let added = 0;
  for (const e of entries) {
    const row = existing.get(universeId, e.reportId) as { attackers: string; defenders: string } | undefined;
    if (!row) {
      const time = e.time ? localToEpoch(e.time, 'UTC', now()) : null;
      insert.run(universeId, e.reportId, time, JSON.stringify(e.attackers), JSON.stringify(e.defenders), e.winner, e.units, memorial, seenAt, seenAt);
      added++;
      continue;
    }
    const attackers = keepOriginalNames(JSON.parse(row.attackers) as string[], e.attackers);
    const defenders = keepOriginalNames(JSON.parse(row.defenders) as string[], e.defenders);
    update.run(JSON.stringify(attackers), JSON.stringify(defenders), e.winner, e.units, memorial, seenAt, universeId, e.reportId);
  }
  return added;
}

/** Stores the public report of an entry of the universe's public hall (nothing when the hall lacks it). */
export function storePublicReport(db: DB, universeId: number, reportId: string, r: CombatReportRecord): boolean {
  return (
    db
      .prepare(
        `UPDATE public_battle_hall SET report = ?, report_status = 'archived', report_tries = report_tries + 1
         WHERE universe_id = ? AND report_id = ?`,
      )
      .run(JSON.stringify(publicReport(r)), universeId, reportId).changes > 0
  );
}

/**
 * Marks a report of the universe's public hall that is still waiting for it: `gone` (deleted in the game), `lost` (no
 * report), null (a failed try).
 */
export function markPublicReport(db: DB, universeId: number, reportId: string, status: 'gone' | 'lost' | null) {
  db.prepare(
    `UPDATE public_battle_hall SET report_status = ?, report_tries = report_tries + 1
     WHERE universe_id = ? AND report_id = ? AND report_status IS NULL`,
  ).run(status, universeId, reportId);
}

export const CHART_PERIODS = { all: 0, week: 7, month: 30 } as const;
export type ChartPeriod = keyof typeof CHART_PERIODS;

export const CHART_KINDS = ['single', 'album'] as const;
export type ChartKind = (typeof CHART_KINDS)[number];

/**
 * A single: one player won alone (attacking or defending, against one or more); an album: the winning side had
 * several players (an ACS attack or an ACS defense that won). A draw has no winner (charts leave draws out unless
 * asked): a single when one player stood on each side, else an album. A deleted account may leave a side without
 * names: it counts as one player.
 */
const SINGLE = `CASE winner
  WHEN 'attacker' THEN json_array_length(attackers) <= 1
  WHEN 'defender' THEN json_array_length(defenders) <= 1
  ELSE json_array_length(attackers) <= 1 AND json_array_length(defenders) <= 1 END`;

export interface ChartEntry {
  rank: number;
  reportId: string;
  time: number | null;
  attackers: string[];
  defenders: string[];
  winner: 'attacker' | 'defender' | 'draw' | null;
  units: number;
  /** the report's public page in the game */
  url: string | null;
  report: PublicReport | null;
  reportStatus: 'archived' | 'gone' | 'lost' | null;
}

/**
 * The biggest singles or albums (see `SINGLE`) of a universe's public hall, farewell battles left out, draws only
 * with `draws`. `all`: the hall
 * as the latest poll listed it (entries the game took out are gone); `week` / `month`: every entry ever listed whose
 * battle took place in the last 7 / 30 days before `at` (also ones pushed out of the hall since).
 */
export function battleChart(
  db: DB,
  universeId: number,
  gameUrl: string,
  kind: ChartKind,
  period: ChartPeriod,
  top: number,
  draws = false,
  at = now(),
): { entries: ChartEntry[]; updatedAt: number | null } {
  const updatedAt = db
    .prepare('SELECT MAX(last_seen) FROM public_battle_hall WHERE universe_id = ? AND memorial = 0')
    .pluck()
    .get(universeId) as number | null;
  if (updatedAt == null) return { entries: [], updatedAt: null };
  const days = CHART_PERIODS[period];
  const where = days ? 'time >= ?' : 'last_seen = ?';
  const rows = db
    .prepare(
      `SELECT report_id, time, attackers, defenders, winner, units, report, report_status FROM public_battle_hall
       WHERE universe_id = ? AND memorial = 0 AND ${where} AND ${kind === 'single' ? '' : 'NOT '}(${SINGLE})
         ${draws ? '' : "AND winner IN ('attacker', 'defender')"}
       ORDER BY units DESC, time ASC LIMIT ?`,
    )
    .all(universeId, days ? at - days * 86400 : updatedAt, top) as {
    report_id: string;
    time: number | null;
    attackers: string;
    defenders: string;
    winner: ChartEntry['winner'];
    units: number;
    report: string | null;
    report_status: ChartEntry['reportStatus'];
  }[];
  const base = gameUrl ? gameUrl.replace(/\/?$/, '/') : '';
  return {
    updatedAt,
    entries: rows.map((r, i) => ({
      rank: i + 1,
      reportId: r.report_id,
      time: r.time,
      attackers: JSON.parse(r.attackers),
      defenders: JSON.parse(r.defenders),
      winner: r.winner,
      units: r.units,
      url: base ? `${base}game.php?page=raport&raport=${r.report_id}` : null,
      report: r.report ? JSON.parse(r.report) : null,
      reportStatus: r.report_status,
    })),
  };
}

/** German and English names of the units in the reports of a chart, from the universe's catalog. */
export function chartUnitNames(entries: ChartEntry[], catalog: UnitCatalog): Record<string, { de: string; en: string }> {
  const names: Record<string, { de: string; en: string }> = {};
  for (const e of entries) {
    for (const f of e.report?.fleets ?? []) {
      for (const id of Object.keys(f.start)) {
        const unit = catalog.units[id];
        if (unit && !names[id]) names[id] = { de: unit.name.de, en: unit.name.en };
      }
    }
  }
  return names;
}

/** The game's universe id from a game URL like https://pr0game.com/uni8/. */
export function gameUniFromUrl(gameUrl: string): number | null {
  const m = gameUrl.match(/\/uni(\d+)\/?(?:[?#].*)?$/i);
  return m ? Number(m[1]) : null;
}

/**
 * Keeps the universe as the game names it (from the public battle hall's universe select, the id else from the game
 * URL). A page without the select keeps the name seen before.
 */
export function recordGameUniverse(db: DB, universeId: number, gameUrl: string, seen: { id: number; name: string } | undefined) {
  const id = seen?.id ?? gameUniFromUrl(gameUrl);
  db.prepare('UPDATE universes SET game_uni = COALESCE(?, game_uni), game_uni_name = COALESCE(?, game_uni_name) WHERE id = ?').run(
    id,
    seen?.name.slice(0, 60) ?? null,
    universeId,
  );
}

/** The game's own host: its universes need no server in their name. */
const GAME_HOST = 'pr0game.com';

/**
 * The game server of a game URL other than the game's own host (pr0game.com, www.pr0game.com): the subdomain of
 * pr0game.com (`test` for the test system test.pr0game.com), else the whole host. Its universes have the same ids and
 * names as the game's own (the test system's "Universum 1"), so the charts name and key them with it.
 */
export function gameServer(gameUrl: string | null | undefined): string | null {
  let host: string;
  try {
    host = new URL(gameUrl ?? '').hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return null;
  }
  if (!host || host === GAME_HOST) return null;
  return host.endsWith(`.${GAME_HOST}`) ? host.slice(0, -GAME_HOST.length - 1) : host;
}

export interface PublicUniverse {
  /**
   * Key in the public routes: the game's universe id, on another game server prefixed with it (`test-1`); the hub's
   * slug only for a universe without an id or whose key another universe shares.
   */
  key: string;
  gameUni: number | null;
  /** the game server other than the game's own host (`test`), null on pr0game.com */
  server: string | null;
  name: string | null;
  endedAt: number | null;
}

interface UniverseKeyRow {
  id: number;
  slug: string;
  gameUrl: string | null;
  gameUni: number | null;
  name: string | null;
  endedAt: number | null;
  isDefault: number;
}

/** Every universe with its public key, named as the game names it: never the hub's own name. */
function keyedUniverses(db: DB): (PublicUniverse & { id: number; slug: string; isDefault: number })[] {
  const rows = db
    .prepare(
      `SELECT id, slug, json_extract(settings, '$.gameUrl') AS gameUrl, game_uni AS gameUni, game_uni_name AS name,
         ended_at AS endedAt, is_default AS isDefault FROM universes`,
    )
    .all() as UniverseKeyRow[];
  const keyed = rows.map((r) => {
    const server = gameServer(r.gameUrl);
    const own = r.gameUni == null ? null : server ? `${server.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${r.gameUni}` : String(r.gameUni);
    return { ...r, server, own };
  });
  const taken = new Map<string, number>();
  for (const u of keyed) if (u.own) taken.set(u.own, (taken.get(u.own) ?? 0) + 1);
  return keyed.map(({ own, gameUrl: _gameUrl, ...u }) => ({ ...u, key: own && taken.get(own) === 1 && own.length <= 40 ? own : u.slug }));
}

/** Universes with a public battle hall: running ones first, the game's own server first, newer universes first. */
export function publicUniverses(db: DB): (PublicUniverse & { battles: number; updatedAt: number })[] {
  const halls = new Map(
    (
      db
        .prepare('SELECT universe_id AS id, COUNT(*) AS battles, MAX(last_seen) AS updatedAt FROM public_battle_hall WHERE memorial = 0 GROUP BY universe_id')
        .all() as { id: number; battles: number; updatedAt: number }[]
    ).map((h) => [h.id, h]),
  );
  return keyedUniverses(db)
    .filter((u) => halls.has(u.id))
    .sort(
      (a, b) =>
        Number(a.endedAt != null) - Number(b.endedAt != null) ||
        b.isDefault - a.isDefault ||
        Number(a.server != null) - Number(b.server != null) ||
        (a.server ?? '').localeCompare(b.server ?? '') ||
        Number(a.gameUni == null) - Number(b.gameUni == null) ||
        (b.gameUni ?? 0) - (a.gameUni ?? 0) ||
        a.key.localeCompare(b.key),
    )
    .map(({ key, gameUni, server, name, endedAt, id }) => ({ key, gameUni, server, name, endedAt, battles: halls.get(id)!.battles, updatedAt: halls.get(id)!.updatedAt }));
}

/** The universe of a public key, with its hub id; null when none has it. */
export function findPublicUniverse(db: DB, key: string): (PublicUniverse & { id: number; slug: string }) | null {
  const u = keyedUniverses(db).find((x) => x.key === key);
  return u ? { key: u.key, gameUni: u.gameUni, server: u.server, name: u.name, endedAt: u.endedAt, id: u.id, slug: u.slug } : null;
}
