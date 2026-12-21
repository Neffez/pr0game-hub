import { CLASS_BUILDINGS, CLASS_DEFENSE, CLASS_FLEET, CLASS_RESOURCES, classOf, sectionPoints } from '@pr0hub/core/tech';
import type { FastifyInstance } from 'fastify';
import { config } from '../config.js';
import { withUnits } from '@pr0hub/core/units';
import { catalogOf, type GroupContext } from '../context.js';
import type { DB } from '../db.js';
import { scoreEntry, SLOT, SLOT_TOLERANCE, SLOTS, statSlots, TOLERANCE, TYPES, WINDOWS, type ScoreRow } from '../domain/stats.js';
import { latestEmpire, latestEmpires } from '../repo/empire.js';
import { latestMarketRate } from '../repo/market.js';
import { sharedFleets } from '../repo/fleets.js';
import { byScores, pointsStallsCached, stallSince, stallUnlessProven } from '../repo/stats.js';
import { memberPlayer, memberPlayers } from '../repo/members.js';
import { latestScores } from '../repo/stats.js';
import { ownSyncTimes, syncHints } from '../repo/syncHints.js';
import { myFreshness } from '../repo/freshness.js';
import { farmSimulation, farmTargets, parseFarmSim } from '../repo/farm.js';
import { contributors, CONTRIBUTOR_SCOPES, type ContributorScope } from '../repo/contributors.js';
import { HttpError } from '../auth.js';
import { myOnboarding } from '../repo/onboarding.js';
import { inactivities } from '../repo/inactivity.js';
import { clampInt, contextOf, DISPLAY, groupBy, type Q } from './util.js';
import { byVersion } from '../repo/versions.js';

