/**
 * Universe statistics: the overview and top lists of one snapshot of the game's statistics file
 * (`stats_Universe_N.json`, parsed in `@pr0hub/core/universeStats`), and with an earlier snapshot the changes in
 * between (point gains, rank changes, new players, battles of the week). The page draws them as a poster
 * (`universe-stats/poster.js`); everything here is plain data, formatted there.
 */
import { parseUniverseStats, type UniverseStatsPlayer } from '@pr0hub/core/universeStats';

export { parseUniverseStats, type UniverseStatsPlayer };

export interface Snapshot {
  /** universe number, null for an uploaded file that does not say */
  uni: number | null;
  takenAt: number;
  players: UniverseStatsPlayer[];
}

export interface Options {
  /** entries per list */
  top: number;
  /** fight performance: battles at least */
  minBattles: number;
  /** kill ratio: units destroyed at least */
  minDestroyed: number;
  /** relative point gains: points at least in the earlier snapshot */
  minPrevPoints: number;
}

export const DEFAULT_OPTIONS: Options = { top: 5, minBattles: 20, minDestroyed: 100_000, minPrevPoints: 1000 };

/** How a cell is shown: whole number, units (compact, "21,63 M"), percent, ratio, signed change, "a / b" pairs. */
export type CellKind = 'int' | 'units' | 'pct' | 'ratio' | 'delta' | 'deltaPct' | 'fraction' | 'unitsPair';
/** Colour of a cell: plain, muted, good (green), bad (red), by sign (green above 0, red below). */
export type Tone = 'plain' | 'muted' | 'good' | 'bad' | 'sign';

export interface Column {
  /** text key of the column head */
  label: string;
  kind: CellKind;
  tone: Tone;
}

/** A cell: a number, or two for the pair kinds (fraction, unitsPair). */
export type Cell = number | [number, number];

export interface Row {
  name: string;
  /** alliance shown after a player's name */
  alliance: string | null;
  cells: Cell[];
}

export interface Table {
  id: SectionId;
  /** first column: player or alliance */
  subject: 'player' | 'alliance';
  columns: Column[];
  rows: Row[];
}

export type Category = 'total' | 'fleet' | 'defense' | 'buildings' | 'research';
export const CATEGORIES: Category[] = ['total', 'fleet', 'defense', 'buildings', 'research'];
const SCORE: Record<Category, keyof UniverseStatsPlayer> = {
  total: 'score',
  fleet: 'fleetScore',
  defense: 'defensiveScore',
  buildings: 'buildingScore',
  research: 'researchScore',
};

export interface OverviewRow {
  category: Category;
  sum: number;
  avg: number;
  max: number;
  /** of the total points (0..1) */
  share: number;
  /** changes against the earlier snapshot */
  change: { sum: number; sumPct: number; avg: number; avgPct: number } | null;
}

export interface Totals {
  players: number;
  alliances: number;
  unitsDestroyed: number;
  unitsLost: number;
  debris: number;
}

export interface Overview {
  rows: OverviewRow[];
  totals: Totals;
  /** the earlier snapshot's totals, null without one */
  before: Totals | null;
}

/** Sections in poster order; `delta` ones need an earlier snapshot. */
export const SECTIONS = [
  { id: 'overview', delta: false },
  { id: 'gainsAbs', delta: true },
  { id: 'gainsRel', delta: true },
  { id: 'rankChanges', delta: true },
  { id: 'fleetGains', delta: true },
  { id: 'newPlayers', delta: true },
  { id: 'newAlliances', delta: true },
  { id: 'allianceGains', delta: true },
  { id: 'pointLosses', delta: true },
  { id: 'players', delta: false },
  { id: 'alliances', delta: false },
  { id: 'fleet', delta: false },
  { id: 'research', delta: false },
  { id: 'buildings', delta: false },
  { id: 'defense', delta: false },
  { id: 'fight', delta: false },
  { id: 'battlesWon', delta: false },
  { id: 'destroyedWeek', delta: true },
  { id: 'lostWeek', delta: true },
  { id: 'destroyed', delta: false },
  { id: 'lost', delta: false },
  { id: 'debrisWeek', delta: true },
  { id: 'debris', delta: false },
  { id: 'killRatio', delta: false },
] as const;
export type SectionId = (typeof SECTIONS)[number]['id'];

