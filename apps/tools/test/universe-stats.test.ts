import { describe, expect, it } from 'vitest';
import { activeSections, compareDefault, overview, table, type Snapshot, type UniverseStatsPlayer } from '../src/universeStats';

const WEEK = 7 * 86400;

/** A player of the statistics file; battle columns null unless given (like the game's file). */
function player(id: number, name: string, score: number, more: Partial<UniverseStatsPlayer> = {}): UniverseStatsPlayer {
  return {
    playerId: id, playerName: name, allianceId: 0, allianceName: null, rank: 0, score,
    researchRank: 0, researchScore: Math.round(score * 0.2), buildingRank: 0, buildingScore: Math.round(score * 0.6),
    defensiveRank: 0, defensiveScore: Math.round(score * 0.05), fleetRank: 0, fleetScore: Math.round(score * 0.15),
    battlesWon: null, battlesLost: null, battlesDraw: null, debrisMetal: null, debrisCrystal: null, unitsDestroyed: null, unitsLost: null,
    ...more,
  };
}

function snapshot(takenAt: number, players: UniverseStatsPlayer[]): Snapshot {
  const ranked = [...players].sort((a, b) => b.score - a.score).map((p, i) => ({ ...p, rank: i + 1 }));
  return { uni: 8, takenAt, players: ranked };
}

const ally = (id: number, name: string) => ({ allianceId: id, allianceName: name });

const before = snapshot(1000, [
  player(1, 'Ada', 10_000, { ...ally(1, 'Alpha'), battlesWon: 30, battlesLost: 2, unitsDestroyed: 2_000_000, unitsLost: 100_000, debrisMetal: 300_000, debrisCrystal: 100_000 }),
  player(2, 'Bo', 8_000, { ...ally(1, 'Alpha'), battlesWon: 10, battlesLost: 10, unitsDestroyed: 500_000, unitsLost: 600_000 }),
  player(3, 'Cy', 2_000, ally(2, 'Beta')),
  player(4, 'Di', 500),
]);
const now = snapshot(1000 + WEEK, [
  player(1, 'Ada', 11_000, { ...ally(1, 'Alpha'), battlesWon: 40, battlesLost: 2, unitsDestroyed: 3_000_000, unitsLost: 100_000, debrisMetal: 400_000, debrisCrystal: 150_000 }),
  player(2, 'Bo', 7_000, { ...ally(1, 'Alpha'), battlesWon: 12, battlesLost: 18, unitsDestroyed: 600_000, unitsLost: 1_600_000 }),
  player(3, 'Cy', 4_000, ally(2, 'Beta')),
  player(4, 'Di', 900),
  player(5, 'Eve', 3_000, ally(3, 'Gamma')),
  // an alliance that no longer exists keeps its id in the file, without a name
  player(6, 'Fin', 100, { allianceId: 9, allianceName: null }),
]);
const rows = (id: Parameters<typeof table>[0], prev: Snapshot | null = before) => table(id, now, prev)!.rows.map((r) => [r.name, ...r.cells]);