export function overviewRoutes(app: FastifyInstance, db: DB) {
  const ctxOf = contextOf(db);

  app.get<{ Params: { uni: string } }>('/api/:uni/context', async (req) => {
    const ctx = ctxOf(req);
    const members = db
      .prepare(
        `SELECT u.id, u.username, ${DISPLAY} AS name, u.display_name, m.role, u.is_admin AS global_admin, m.ingame_name, m.last_seen_at
         FROM group_members m JOIN users u ON u.id = m.user_id WHERE m.group_id = ? ORDER BY name COLLATE NOCASE`,
      )
      .all(ctx.groupId);
    // own research + planets (latest empire page) for flight time and missile links: silo level and missiles per planet
    const empire = latestEmpire(db, ctx, ctx.user.id);
    const rec = empire?.rec;
    // own player and total points: weak/strong (noob protection) are derived from them
    const playerId = memberPlayer(db, ctx, ctx.user.id);
    return {
      universe: ctx.universe,
      group: { id: ctx.groupId, name: ctx.groupName, tag: ctx.groupTag, role: ctx.role },
      toolsUrl: config.toolsUrl,
      marketRate: latestMarketRate(db, ctx.groupId),
      members,
      me: ctx.user,
      player: playerId ? { id: playerId, points: latestScores(db, ctx.groupId, [playerId], [1]).get(playerId)?.[1]?.points ?? null } : null,
      own: rec
        ? {
            time: empire!.time,
            research: rec.research,
            planets: rec.planets.map((p) => ({ name: p.name, coords: p.coords, type: p.type, silo: p.values[44] ?? 0, ipm: p.values[503] ?? 0 })),
          }
        : null,
    };
  });

  /** What the member should paste next: own pages that are missing or old, the group's statistics and market rate. */
  app.get<{ Params: { uni: string } }>('/api/:uni/sync-hints', async (req) => {
    const ctx = ctxOf(req);
    return { hints: syncHints(db, ctx), times: ownSyncTimes(db, ctx), freshness: myFreshness(db, ctx), messagesDays: config.rawRetentionDays };
  });

  /** Who of the group synced the data of a page (farm finder, galaxy, statistics), see `contributors`. */
  app.get<{ Params: { uni: string }; Querystring: Q }>('/api/:uni/contributors', async (req) => {
    const ctx = ctxOf(req);
    const scope = req.query.scope as ContributorScope;
    if (!CONTRIBUTOR_SCOPES.includes(scope)) throw new HttpError(400, 'invalid_scope', 'Unknown scope');
    return contributors(db, ctx, scope, clampInt(req.query.days, 7, 1, 30));
  });

  /** Onboarding checklist of the viewer (first syncs, see `myOnboarding`). */
  app.get<{ Params: { uni: string } }>('/api/:uni/onboarding', async (req) => myOnboarding(db, ctxOf(req)));

  /** Farm finder: spied targets outside the own alliance with their expected resources now (see `farmTargets`). */
  app.get<{ Params: { uni: string }; Querystring: Q }>('/api/:uni/farm', async (req) => {
    const ctx = ctxOf(req);
    const days = clampInt(req.query.days, 7, 1, 30);
    return { ...farmTargets(db, ctx, days), days, now: ctx.now };
  });

  /** Farm finder: the own fleet of the newest empire page against the first targets of the list (see `farmSimulation`). */
  app.post<{ Params: { uni: string } }>('/api/:uni/farm/simulate', async (req) => {
    const ctx = ctxOf(req);
    return farmSimulation(db, ctx, parseFarmSim(req.body, ctx.universe.settings.positions));
  });

  app.get<{ Params: { uni: string } }>('/api/:uni/overview', async (req) => {
    const ctx = ctxOf(req);

    // the Δ columns come from the scores alone: worked out once per change of the group's statistics
    const { players, sections } = byScores(db, ctx.groupId, 'overview', () => overviewScores(db, ctx.groupId));

    const info = db
      .prepare(
        `SELECT p.id, p.ingame_id, p.name, p.status, p.note, p.last_seen, a.id AS ally_id, a.name AS ally_name, a.tag AS ally_tag,
           (SELECT json_group_array(name) FROM player_aliases x WHERE x.player_id = p.id) AS aliases,
           -- first inactive entry since the last active one
           (SELECT MIN(seen_at) FROM player_status_log l WHERE l.player_id = p.id AND l.status LIKE '%inactive%'
              AND l.seen_at >= COALESCE((SELECT MAX(seen_at) FROM player_status_log l2 WHERE l2.player_id = p.id AND l2.status NOT LIKE '%inactive%'), 0)
           ) AS inactive_since
         FROM players p LEFT JOIN alliances a ON a.id = p.alliance_id WHERE p.group_id = ?`,
      )
      .all(ctx.groupId) as any[];

    // every known player (also from galaxy views and spy reports), with the latest synced points they have, if any
    const newestTotal = db.prepare("SELECT MAX(stat_time) FROM stat_snapshots WHERE group_id = ? AND who = 'player' AND type = 1").pluck().get(ctx.groupId) as number | null;
    const stalls = newestTotal == null ? new Map() : pointsStallsCached(db, ctx.groupId, stallSince(ctx, newestTotal));
    const inactive = inactivities(db, ctx);
    const result = info.map((p) => {
      const inactivity = inactive.get(p.id) ?? null;
      return {
        ...p, status: JSON.parse(p.status), aliases: JSON.parse(p.aliases), scores: players.get(p.id)?.scores ?? {},
        points_stall: stallUnlessProven(stalls.get(p.id), inactivity?.lastActive), inactivity,
      };
    });

    return { players: result, planets: planetRows(db, ctx), coverage: coverage(db, ctx), slots: sections[1] };
  });
}

/** Score history of the overview per player and type (Δ columns) and the update slots per type; scores only. */
function overviewScores(db: DB, groupId: number) {
  const players = new Map<number, any>();
  /** Δ column sections per type (synced updates on the 6 h grid) */
  const sections: Record<number, ReturnType<typeof statSlots>> = {};
  for (const type of TYPES) {
    const newest = db
      .prepare("SELECT MAX(stat_time) FROM stat_snapshots WHERE group_id = ? AND who = 'player' AND type = ?")
      .pluck()
      .get(groupId, type) as number | null;
    if (newest == null) {
      sections[type] = statSlots([]);
      continue;
    }
    sections[type] = statSlots(
      db
        .prepare("SELECT stat_time FROM stat_snapshots WHERE group_id = ? AND who = 'player' AND type = ? AND stat_time >= ?")
        .pluck()
        .all(groupId, type, newest - ((SLOTS + 1) * SLOT - SLOT_TOLERANCE)) as number[],
    );
    // Only the history the widest Δ window needs, plus each player's newest score before it: that is the
    // reference when nothing newer is old enough, and the current score of players missing from recent updates.
    const since = newest - WINDOWS['7d'] - TOLERANCE;
    const rows = db
      .prepare(
        `SELECT ps.player_id, ps.points, ps.rank, ps.rank_change, s.stat_time
         FROM player_scores ps JOIN stat_snapshots s ON s.id = ps.snapshot_id
         WHERE s.group_id = ? AND s.who = 'player' AND s.type = ? AND s.stat_time >= ?
         UNION ALL
         -- one index lookup per player (see migration 055)
         SELECT ps.player_id, ps.points, ps.rank, ps.rank_change, ps.stat_time FROM players p
         JOIN player_scores ps ON ps.rowid = (
           SELECT rowid FROM player_scores WHERE player_id = p.id AND type = ? AND stat_time < ? ORDER BY stat_time DESC LIMIT 1)
         WHERE p.group_id = ?
         ORDER BY player_id, stat_time DESC`,
      )
      .all(groupId, type, since, type, since, groupId) as (ScoreRow & { player_id: number })[];
    for (const [playerId, history] of groupBy(rows, (r) => r.player_id)) {
      const entry = players.get(playerId) ?? { scores: {} };
      entry.scores[type] = scoreEntry(history, sections[type]);
      players.set(playerId, entry);
    }
  }
  return { players, sections };
}

