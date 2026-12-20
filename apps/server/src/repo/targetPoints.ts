import type { DB } from '../db.js';
import { latestScores } from './stats.js';

export interface TargetPoints {
  /** building points per known planet: what one planet of the player is worth as a raid target (estimate) */
  economy: number;
  /** fleet points of the player; the fleet can be at any of the planets */
  fleet: number;
}

/**
 * Points of players that say something about the targets in a system, without research and defense: building points
 * spread evenly over all known planets of the player, and fleet points. Categories never synced count 0.
 */
export function targetPoints(db: DB, groupId: number, playerIds: number[]): Map<number, TargetPoints> {
  const ids = [...new Set(playerIds)];
  const scores = latestScores(db, groupId, ids, [2, 4]);
  const planets = new Map(
    db
      .prepare('SELECT player_id, COUNT(*) FROM planets WHERE group_id = ? AND player_id IS NOT NULL GROUP BY player_id')
      .raw()
      .all(groupId) as [number, number][],
  );
  return new Map(
    ids.map((id) => [id, { economy: (scores.get(id)?.[4]?.points ?? 0) / (planets.get(id) ?? 1), fleet: scores.get(id)?.[2]?.points ?? 0 }]),
  );
}

/** Sum over planets: economy of every planet, fleet of every player once. */
export function sumTargetPoints(planets: { player_id: number | null }[], points: Map<number, TargetPoints>): TargetPoints {
  let economy = 0;
  let fleet = 0;
  const counted = new Set<number>();
  for (const { player_id: id } of planets) {
    const p = id != null ? points.get(id) : undefined;
    if (!p) continue;
    economy += p.economy;
    if (!counted.has(id!)) fleet += p.fleet;
    counted.add(id!);
  }
  return { economy: Math.round(economy), fleet: Math.round(fleet) };
}
