import { unitCost } from '@pr0hub/core/units';
import { pirateBasePosition } from '@pr0hub/core/universe';
import type { FastifyInstance } from 'fastify';
import { HttpError } from '../auth.js';
import type { DB } from '../db.js';
import { ownCoords } from '../repo/empire.js';
import { fleetSavesBetween } from '../repo/fleetSave.js';
import { memberPlayers } from '../repo/members.js';
import { defended, memberNames } from '../repo/rank.js';
import { battleHallParticipantFilter, Players } from '../repo/players.js';
import { latestScores } from '../repo/stats.js';
import { clampInt, contextOf, DISPLAY, range, type Q } from './util.js';
import { moonChances } from '../repo/moons.js';
import { catalogOfGroup } from '../context.js';
import { events } from '../events.js';
import { blackHoleLosses, cleanShips } from '../repo/expeditionLosses.js';
import { hubActivity } from '../repo/hubActivity.js';

export function reportsRoutes(app: FastifyInstance, db: DB) {
  const ctxOf = contextOf(db);

  /** Recycling reports of the members in a time range at the positions `where` selects, and their sums per member. */
  const recyclingIn = (groupId: number, from: number, to: number, where: string, ...args: unknown[]) => {
    const recycling = db
      .prepare(
        `SELECT r.*, ${DISPLAY} AS username FROM recycle_reports r LEFT JOIN users u ON u.id = r.user_id
         WHERE r.group_id = ? AND COALESCE(r.time, r.created_at) BETWEEN ? AND ? AND ${where} ORDER BY COALESCE(r.time, r.created_at) DESC`,
      )
      .all(groupId, from, to, ...args) as any[];
    const perUser = new Map<number | null, any>();
    for (const r of recycling) {
      const e = perUser.get(r.user_id) ?? { userId: r.user_id, username: r.username, runs: 0, metal: 0, crystal: 0, left: 0 };
      e.runs++;
      e.metal += r.metal;
      e.crystal += r.crystal;
      e.left += Math.max(0, r.total_metal - r.metal) + Math.max(0, r.total_crystal - r.crystal);
      perUser.set(r.user_id, e);
    }
    return { recycling, recyclePerUser: perUser };
  };

  /**
   * Archived battle hall reports, 100 per page; sort by units or date, filter by participant. Farewell battles
   * (`memorial` 1) are left out unless `memorial=all` (all entries) or `memorial=only` (farewells only).
   */
  app.get<{ Params: { uni: string }; Querystring: Q }>('/api/:uni/battle-hall', async (req) => {
    const ctx = ctxOf(req);
    const page = clampInt(req.query.page, 1, 1, 1_000_000);
    const order = req.query.sort === 'time' ? 'time DESC' : 'units DESC';
    const q = (req.query.q ?? '').trim();
    const participant = q ? battleHallParticipantFilter(db, ctx.groupId, q) : null;
    const memorial =
      req.query.memorial === 'all' ? '' : req.query.memorial === 'only' ? ' AND h.memorial = 1' : ' AND h.memorial IS NOT 1';
    const where = `h.group_id = ?${memorial}${participant ? ` AND ${participant.clause}` : ''}`;
    const args: unknown[] = [ctx.groupId, ...(participant?.args ?? [])];
    const total = db.prepare(`SELECT COUNT(*) FROM battle_hall h WHERE ${where}`).pluck().get(...args) as number;
    const rows = db
      .prepare(
        `SELECT h.*, EXISTS (SELECT 1 FROM combat_reports c WHERE c.group_id = h.group_id AND c.report_id = h.report_id) AS archived,
           COALESCE((SELECT c.moon_destruction FROM combat_reports c WHERE c.group_id = h.group_id AND c.report_id = h.report_id), 0) AS moon_destruction
         FROM battle_hall h WHERE ${where} ORDER BY h.${order}, h.id LIMIT 100 OFFSET ?`,
      )
      .all(...args, (page - 1) * 100) as any[];
    const memorials = db.prepare('SELECT COUNT(*) FROM battle_hall WHERE group_id = ? AND memorial = 1').pluck().get(ctx.groupId) as number;
    return {
      total, page, pages: Math.max(1, Math.ceil(total / 100)), memorials,
      entries: rows.map((r) => ({ ...r, attackers: JSON.parse(r.attackers), defenders: JSON.parse(r.defenders) })),
    };
  });

  /** One archived battle report, fleets expanded to element id -> amount before/after. */
  app.get<{ Params: { uni: string; id: string } }>('/api/:uni/combat-reports/:id', async (req) => {
    const ctx = ctxOf(req);
    const r = db.prepare('SELECT * FROM combat_reports WHERE group_id = ? AND report_id = ?').get(ctx.groupId, req.params.id) as any;
    if (!r) throw new HttpError(404, 'report_not_archived', 'Report not archived');
    const hall = db.prepare('SELECT units, attackers, defenders FROM battle_hall WHERE group_id = ? AND report_id = ?').get(ctx.groupId, req.params.id) as any;
    return {
      ...r,
      units: hall?.units ?? null,
      fleets: (JSON.parse(r.fleets) as [number, string, [number, number, number][]][]).map(([side, name, ships]) => ({
        side: side === 0 ? 'attacker' : 'defender',
        name,
        ships: ships.map(([id, before, after]) => ({ id, before, after })),
      })),
    };
  });

  /** Activity log, newest first; `kinds` filters (comma separated). */
  /** Moon chances of the group's battles and moons created at members' planets (see `moonChances`). */
  app.get<{ Params: { uni: string }; Querystring: Q }>('/api/:uni/moon-chances', async (req) => {
    const ctx = ctxOf(req);
    const days = clampInt(req.query.days, 30, 1, 365);
    return { ...moonChances(db, ctx, days), days };
  });

  app.get<{ Params: { uni: string }; Querystring: Q }>('/api/:uni/activity', async (req) => {
    const ctx = ctxOf(req);
    const { from, to } = range(req.query);
    const kinds = (req.query.kinds ?? '').split(',').filter(Boolean);
    const rows = db
      .prepare(
        `SELECT l.id, l.time, l.kind, l.g, l.s, l.p, l.planet_type, l.data, p.id AS player_id, p.name AS player_name, p.status,
           a.tag AS ally_tag, a.name AS ally_name
         FROM activity_log l LEFT JOIN players p ON p.id = l.player_id LEFT JOIN alliances a ON a.id = p.alliance_id
         WHERE l.group_id = ? AND l.time BETWEEN ? AND ? ${kinds.length ? `AND l.kind IN (${kinds.map(() => '?').join(',')})` : ''}
         ORDER BY l.time DESC, l.id DESC LIMIT 1000`,
      )
      .all(ctx.groupId, from, to, ...kinds) as any[];
    const counts = db
      .prepare('SELECT kind, COUNT(*) AS n FROM activity_log WHERE group_id = ? AND time BETWEEN ? AND ? GROUP BY kind')
      .all(ctx.groupId, from, to) as { kind: string; n: number }[];
    // fleet saves worked back from the spy reports of the period, worked out when served (not stored in the log)
    const saves = fleetSavesBetween(db, ctx, from, to);
    if (saves.length) counts.push({ kind: 'fleet_save', n: saves.length });
    if (!kinds.length || kinds.includes('fleet_save')) {
      const player = db.prepare(
        `SELECT p.name AS player_name, p.status, a.tag AS ally_tag, a.name AS ally_name FROM players p
         LEFT JOIN alliances a ON a.id = p.alliance_id WHERE p.id = ? AND p.group_id = ?`,
      );
      for (const f of saves) {
        const pl = f.playerId != null ? (player.get(f.playerId, ctx.groupId) as Record<string, unknown> | undefined) : undefined;
        const last = f.reports[f.reports.length - 1];
        rows.push({
          // not a log row: negative id of the newest report behind it
          id: -last.id, time: f.from, kind: 'fleet_save', g: f.g, s: f.s, p: f.p, planet_type: 'planet',
          data: JSON.stringify({ from: f.from, to: f.to, deuterium: f.deuterium, reports: f.reports.length, lastReport: last.time }),
          player_id: pl ? f.playerId : null, player_name: pl?.player_name ?? null, status: pl?.status ?? null,
          ally_tag: pl?.ally_tag ?? null, ally_name: pl?.ally_name ?? null,
        });
      }
      rows.sort((a, b) => b.time - a.time || b.id - a.id);
      rows.splice(1000);
    }
    // newest total points of the players: weak/strong (noob protection) are derived from them
    const scores = latestScores(db, ctx.groupId, [...new Set(rows.map((r) => r.player_id).filter((id) => id != null))], [1]);
    return {
      counts: Object.fromEntries(counts.map((c) => [c.kind, c.n])),
      entries: rows.map((r) => ({ ...r, data: JSON.parse(r.data), status: r.status ? JSON.parse(r.status) : [], points: scores.get(r.player_id)?.[1]?.points ?? null })),
    };
  });

  /** What members did in the hub: syncs that brought something new, comments, raid plans, target claims. */
  app.get<{ Params: { uni: string }; Querystring: Q }>('/api/:uni/hub-activity', async (req) => {
    const ctx = ctxOf(req);
    const { from, to } = range(req.query);
    return hubActivity(db, ctx, from, to);
  });

  app.get<{ Params: { uni: string }; Querystring: Q }>('/api/:uni/raids', async (req) => {
    const ctx = ctxOf(req);
    const { from, to } = range(req.query);
    const own = ownCoords(db, ctx);
    const rows = db
      .prepare(
        `SELECT b.*, ${DISPLAY} AS username,
           EXISTS (SELECT 1 FROM combat_reports c WHERE c.group_id = b.group_id AND c.report_id = b.report_id) AS archived,
           tpl.name AS target_player_name
         FROM battle_reports b LEFT JOIN users u ON u.id = b.user_id
         LEFT JOIN planets tp ON tp.group_id = b.group_id AND tp.g = b.g AND tp.s = b.s AND tp.p = b.p
         LEFT JOIN players tpl ON tpl.id = tp.player_id
         WHERE b.group_id = ? AND COALESCE(b.time, b.created_at) BETWEEN ? AND ? AND b.p <= ?
         ORDER BY COALESCE(b.time, b.created_at) DESC`,
      )
      .all(ctx.groupId, from, to, ctx.universe.settings.positions) as any[];
    // a fleet holding at someone else's planet defends it: the member's side in the stored combat report decides
    const names = memberNames(db, ctx);
    const fleetsOf = db.prepare('SELECT fleets FROM combat_reports WHERE group_id = ? AND report_id = ?').pluck();
    const battles = rows.map((r) => {
      const json = r.report_id && r.user_id != null ? (fleetsOf.get(ctx.groupId, r.report_id) as string | undefined) : undefined;
      const atOwn = own.get(r.user_id)?.has(`${r.g}:${r.s}:${r.p}`) ?? false;
      return { ...r, defense: defended(json ? JSON.parse(json) : null, names.get(r.user_id) ?? new Set(), atOwn) };
    });

    // an attack with a single espionage probe only leaves a debris field, so recyclers can start before the real
    // attack hits: no raid, neither listed nor counted
    const probeCost = (unitCost(210, catalogOfGroup(db, ctx.groupId)) ?? []).reduce((a, b) => a + b, 0);
    const debrisProbe = (r: any) =>
      !r.defense && r.outcome === 'lose' && probeCost > 0 && r.lost_attacker === probeCost && r.lost_defender === 0;
    const raids = battles.filter((r) => !debrisProbe(r));

    const perUser = new Map<number | null, any>();
    for (const r of raids.filter((x) => !x.defense)) {
      const e = perUser.get(r.user_id) ?? { userId: r.user_id, username: r.username, raids: 0, metal: 0, crystal: 0, deuterium: 0, lost: 0, debris: 0 };
      e.raids++;
      e.metal += r.loot_metal;
      e.crystal += r.loot_crystal;
      e.deuterium += r.loot_deuterium;
      e.lost += r.lost_attacker;
      e.debris += r.debris_metal + r.debris_crystal;
      perUser.set(r.user_id, e);
    }
    const { recycling, recyclePerUser } = recyclingIn(ctx.groupId, from, to, 'r.p <= ?', ctx.universe.settings.positions);
    // interplanetary missile impacts: the member fired them (their planet the start) or was hit (their planet the
    // target); without a known planet the member's copy counts as their attack
    const players = memberPlayers(db, ctx);
    const missileRows = db
      .prepare(
        `SELECT m.id, m.user_id, m.time, m.created_at, m.count, m.from_g, m.from_s, m.from_p, m.g, m.s, m.p, m.result, m.intercepted, m.losses,
           ${DISPLAY} AS username, fp.player_id AS from_player_id, tp.player_id AS target_player_id, tpl.name AS target_player_name
         FROM missile_impacts m LEFT JOIN users u ON u.id = m.user_id
         LEFT JOIN planets fp ON fp.group_id = m.group_id AND fp.g = m.from_g AND fp.s = m.from_s AND fp.p = m.from_p
         LEFT JOIN planets tp ON tp.group_id = m.group_id AND tp.g = m.g AND tp.s = m.s AND tp.p = m.p
         LEFT JOIN players tpl ON tpl.id = tp.player_id
         WHERE m.group_id = ? AND COALESCE(m.time, m.created_at) BETWEEN ? AND ? ORDER BY COALESCE(m.time, m.created_at) DESC`,
      )
      .all(ctx.groupId, from, to) as any[];
    const missiles = missileRows.map(({ from_player_id, target_player_id, ...r }) => {
      const mine = own.get(r.user_id);
      const player = players.get(r.user_id) ?? null;
      const fired = mine?.has(`${r.from_g}:${r.from_s}:${r.from_p}`) || (player != null && from_player_id === player);
      const hit = mine?.has(`${r.g}:${r.s}:${r.p}`) || (player != null && target_player_id === player);
      return { ...r, losses: r.losses ? JSON.parse(r.losses) : null, defense: !fired && !!hit };
    });
    const missilePerUser = new Map<number | null, any>();
    for (const r of missiles.filter((x) => !x.defense)) {
      const e = missilePerUser.get(r.user_id) ?? {
        userId: r.user_id, username: r.username, attacks: 0, fired: 0, intercepted: 0, known: 0, losses: {} as Record<string, number>,
      };
      e.attacks++;
      e.fired += r.count;
      // attacks with a known result: the share of intercepted missiles is taken from these
      if (r.result) {
        e.known += r.count;
        e.intercepted += r.intercepted ?? 0;
      }
      for (const [id, n] of Object.entries((r.losses ?? {}) as Record<string, number>)) e.losses[id] = (e.losses[id] ?? 0) + n;
      missilePerUser.set(r.user_id, e);
    }
    return {
      from, to, perUser: [...perUser.values()], reports: raids.slice(0, 500),
      recyclePerUser: [...recyclePerUser.values()], recycling: recycling.slice(0, 500),
      missilePerUser: [...missilePerUser.values()], missiles: missiles.slice(0, 500),
    };
  });

  /**
   * Pirate base raids of the members (PvE, kept out of the raid statistics): the fights at the pirate base position
   * with loot, losses and destroyed defense per member, and the recycling of its debris.
   */
  app.get<{ Params: { uni: string }; Querystring: Q }>('/api/:uni/pirate-raids', async (req) => {
    const ctx = ctxOf(req);
    const { from, to } = range(req.query);
    const position = pirateBasePosition(ctx.universe.settings);
    const reports = (
      db
        .prepare(
          `SELECT b.*, ${DISPLAY} AS username,
             EXISTS (SELECT 1 FROM combat_reports c WHERE c.group_id = b.group_id AND c.report_id = b.report_id) AS archived
           FROM battle_reports b LEFT JOIN users u ON u.id = b.user_id
           WHERE b.group_id = ? AND COALESCE(b.time, b.created_at) BETWEEN ? AND ? AND b.p = ?
           ORDER BY COALESCE(b.time, b.created_at) DESC`,
        )
        .all(ctx.groupId, from, to, position) as any[]
    ).map((r) => ({ ...r, defense: false }));
    const perUser = new Map<number | null, any>();
    for (const r of reports) {
      const e = perUser.get(r.user_id) ?? {
        userId: r.user_id, username: r.username, raids: 0, wins: 0, metal: 0, crystal: 0, deuterium: 0, lost: 0, destroyed: 0, debris: 0,
      };
      e.raids++;
      if (r.outcome === 'win') e.wins++;
      e.metal += r.loot_metal;
      e.crystal += r.loot_crystal;
      e.deuterium += r.loot_deuterium;
      e.lost += r.lost_attacker;
      e.destroyed += r.lost_defender;
      e.debris += r.debris_metal + r.debris_crystal;
      perUser.set(r.user_id, e);
    }
    const { recycling, recyclePerUser } = recyclingIn(ctx.groupId, from, to, 'r.p = ?', position);
    return {
      from, to, position, perUser: [...perUser.values()], reports: reports.slice(0, 500),
      recyclePerUser: [...recyclePerUser.values()], recycling: recycling.slice(0, 500),
    };
  });

  app.get<{ Params: { uni: string }; Querystring: Q }>('/api/:uni/expeditions', async (req) => {
    const ctx = ctxOf(req);
    const { from, to } = range(req.query);
    const rows = db
      .prepare(
        `SELECT e.*, ${DISPLAY} AS username FROM expeditions e JOIN users u ON u.id = e.user_id
         WHERE e.group_id = ? AND COALESCE(e.time, e.created_at) BETWEEN ? AND ? ORDER BY COALESCE(e.time, e.created_at) DESC`,
      )
      .all(ctx.groupId, from, to) as any[];

    const perUser = new Map<number | null, any>();
    for (const r of rows) {
      const e = perUser.get(r.user_id) ?? {
        userId: r.user_id, username: r.username, total: 0, events: {}, resources: {}, ships: {}, losses: 0, lostUnits: 0, lostShips: {}, unknownLosses: 0,
      };
      e.total++;
      const key = r.size === 'None' ? r.event : `${r.event}:${r.size}`;
      e.events[key] = (e.events[key] ?? 0) + 1;
      for (const [id, n] of Object.entries(JSON.parse(r.found_resources) as Record<string, number>)) e.resources[id] = (e.resources[id] ?? 0) + n;
      for (const [id, n] of Object.entries(JSON.parse(r.found_ships) as Record<string, number>)) e.ships[id] = (e.ships[id] ?? 0) + n;
      const lostShips = r.lost_ships ? (JSON.parse(r.lost_ships) as Record<string, number>) : {};
      if (r.lost_units || Object.keys(lostShips).length) e.losses++;
      else if (r.event === 'BlackHole') e.unknownLosses++;
      e.lostUnits += r.lost_units ?? 0;
      for (const [id, n] of Object.entries(lostShips)) e.lostShips[id] = (e.lostShips[id] ?? 0) + n;
      perUser.set(r.user_id, e);
    }
    const expected = Object.fromEntries(
      ctx.universe.deck.map((c) => [c.size === 'None' ? c.type : `${c.type}:${c.size}`, c.count]),
    );
    return {
      from,
      to,
      perUser: [...perUser.values()],
      deckSize: ctx.universe.deck.reduce((s, c) => s + c.count, 0),
      expected,
      list: rows.slice(0, 300).map((r) => ({
        ...r, found_resources: JSON.parse(r.found_resources), found_ships: JSON.parse(r.found_ships), lost_ships: r.lost_ships ? JSON.parse(r.lost_ships) : null,
      })),
    };
  });

  /**
   * Ships the caller lost on one of their expeditions to a black hole, entered by hand (the fleet was not synced, or the
   * synced one is wrong); empty ships clear the entry, a synced fleet list then fills it again when it knows the fleet.
   */
  app.put<{ Params: { uni: string; id: string }; Body: { ships?: unknown } }>('/api/:uni/expeditions/:id/loss', async (req) => {
    const ctx = ctxOf(req);
    const row = db
      .prepare('SELECT event FROM expeditions WHERE id = ? AND group_id = ? AND user_id = ?')
      .get(Number(req.params.id), ctx.groupId, ctx.user.id) as { event: string } | undefined;
    if (!row) throw new HttpError(404, 'expedition_not_found', 'Expedition not found');
    if (row.event !== 'BlackHole') throw new HttpError(400, 'loss_not_black_hole', 'Only black holes take a manual loss');
    const catalog = catalogOfGroup(db, ctx.groupId);
    const ships = cleanShips(req.body?.ships ?? {}, (id) => catalog.ships.includes(id));
    if (!ships) throw new HttpError(400, 'loss_invalid', 'Invalid ships');
    const empty = !Object.keys(ships).length;
    db.prepare('UPDATE expeditions SET lost_ships = ?, lost_source = ? WHERE id = ? AND group_id = ?').run(
      empty ? null : JSON.stringify(ships), empty ? null : 'manual', Number(req.params.id), ctx.groupId,
    );
    if (empty) blackHoleLosses(db, ctx.groupId, ctx.user.id);
    events.publish(ctx.groupId, { type: 'data', tables: ['expeditions'], userId: ctx.user.id });
    return { ok: true };
  });

  app.get<{ Params: { uni: string }; Querystring: Q }>('/api/:uni/hostile', async (req) => {
    const ctx = ctxOf(req);
    const { from, to } = range(req.query);
    const players = new Players(db, ctx.groupId);
    const byName = new Map<string, number | null>();
    const playerId = (name: string) => {
      if (!byName.has(name)) byName.set(name, players.byName(name));
      return byName.get(name)!;
    };
    // the owner of the start planet only when the name (current or former) still fits: it may have changed hands since
    const listRows = db
      .prepare(
        `SELECT h.*, ${DISPLAY} AS username,
           (SELECT o.id FROM planets pl JOIN players o ON o.id = pl.player_id
            WHERE pl.group_id = h.group_id AND pl.g = h.from_g AND pl.s = h.from_s AND pl.p = h.from_p
              AND (o.name = h.from_player COLLATE NOCASE
                OR EXISTS (SELECT 1 FROM player_aliases a WHERE a.player_id = o.id AND a.name = h.from_player COLLATE NOCASE))) AS owner_id
         FROM hostile_spying h LEFT JOIN users u ON u.id = h.user_id
         WHERE h.group_id = ? AND (h.time IS NULL OR h.time BETWEEN ? AND ?) ORDER BY h.time DESC LIMIT 1000`,
      )
      .all(ctx.groupId, from, to) as { from_player: string; owner_id: number | null }[];
    const list = listRows.map(({ owner_id, ...h }) => ({ ...h, from_player_id: owner_id ?? playerId(h.from_player) }));
    const bySpyRows = db
      .prepare(
        `SELECT from_player, COUNT(*) AS count, MAX(time) AS last, COUNT(DISTINCT user_id) AS victims
         FROM hostile_spying WHERE group_id = ? AND (time IS NULL OR time BETWEEN ? AND ?) GROUP BY from_player ORDER BY count DESC`,
      )
      .all(ctx.groupId, from, to) as { from_player: string }[];
    const bySpy = bySpyRows.map((s) => ({ ...s, from_player_id: playerId(s.from_player) }));
    return { from, to, list, bySpy };
  });
}
