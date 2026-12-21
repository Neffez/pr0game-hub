/**
 * pr0game's public statistics file of a universe (`stats_Universe_N.json`, written by the game's Statbuilder
 * `generateJson`): one row per player, from the newest statistics archive older than the universe's `statsjson_delay`
 * (a week by default). Read by the hub's archive and by the universe statistics tool (files uploaded there).
 */

/** A player of a snapshot (the file's columns without the `real*` ones, which the game leaves empty). */
export interface UniverseStatsPlayer {
  playerId: number;
  playerName: string;
  /** 0 without an alliance */
  allianceId: number;
  /** null without an alliance, also for an alliance that no longer exists */
  allianceName: string | null;
  rank: number;
  score: number;
  researchRank: number;
  researchScore: number;
  buildingRank: number;
  buildingScore: number;
  defensiveRank: number;
  defensiveScore: number;
  fleetRank: number;
  fleetScore: number;
  battlesWon: number | null;
  battlesLost: number | null;
  battlesDraw: number | null;
  debrisMetal: number | null;
  debrisCrystal: number | null;
  unitsDestroyed: number | null;
  unitsLost: number | null;
}

const NUMBERS = ['rank', 'score', 'researchRank', 'researchScore', 'buildingRank', 'buildingScore', 'defensiveRank', 'defensiveScore', 'fleetRank', 'fleetScore'] as const;
const OPTIONAL = ['battlesWon', 'battlesLost', 'battlesDraw', 'debrisMetal', 'debrisCrystal', 'unitsDestroyed', 'unitsLost'] as const;

/** Numbers may come as strings from the game's database driver. */
function num(v: unknown): number | null {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && /^-?\d+(\.\d+)?$/.test(v.trim())) return Number(v);
  return null;
}

/** The players of a statistics file, its time and universe; null if the text is no such file (or has no players). */
export function parseUniverseStats(text: string): { uni: number | null; takenAt: number; players: UniverseStatsPlayer[] } | null {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  if (!Array.isArray(raw) || !raw.length) return null;
  const players: UniverseStatsPlayer[] = [];
  let takenAt = 0;
  for (const r of raw as Record<string, unknown>[]) {
    if (!r || typeof r !== 'object') return null;
    const playerId = num(r.playerId);
    const time = num(r.timestamp);
    if (playerId === null || time === null || typeof r.playerName !== 'string') return null;
    takenAt = Math.max(takenAt, time);
    const p = {
      playerId,
      playerName: r.playerName,
      allianceId: num(r.allianceId) ?? 0,
      allianceName: typeof r.allianceName === 'string' && r.allianceName ? r.allianceName : null,
    } as UniverseStatsPlayer;
    for (const k of NUMBERS) p[k] = num(r[k]) ?? 0;
    for (const k of OPTIONAL) p[k] = num(r[k]);
    players.push(p);
  }
  const uni = num((raw[0] as Record<string, unknown>).playerUniverse);
  return takenAt > 0 ? { uni, takenAt, players } : null;
}