/** Latest snapshots per type with covered rank range, so the UI can show which pages are missing. */
function coverage(db: DB, ctx: GroupContext) {
  return db
    .prepare(
      `SELECT s.type, s.stat_time, COUNT(ps.player_id) AS rows, MIN(ps.rank) AS min_rank, MAX(ps.rank) AS max_rank
       FROM stat_snapshots s JOIN player_scores ps ON ps.snapshot_id = s.id
       WHERE s.group_id = ? AND s.who = 'player' AND s.stat_time >= (SELECT MAX(stat_time) FROM stat_snapshots WHERE group_id = ?) - 86400 * 2
       GROUP BY s.id ORDER BY s.stat_time DESC, s.type`,
    )
    .all(ctx.groupId, ctx.groupId);
}

/** Missions shown as attack: attack, ACS attack, destroy (game mission ids). */
const ATTACK_MISSIONS = [1, 2, 9];
const SPY_MISSION = 6;

/**
 * One row per known planet/moon (galaxy view or spy report) with the latest spy values, and the members' attacks and
 * spying still flying to it. The rows without the flights are kept until their tables change (`planetBase`); the
 * flights depend on the viewer and the clock and are added to copies of the rows they touch.
 */
function planetRows(db: DB, ctx: GroupContext) {
  const universeKey = `${ctx.universe.settings.positions}:${JSON.stringify(ctx.universe.units)}`;
  const base = byVersion(db, 'planet_list_versions', ctx.groupId, universeKey, () => planetBase(db, ctx));
  const flights = planetFlights(db, ctx);
  if (!flights.size) return base;
  return base.map((r) => {
    const f = flights.get(`${r.g}:${r.s}:${r.p}:${r.type}`);
    return f ? { ...r, ...f } : r;
  });
}

/**
 * The planet list without flights (shared by the requests of the group, never changed after).
 * Each section comes from the newest report that contains it, as low-level reports only show resources.
 */
