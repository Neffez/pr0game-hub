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

/**
 * The public key of a universe: the game's universe id, the hub's slug only for a universe without one or whose id
 * another universe shares (another game server). Public answers carry only this, the game's id and the game's name,
 * never the hub's own name.
 */
const PUBLIC_KEY = `CASE WHEN u.game_uni IS NOT NULL AND (SELECT COUNT(*) FROM universes x WHERE x.game_uni = u.game_uni) = 1
  THEN CAST(u.game_uni AS TEXT) ELSE u.slug END`;

export interface PublicUniverse {
  key: string;
  gameUni: number | null;
  name: string | null;
  endedAt: number | null;
}

/** Universes with a public battle hall: running ones first, newer game universes before older ones. */
export function publicUniverses(db: DB): (PublicUniverse & { battles: number; updatedAt: number })[] {
  return db
    .prepare(
      `SELECT ${PUBLIC_KEY} AS key, u.game_uni AS gameUni, u.game_uni_name AS name, u.ended_at AS endedAt,
         COUNT(*) AS battles, MAX(p.last_seen) AS updatedAt
       FROM universes u JOIN public_battle_hall p ON p.universe_id = u.id AND p.memorial = 0
       GROUP BY u.id ORDER BY u.ended_at IS NOT NULL, u.is_default DESC, u.game_uni IS NULL, u.game_uni DESC, key`,
    )
    .all() as (PublicUniverse & { battles: number; updatedAt: number })[];
}

/** The universe of a public key (see PUBLIC_KEY), with its hub id; null when none has it. */
export function findPublicUniverse(db: DB, key: string): (PublicUniverse & { id: number; slug: string }) | null {
  return (
    (db
      .prepare(
        `SELECT * FROM (SELECT u.id, u.slug, ${PUBLIC_KEY} AS key, u.game_uni AS gameUni, u.game_uni_name AS name, u.ended_at AS endedAt
         FROM universes u) WHERE key = ?`,
      )
      .get(key) as (PublicUniverse & { id: number; slug: string }) | undefined) ?? null
  );
}
