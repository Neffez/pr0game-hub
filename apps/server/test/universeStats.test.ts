import { describe, expect, it } from 'vitest';

process.env.WEB_DIR = '/nonexistent';
process.env.UNIVERSE_STATS_UNIVERSES = '7-8';

const { buildApp } = await import('../src/app.js');
const { openDb } = await import('../src/db.js');
const { pollUniverseStats } = await import('../src/universeStats.js');
const { parseUniverseStats } = await import('@pr0hub/core/universeStats');

const db = openDb(':memory:');
const app = buildApp(db, { logger: false });
const log = { info: () => {}, warn: () => {} };

/** Rows like the game's Statbuilder writes them (players without battles have null battle columns). */
function file(timestamp: number, players: [id: number, name: string, ally: string | null, score: number][]) {
  return JSON.stringify(
    players.map(([playerId, playerName, allianceName, score], i) => ({
      playerId, playerName, playerUniverse: 8, playerGalaxy: 1,
      allianceId: allianceName ? 900 : 0, allianceName,
      rank: i + 1, score, researchRank: i + 1, researchScore: 10, buildingRank: i + 1, buildingScore: score - 10,
      defensiveRank: i + 1, defensiveScore: 0, fleetRank: i + 1, fleetScore: 0,
      battlesWon: i ? null : 5, battlesLost: null, battlesDraw: null, debrisMetal: i ? null : 100, debrisCrystal: i ? null : 50,
      unitsDestroyed: i ? null : 1000, unitsLost: i ? null : 10,
      realDebrisMetal: null, realDebrisCrystal: null, realUnitsDestroyed: null, realUnitsLost: null, timestamp,
    })),
    null,
    4,
  );
}

/** A fetch answering the given files per URL (missing: 404), counting requests and honoring If-None-Match. */
function fakeFetch(files: Record<string, string>) {
  const calls: string[] = [];
  const fetcher = (async (url: string, init?: RequestInit) => {
    calls.push(url);
    const body = files[url];
    if (body === undefined) return new Response('not found', { status: 404 });
    const etag = `"${body.length}"`;
    if ((init?.headers as Record<string, string>)['if-none-match'] === etag) return new Response(null, { status: 304 });
    return new Response(body, { status: 200, headers: { etag } });
  }) as typeof fetch;
  return { fetcher, calls };
}

const U8 = 'https://pr0game.com/stats_Universe_8.json';

describe('universe statistics archive', () => {
  it('parses the game file and drops the empty columns', () => {
    const parsed = parseUniverseStats(file(1000, [[1, 'a', 'Ally', 500], [2, 'b', null, 100]]))!;
    expect(parsed.takenAt).toBe(1000);
    expect(parsed.players[0]).toMatchObject({ playerId: 1, allianceId: 900, allianceName: 'Ally', score: 500, battlesWon: 5, debrisMetal: 100 });
    expect(parsed.players[1]).toMatchObject({ allianceId: 0, allianceName: null, battlesWon: null });
    expect(parsed.players[0]).not.toHaveProperty('realUnitsLost');
    expect(parseUniverseStats('[]')).toBeNull();
    expect(parseUniverseStats('<html>')).toBeNull();
    expect(parseUniverseStats('[{"playerName":"x"}]')).toBeNull();
  });

  it('archives each snapshot once and skips unchanged and missing files', async () => {
    const files = { [U8]: file(1000, [[1, 'a', 'Ally', 500], [2, 'b', null, 100]]) };
    const { fetcher, calls } = fakeFetch(files);
    expect(await pollUniverseStats(db, log, fetcher)).toEqual({ 8: 1000 });
    expect(calls).toEqual(['https://pr0game.com/stats_Universe_7.json', U8]);
    // unchanged (304) and rewritten with the same snapshot: nothing new
    expect(await pollUniverseStats(db, log, fetcher)).toEqual({});
    files[U8] = file(1000, [[1, 'a', 'Ally', 500], [2, 'b', null, 100]]) + '\n';
    expect(await pollUniverseStats(db, log, fetcher)).toEqual({});
    files[U8] = file(2000, [[1, 'a', 'Ally', 700], [2, 'b', null, 150], [3, 'c', null, 20]]);
    expect(await pollUniverseStats(db, log, fetcher)).toEqual({ 8: 2000 });
  });

  it('lists and serves the snapshots without a login', async () => {
    await app.ready();
    const list = await app.inject({ method: 'GET', url: '/hub/api/public/universe-stats' });
    expect(list.statusCode).toBe(200);
    expect(list.json().universes).toEqual([
      { uni: 8, snapshots: [{ takenAt: 2000, fetchedAt: expect.any(Number), players: 3 }, { takenAt: 1000, fetchedAt: expect.any(Number), players: 2 }] },
    ]);
    const snap = await app.inject({ method: 'GET', url: '/hub/api/public/universe-stats/8/1000' });
    expect(snap.statusCode).toBe(200);
    expect(snap.headers['cache-control']).toContain('immutable');
    expect(snap.json()).toMatchObject({ uni: 8, takenAt: 1000, players: [{ playerName: 'a', score: 500 }, { playerName: 'b', score: 100 }] });
    expect((await app.inject({ method: 'GET', url: '/hub/api/public/universe-stats/8/1500' })).statusCode).toBe(404);
    expect((await app.inject({ method: 'GET', url: '/hub/api/public/universe-stats/x/1000' })).statusCode).toBe(400);
  });
});