describe('universe statistics', () => {
  it('sums the categories, averages per player and the key figures', () => {
    const ov = overview(now, null);
    const total = ov.rows.find((r) => r.category === 'total')!;
    expect(total).toMatchObject({ sum: 26_000, max: 11_000, share: 1, change: null });
    expect(total.avg).toBeCloseTo(26_000 / 6);
    expect(ov.totals).toEqual({ players: 6, alliances: 4, unitsDestroyed: 3_600_000, unitsLost: 1_700_000, debris: 550_000 });
    expect(ov.before).toBeNull();
    const delta = overview(now, before).rows[0].change!;
    expect(delta.sum).toBe(26_000 - 20_500);
    expect(delta.sumPct).toBeCloseTo(26_000 / 20_500 - 1);
    expect(delta.avg).toBeCloseTo(26_000 / 6 - 20_500 / 4);
  });

  it('lists the top players, alliances and battle records of a snapshot', () => {
    expect(rows('players', null)).toEqual([['Ada', 11_000], ['Bo', 7_000], ['Cy', 4_000], ['Eve', 3_000], ['Di', 900]]);
    expect(table('players', now, null)!.rows[0].alliance).toBe('Alpha');
    expect(rows('alliances', null)).toEqual([['Alpha', 2, 18_000], ['Beta', 1, 4_000], ['Gamma', 1, 3_000], ['[9]', 1, 100]]);
    // at least 20 battles; Bo's 30 battles at 40 % count, both listed by share
    expect(rows('fight', null)).toEqual([['Ada', [40, 42], 40 / 42], ['Bo', [12, 30], 0.4]]);
    expect(rows('battlesWon', null)).toEqual([['Ada', 42, 40], ['Bo', 30, 12]]);
    expect(rows('debris', null)).toEqual([['Ada', 550_000]]);
    expect(rows('killRatio', null)).toEqual([['Ada', [3_000_000, 100_000], 30], ['Bo', [600_000, 1_600_000], 0.375]]);
    expect(table('killRatio', now, null, { top: 5, minBattles: 20, minDestroyed: 1_000_000, minPrevPoints: 0 })!.rows.map((r) => r.name)).toEqual(['Ada']);
  });

  it('ranks a kill ratio without losses first', () => {
    const solo = snapshot(5, [player(1, 'Ada', 1, { unitsDestroyed: 200_000, unitsLost: 0 }), player(2, 'Bo', 1, { unitsDestroyed: 900_000, unitsLost: 1000 })]);
    expect(table('killRatio', solo, null)!.rows.map((r) => [r.name, r.cells[1]])).toEqual([['Ada', Infinity], ['Bo', 900]]);
  });

  it('needs the earlier snapshot for the changes', () => {
    expect(table('gainsAbs', now, null)).toBeNull();
    expect(activeSections({}, false)).not.toContain('gainsAbs');
    expect(activeSections({}, true)).toContain('gainsAbs');
    // the battle totals give way to the week's with a comparison, switched sections stay as chosen
    expect(activeSections({}, true)).not.toContain('destroyed');
    expect(activeSections({ destroyed: true, players: false }, true)).toEqual(expect.arrayContaining(['destroyed']));
    expect(activeSections({ players: false }, false)).not.toContain('players');
  });

  it('compares players by id: gains, losses, ranks, newcomers and the week of battles', () => {
    expect(rows('gainsAbs')).toEqual([['Cy', 2_000, 1], ['Ada', 1_000, 0.1], ['Di', 400, 0.8]]);
    // relative gains only from 1,000 points before: Di's 80 % does not count
    expect(rows('gainsRel')).toEqual([['Cy', 1, 2_000], ['Ada', 0.1, 1_000]]);
    expect(rows('pointLosses')).toEqual([['Bo', -1_000, -0.125]]);
    // Cy 3 → 3 (Eve is new below), Di 4 → 5, Bo 2 → 2
    expect(rows('rankChanges')).toEqual([['Di', 5, -1]]);
    expect(rows('newPlayers')).toEqual([['Eve', 3_000], ['Fin', 100]]);
    expect(rows('newAlliances')).toEqual([['Gamma', 1, 3_000], ['[9]', 1, 100]]);
    expect(rows('allianceGains')).toEqual([['Beta', 1, 2_000, 1]]);
    expect(rows('destroyedWeek')).toEqual([['Ada', 1_000_000], ['Bo', 100_000]]);
    expect(rows('lostWeek')).toEqual([['Bo', 1_000_000]]);
    expect(rows('debrisWeek')).toEqual([['Ada', 150_000]]);
    expect(rows('fleetGains')).toEqual([['Cy', 600, 300], ['Ada', 1650, 150], ['Di', 135, 60]]);
  });

  it('compares with the snapshot about a week earlier by default', () => {
    const t = 100 * 86400;
    expect(compareDefault(t, [t - 86400, t - 7 * 86400, t - 14 * 86400])).toBe(t - 7 * 86400);
    expect(compareDefault(t, [t - 86400, t - 2 * 86400])).toBe(t - 86400);
    expect(compareDefault(t, [t + 86400])).toBeNull();
  });
});