function planetBase(db: DB, ctx: GroupContext) {
  const rows = new Map<string, any>();
  const key = (g: number, s: number, p: number, type: string) => `${g}:${s}:${p}:${type}`;
  const add = (g: number, s: number, p: number, type: string, name: string | null, playerId: number | null) => {
    const k = key(g, s, p, type);
    if (!rows.has(k)) rows.set(k, { g, s, p, type, name, player_id: playerId, spy: null, own: null, last_battle: null, next_attack: null, next_spy: null });
    return rows.get(k);
  };

  const planets = db
    .prepare('SELECT g, s, p, name, player_id, has_moon, moon_name FROM planets WHERE group_id = ? AND destroyed = 0 AND player_id IS NOT NULL')
    .all(ctx.groupId) as any[];
  for (const pl of planets) {
    add(pl.g, pl.s, pl.p, 'planet', pl.name, pl.player_id);
    if (pl.has_moon) add(pl.g, pl.s, pl.p, 'moon', pl.moon_name, pl.player_id);
  }

  // Newest spy report per position, and per section the newest report that has it (SQLite takes the bare
  // columns from the row with the MAX()).
  const latest = db
    .prepare(
      `SELECT g, s, p, planet_type, planet_name, player_id, MAX(report_time) AS report_time, COUNT(*) AS count FROM spy_reports
       WHERE group_id = ? AND p <= ? GROUP BY g, s, p, planet_type`,
    )
    .all(ctx.groupId, ctx.universe.settings.positions) as any[];
  for (const r of latest) {
    const row = add(r.g, r.s, r.p, r.planet_type, r.planet_name, r.player_id);
    if (!row.player_id) row.player_id = r.player_id;
    if (r.planet_type === 'moon' && r.planet_name) row.name = r.planet_name;
    row.spy = { time: r.report_time, count: r.count };
  }
  for (const [cls, field] of [[CLASS_RESOURCES, 'res'], [CLASS_BUILDINGS, 'building'], [CLASS_FLEET, 'fleet'], [CLASS_DEFENSE, 'defense']] as const) {
    const path = `$."${cls}"`;
    const sections = db
      .prepare(
        `SELECT g, s, p, planet_type, json_extract(sections, ?) AS v, MAX(report_time) AS report_time FROM spy_reports
         WHERE group_id = ? AND p <= ? AND json_extract(sections, ?) IS NOT NULL GROUP BY g, s, p, planet_type`,
      )
      .all(path, ctx.groupId, ctx.universe.settings.positions, path) as any[];
    for (const r of sections) {
      const spy = rows.get(key(r.g, r.s, r.p, r.planet_type)).spy;
      const values = JSON.parse(r.v);
      spy[field] = cls === CLASS_RESOURCES ? values : withUnits(catalogOf(ctx.universe), () => sectionPoints(values));
      spy[field + 'Time'] = r.report_time;
    }
  }

  // Own alliance: points per planet from the members' latest empire pages (like FF-Hub).
  const members = memberPlayers(db, ctx);
  for (const { userId, time, rec } of latestEmpires(db, ctx)) {
    // former members' pages stay, but they're no longer the own alliance
    if (!members.has(userId)) continue;
    const playerId = members.get(userId) ?? null;
    for (const pl of rec.planets) {
      const row = add(pl.coords.g, pl.coords.s, pl.coords.p, pl.type, pl.name, playerId);
      row.player_id ??= playerId;
      if (!row.name) row.name = pl.name;
      const part = (cls: number) => Object.fromEntries(Object.entries(pl.values).filter(([id]) => classOf(Number(id)) === cls));
      row.own = withUnits(catalogOf(ctx.universe), () => ({ time, building: sectionPoints(part(0)), fleet: sectionPoints(part(200)), defense: sectionPoints(part(400)) }));
    }
  }

  const battles = db
    .prepare(
      `SELECT g, s, p, planet_type, MAX(COALESCE(time, created_at)) AS last FROM battle_reports WHERE group_id = ? GROUP BY g, s, p, planet_type`,
    )
    .all(ctx.groupId) as any[];
  for (const b of battles) {
    const row = rows.get(key(b.g, b.s, b.p, b.planet_type));
    if (row) row.last_battle = b.last;
  }

  return [...rows.values()].filter((r) => r.player_id != null);
}

type NextFlight = { arrival: number; members: string[] };

/**
 * Attacks and spying of the members still flying to a planet (as far as they share them with the viewer, like
 * FF-Hub): per planet key the next arrival and who flies. Without a report afterwards the flight counts as recalled,
 * so arrived flights are left out.
 */
function planetFlights(db: DB, ctx: GroupContext) {
  const out = new Map<string, { next_attack?: NextFlight; next_spy?: NextFlight }>();
  const t = ctx.now;
  const names = db
    .prepare(`SELECT m.user_id, ${DISPLAY} AS name FROM group_members m JOIN users u ON u.id = m.user_id WHERE m.group_id = ?`)
    .all(ctx.groupId) as { user_id: number; name: string }[];
  for (const m of names) {
    for (const f of sharedFleets(db, ctx.groupId, m.user_id, ctx.user.id)?.data ?? []) {
      const field = f.mission != null && ATTACK_MISSIONS.includes(f.mission) ? 'next_attack' : f.mission === SPY_MISSION ? 'next_spy' : null;
      if (!field || f.owner !== 'own' || f.phase !== 'out' || !f.to || f.arrival <= t) continue;
      const k = `${f.to.coords.g}:${f.to.coords.s}:${f.to.coords.p}:${f.to.type === 'moon' ? 'moon' : 'planet'}`;
      let row = out.get(k);
      if (!row) out.set(k, (row = {}));
      const next = (row[field] ??= { arrival: f.arrival, members: [] });
      next.arrival = Math.min(next.arrival, f.arrival);
      if (!next.members.includes(m.name)) next.members.push(m.name);
    }
  }
  return out;
}