/** Shown unless switched off; the rest only when switched on. */
const DEFAULT_OFF = new Set<SectionId>(['newAlliances', 'pointLosses', 'debrisWeek']);
/** With an earlier snapshot the totals of the battles give way to the week's (switch them on to see both). */
const OFF_WITH_DELTA = new Set<SectionId>(['destroyed', 'lost', 'debris']);

export function defaultOn(id: SectionId, delta: boolean): boolean {
  return !DEFAULT_OFF.has(id) && !(delta && OFF_WITH_DELTA.has(id));
}

/** Sections to draw: in poster order, those that apply, on by default unless `choice` says otherwise. */
export function activeSections(choice: Partial<Record<SectionId, boolean>>, delta: boolean): SectionId[] {
  return SECTIONS.filter((s) => (!s.delta || delta) && (choice[s.id] ?? defaultOn(s.id, delta))).map((s) => s.id);
}

const n = (v: number | null | undefined) => v ?? 0;
const battlesOf = (p: UniverseStatsPlayer) => n(p.battlesWon) + n(p.battlesLost) + n(p.battlesDraw);
const debrisOf = (p: UniverseStatsPlayer) => n(p.debrisMetal) + n(p.debrisCrystal);
const scoreOf = (p: UniverseStatsPlayer, c: Category) => Number(p[SCORE[c]]) || 0;
const pctOf = (now: number, before: number) => (before > 0 ? (now - before) / before : 0);

function totals(players: UniverseStatsPlayer[]): Totals {
  return {
    players: players.length,
    alliances: new Set(players.filter((p) => p.allianceId).map((p) => p.allianceId)).size,
    unitsDestroyed: players.reduce((s, p) => s + n(p.unitsDestroyed), 0),
    unitsLost: players.reduce((s, p) => s + n(p.unitsLost), 0),
    debris: players.reduce((s, p) => s + debrisOf(p), 0),
  };
}

export function overview(cur: Snapshot, prev: Snapshot | null): Overview {
  const sums = (players: UniverseStatsPlayer[], c: Category) => players.reduce((s, p) => s + scoreOf(p, c), 0);
  const total = sums(cur.players, 'total');
  const rows = CATEGORIES.map((category): OverviewRow => {
    const sum = sums(cur.players, category);
    const avg = cur.players.length ? sum / cur.players.length : 0;
    let change: OverviewRow['change'] = null;
    if (prev) {
      const before = sums(prev.players, category);
      const beforeAvg = prev.players.length ? before / prev.players.length : 0;
      change = { sum: sum - before, sumPct: pctOf(sum, before), avg: avg - beforeAvg, avgPct: pctOf(avg, beforeAvg) };
    }
    return { category, sum, avg, max: Math.max(0, ...cur.players.map((p) => scoreOf(p, category))), share: total ? sum / total : 0, change };
  });
  return { rows, totals: totals(cur.players), before: prev ? totals(prev.players) : null };
}

/* ---------- lists ---------- */

const col = (label: string, kind: CellKind, tone: Tone = 'plain'): Column => ({ label, kind, tone });
const playerRow = (p: UniverseStatsPlayer, cells: Cell[]): Row => ({ name: p.playerName, alliance: p.allianceName, cells });

/** The first `top` by `key` (descending, ties by total rank), players where `key` gives null left out. */
function topBy<T>(items: T[], key: (x: T) => number | null, top: number, tie?: (x: T) => number): T[] {
  return items
    .map((x) => ({ x, k: key(x) }))
    .filter((e): e is { x: T; k: number } => e.k !== null && !Number.isNaN(e.k))
    // Infinity (a kill ratio without losses) compares too
    .sort((a, b) => (a.k === b.k ? 0 : b.k > a.k ? 1 : -1) || (tie ? tie(a.x) - tie(b.x) : 0))
    .slice(0, top)
    .map((e) => e.x);
}

interface Alliance {
  id: number;
  name: string;
  members: number;
  points: number;
}

function alliancesOf(players: UniverseStatsPlayer[]): Map<number, Alliance> {
  const out = new Map<number, Alliance>();
  for (const p of players) {
    if (!p.allianceId) continue;
    const a = out.get(p.allianceId) ?? { id: p.allianceId, name: p.allianceName ?? `[${p.allianceId}]`, members: 0, points: 0 };
    a.members++;
    a.points += p.score;
    out.set(p.allianceId, a);
  }
  return out;
}

function categoryTable(id: SectionId, cur: Snapshot, c: Category, top: number): Table {
  return {
    id,
    subject: 'player',
    columns: [col('colPoints', 'int')],
    rows: topBy(cur.players, (p) => (scoreOf(p, c) > 0 ? scoreOf(p, c) : null), top, (p) => p.rank).map((p) => playerRow(p, [scoreOf(p, c)])),
  };
}

/** A list of the snapshot (or of the changes since `prev`); null if it needs an earlier snapshot and there is none. */
export function table(id: SectionId, cur: Snapshot, prev: Snapshot | null, opt: Options = DEFAULT_OPTIONS): Table | null {
  const top = opt.top;
  const before = new Map((prev?.players ?? []).map((p) => [p.playerId, p]));
  const was = (p: UniverseStatsPlayer) => before.get(p.playerId);
  /** change of a counter since the earlier snapshot (new players count from 0) */
  const weekOf = (p: UniverseStatsPlayer, k: 'unitsDestroyed' | 'unitsLost') => n(p[k]) - n(was(p)?.[k]);
  const players = (
    columns: Column[],
    key: (p: UniverseStatsPlayer) => number | null,
    cells: (p: UniverseStatsPlayer) => Cell[],
    tie: (p: UniverseStatsPlayer) => number = (p) => p.rank,
  ): Table => ({ id, subject: 'player', columns, rows: topBy(cur.players, key, top, tie).map((p) => playerRow(p, cells(p))) });

  switch (id) {
    case 'overview':
      return null;
    case 'players':
      return categoryTable(id, cur, 'total', top);
    case 'fleet':
      return categoryTable(id, cur, 'fleet', top);
    case 'research':
      return categoryTable(id, cur, 'research', top);
    case 'buildings':
      return categoryTable(id, cur, 'buildings', top);
    case 'defense':
      return categoryTable(id, cur, 'defense', top);
    case 'alliances': {
      const list = topBy([...alliancesOf(cur.players).values()], (a) => a.points, top);
      return { id, subject: 'alliance', columns: [col('colMembers', 'int', 'muted'), col('colPoints', 'int')], rows: list.map((a) => ({ name: a.name, alliance: null, cells: [a.members, a.points] })) };
    }
    case 'fight':
      return players(
        [col('colWon', 'fraction', 'muted'), col('colPercent', 'pct', 'good')],
        (p) => (battlesOf(p) >= opt.minBattles ? n(p.battlesWon) / battlesOf(p) : null),
        (p) => [[n(p.battlesWon), battlesOf(p)], n(p.battlesWon) / battlesOf(p)],
        // the same share: more battles first
        (p) => -battlesOf(p),
      );
    case 'battlesWon':
      return players([col('colBattles', 'int', 'muted'), col('colWon', 'int', 'good')], (p) => (n(p.battlesWon) > 0 ? n(p.battlesWon) : null), (p) => [battlesOf(p), n(p.battlesWon)]);
    case 'destroyed':
      return players([col('colUnits', 'units')], (p) => (n(p.unitsDestroyed) > 0 ? n(p.unitsDestroyed) : null), (p) => [n(p.unitsDestroyed)]);
    case 'lost':
      return players([col('colUnits', 'units', 'bad')], (p) => (n(p.unitsLost) > 0 ? n(p.unitsLost) : null), (p) => [n(p.unitsLost)]);
    case 'debris':
      return players([col('colDebris', 'units')], (p) => (debrisOf(p) > 0 ? debrisOf(p) : null), (p) => [debrisOf(p)]);
    case 'killRatio':
      return players(
        [col('colDestroyedLost', 'unitsPair', 'muted'), col('colRatio', 'ratio', 'good')],
        (p) => (n(p.unitsDestroyed) >= opt.minDestroyed ? (n(p.unitsLost) > 0 ? n(p.unitsDestroyed) / n(p.unitsLost) : Infinity) : null),
        (p) => [[n(p.unitsDestroyed), n(p.unitsLost)], n(p.unitsLost) > 0 ? n(p.unitsDestroyed) / n(p.unitsLost) : Infinity],
      );
  }

  if (!prev) return null;
  switch (id) {
    case 'gainsAbs':
      return players(
        [col('colPoints', 'delta', 'sign'), col('colPercent', 'deltaPct', 'sign')],
        (p) => (was(p) && p.score - was(p)!.score > 0 ? p.score - was(p)!.score : null),
        (p) => [p.score - was(p)!.score, pctOf(p.score, was(p)!.score)],
      );
    case 'gainsRel':
      return players(
        [col('colPercent', 'deltaPct', 'sign'), col('colPoints', 'delta', 'sign')],
        (p) => (was(p) && was(p)!.score >= opt.minPrevPoints && p.score > was(p)!.score ? pctOf(p.score, was(p)!.score) : null),
        (p) => [pctOf(p.score, was(p)!.score), p.score - was(p)!.score],
      );
    case 'pointLosses':
      return players(
        [col('colPoints', 'delta', 'sign'), col('colPercent', 'deltaPct', 'sign')],
        (p) => (was(p) && p.score < was(p)!.score ? was(p)!.score - p.score : null),
        (p) => [p.score - was(p)!.score, pctOf(p.score, was(p)!.score)],
      );
    case 'fleetGains':
      return players(
        [col('colFleetPoints', 'int', 'muted'), col('colChange', 'delta', 'sign')],
        (p) => (was(p) && p.fleetScore > was(p)!.fleetScore ? p.fleetScore - was(p)!.fleetScore : null),
        (p) => [p.fleetScore, p.fleetScore - was(p)!.fleetScore],
      );
    case 'rankChanges':
      // players with points in both snapshots: the ones without share the last rank and jump with every newcomer
      return players(
        [col('colRank', 'int', 'muted'), col('colChange', 'delta', 'sign')],
        (p) => (was(p) && p.score > 0 && was(p)!.score > 0 && was(p)!.rank !== p.rank ? Math.abs(was(p)!.rank - p.rank) : null),
        (p) => [p.rank, was(p)!.rank - p.rank],
      );
    case 'newPlayers':
      return players([col('colPoints', 'int')], (p) => (!was(p) ? p.score : null), (p) => [p.score]);
    case 'destroyedWeek':
      return players([col('colUnits', 'units')], (p) => (weekOf(p, 'unitsDestroyed') > 0 ? weekOf(p, 'unitsDestroyed') : null), (p) => [weekOf(p, 'unitsDestroyed')]);
    case 'lostWeek':
      return players([col('colUnits', 'units', 'bad')], (p) => (weekOf(p, 'unitsLost') > 0 ? weekOf(p, 'unitsLost') : null), (p) => [weekOf(p, 'unitsLost')]);
    case 'debrisWeek': {
      const week = (p: UniverseStatsPlayer) => debrisOf(p) - (was(p) ? debrisOf(was(p)!) : 0);
      return players([col('colDebris', 'units')], (p) => (week(p) > 0 ? week(p) : null), (p) => [week(p)]);
    }
    case 'newAlliances':
    case 'allianceGains': {
      const now = alliancesOf(cur.players);
      const then = alliancesOf(prev.players);
      if (id === 'newAlliances') {
        const list = topBy([...now.values()].filter((a) => !then.has(a.id)), (a) => a.points, top);
        return { id, subject: 'alliance', columns: [col('colMembers', 'int', 'muted'), col('colPoints', 'int')], rows: list.map((a) => ({ name: a.name, alliance: null, cells: [a.members, a.points] })) };
      }
      const gain = (a: Alliance) => a.points - (then.get(a.id)?.points ?? 0);
      const list = topBy([...now.values()].filter((a) => then.has(a.id)), (a) => (gain(a) > 0 ? gain(a) : null), top);
      return {
        id,
        subject: 'alliance',
        columns: [col('colMembers', 'int', 'muted'), col('colPoints', 'delta', 'sign'), col('colPercent', 'deltaPct', 'sign')],
        rows: list.map((a) => ({ name: a.name, alliance: null, cells: [a.members, gain(a), pctOf(a.points, then.get(a.id)!.points)] })),
      };
    }
  }
  return null;
}

/**
 * The earlier snapshot to compare with by default: the newest at least six days before `takenAt` (a week apart,
 * whatever hour the game archives), else the next older one; null without any.
 */
export function compareDefault(takenAt: number, older: number[]): number | null {
  const before = older.filter((t) => t < takenAt).sort((a, b) => b - a);
  return before.find((t) => takenAt - t >= 6 * 86400) ?? before[0] ?? null;
}
