import {
  debrisAmount,
  fnv1a,
  localToEpoch,
  nearestClock,
  type BattleHallRecord,
  type BattleRecord,
  type BuildingsRecord,
  type ResearchRecord,
  type ShipyardRecord,
  type CombatReportRecord,
  type EmpireRecord,
  type ExpeditionRecord,
  type FleetReturnRecord,
  type FleetsRecord,
  type GalaxyRecord,
  type HostileSpyRecord,
  type HubRecord,
  type MarketplaceRecord,
  type MissileImpactRecord,
  type PlayerCardRecord,
  type RecordsRecord,
  type OverviewRecord,
  type PlayerMessageRecord,
  type RecycleRecord,
  type RecycleReturnRecord,
  type SpyReportRecord,
  type StatsRecord,
  type TransportRecord,
} from '@pr0hub/core';
import { catchUpFromCosts, recordHints, type CostPage } from '@pr0hub/core/buildings';
import { CLASS_BUILDINGS, PHALANX } from '@pr0hub/core/tech';
import { keepOriginalNames, mergeCombatFleets, type CombatFrom } from './battleParticipants.js';
import { now, type DB } from './db.js';
import { catalogOfGroup, positionsOfGroup } from './context.js';
import { RECYCLER } from './repo/debris.js';
import { DISPLAY } from './repo/sql.js';
import type { IngestLog, IngestSummary, IngestTarget } from './ingest.js';
import { fleetActivity, galaxyMark } from './repo/activity.js';
import { blackHoleLosses } from './repo/expeditionLosses.js';
import { noteRecordHints } from './repo/catchUpRecords.js';
import { FLEET_HISTORY, TOLERANCE } from './repo/fleets.js';

/** game mission id of recycling */
const RECYCLE = 8;
import { Players, scoreKey } from './repo/players.js';
import { galaxyFingerprint } from './repo/syncCount.js';

/**
 * A recycling report with the field's totals: a report without them (game versions since September 2026) tells the
 * recyclers still needed for the rest, so the rest is taken as that many full recyclers (`capacity()` each, at most
 * one recycler too much), split like the collected debris (the game collects both by the same share). Enough for the
 * debris finder, which needs the recyclers to send.
 */
export function withRecycleTotals(r: RecycleRecord, capacity: () => number): RecycleRecord & { totalMetal: number; totalCrystal: number } {
  if (r.totalMetal != null && r.totalCrystal != null) return { ...r, totalMetal: r.totalMetal, totalCrystal: r.totalCrystal };
  const rest = (r.recyclersNeeded ?? 0) * capacity();
  const collected = r.metal + r.crystal;
  const restMetal = collected > 0 ? Math.round((rest * r.metal) / collected) : rest;
  return { ...r, totalMetal: r.metal + restMetal, totalCrystal: r.crystal + rest - restMetal };
}

/** Empire pages are kept a week (besides the newest), see `empire()`. */
const EMPIRE_KEEP = 7 * 86400;

/** labels kept per kind of news of one sync (Store.news) */
const NEWS_SAMPLE = 100;

/** Writes parsed records of one sync into the group's tables (and the activity log). */
export class Store {
  private players: Players;
  /** a galaxy system of this sync was new or changed for the group (its fingerprint), see repo/syncCount.ts */
  galaxyNews = false;
  /**
   * What this sync brought that the group did not have, per count key (a galaxy system only when new or changed, not
   * when it looks as before), with labels of the first few (systems, spied planets, players): kept in the raw sync's
   * summary for the hub's activity (repo/hubActivity.ts).
   */
  news: Record<string, { n: number; items: string[] }> = {};

  constructor(
    private db: DB,
    private t: IngestTarget,
    private summary: IngestSummary,
    private ingestLog?: IngestLog,
  ) {
    this.players = new Players(db, t.groupId);
  }

  private positionCount?: number;
  /** planet positions per system of the group's universe (behind them: expeditions, trade zone, pirate bases) */
  private get positions(): number {
    return (this.positionCount ??= positionsOfGroup(this.db, this.t.groupId));
  }

  private parseJson<T>(raw: string, what: string): T {
    try {
      return JSON.parse(raw) as T;
    } catch (err) {
      this.ingestLog?.warn({ err, what, groupId: this.t.groupId, userId: this.t.userId }, 'store_json');
      throw err;
    }
  }

  private count(kind: string, isNew: boolean, label?: string) {
    const c = (this.summary.counts[kind] ??= { new: 0, duplicate: 0 });
    if (isNew) c.new++;
    else c.duplicate++;
    // a galaxy system counts as news only when it changed (see galaxy)
    if (isNew && kind !== 'galaxy_systems') this.noteNews(kind, label);
  }

  private noteNews(kind: string, label?: string) {
    const n = (this.news[kind] ??= { n: 0, items: [] });
    n.n++;
    if (label && n.items.length < NEWS_SAMPLE && !n.items.includes(label)) n.items.push(label);
  }

  private epoch(local: string | null): number | null {
    // a time of the hour repeated in autumn: the one of its two instants that is already past
    return local ? localToEpoch(local, this.t.timezone, now()) : null;
  }

  record(r: HubRecord) {
    // a paste for another member never replaces their empire, overview, fleets or build pages
    if (this.t.syncedBy != null && (r.kind === 'empire' || r.kind === 'overview' || r.kind === 'fleets' || r.kind === 'buildings' || r.kind === 'research' || r.kind === 'shipyard')) {
      return;
    }
    switch (r.kind) {
      case 'stats':
        return this.stats(r);
      case 'spy':
        return this.spy(r);
      case 'battle':
        return this.battle(r);
      case 'expedition':
        return this.expedition(r);
      case 'hostileSpy':
        return this.hostile(r);
      case 'galaxy':
        return this.galaxy(r);
      case 'empire':
        return this.empire(r);
      case 'overview':
        return this.overview(r);
      case 'buildings':
        return this.buildings(r);
      case 'research':
        return this.research(r);
      case 'shipyard':
        return this.shipyard(r);
      case 'fleets':
        return this.fleets(r);
      case 'recycle':
        return this.recycle(r);
      case 'fleetReturn':
        return this.fleetReturn(r);
      case 'transport':
        return this.transport(r);
      case 'missileImpact':
        return this.missileImpact(r);
      case 'recycleReturn':
        return this.recycleReturn(r);
      case 'playerMessage':
        return this.playerMessage(r);
      case 'battleHall':
        return this.battleHall(r);
      case 'combatReport':
        return this.combatReport(r);
      case 'marketplace':
        return this.marketplace(r);
      case 'playerCard':
        return this.playerCard(r);
      case 'records':
        return this.records(r);
    }
  }

  // ---------------------------------------------------------------- records

  private stats(r: StatsRecord) {
    if (!r.type || !r.statTime) {
      this.summary.warnings.push('stats_not_saved');
      this.ingestLog?.warn({ groupId: this.t.groupId, userId: this.t.userId }, 'stats_not_saved');
      return;
    }
    const db = this.db;
    const statTime = this.epoch(r.statTime)!;
    db.prepare('INSERT OR IGNORE INTO stat_snapshots (group_id, who, type, stat_time) VALUES (?, ?, ?, ?)').run(this.t.groupId, r.who, r.type, statTime);
    const snapshotId = db
      .prepare('SELECT id FROM stat_snapshots WHERE group_id = ? AND who = ? AND type = ? AND stat_time = ?')
      .pluck()
      .get(this.t.groupId, r.who, r.type, statTime) as number;

    let inSnapshot: Map<string, number | null> | undefined;
    let identified = false;
    for (const row of r.rows) {
      if (r.who === 'alliance') {
        const allyId = this.players.alliance(row.ingameId, row.name);
        const res = db
          .prepare('INSERT OR IGNORE INTO alliance_scores (snapshot_id, alliance_id, rank, rank_change, points, members) VALUES (?, ?, ?, ?, ?, ?)')
          .run(snapshotId, allyId, row.rank, row.rankChange, row.points, row.members ?? null);
        this.count('alliance_scores', res.changes > 0);
        continue;
      }
      // a line without an id (plain text): the player known by id who already has this rank and points in the snapshot
      const known = row.ingameId == null ? (inSnapshot ??= this.players.snapshotPlayers(snapshotId)).get(scoreKey(row.rank, row.points)) : null;
      // … and a name the hub does not know them by is their new one
      if (known != null) this.players.seenAs(known, row.name, statTime);
      identified ||= known != null || row.ingameId != null;
      const playerId = known ?? this.players.player(row.ingameId, row.name, statTime);
      const allyId = this.players.alliance(row.allyId, row.allyName);
      db.prepare('UPDATE players SET alliance_id = ? WHERE id = ? AND last_seen <= ?').run(allyId, playerId, statTime);
      this.players.playerStatus(playerId, row.status, statTime);
      const exists = db.prepare('SELECT 1 FROM player_scores WHERE snapshot_id = ? AND player_id = ?').get(snapshotId, playerId);
      db.prepare(
        `INSERT INTO player_scores (snapshot_id, player_id, rank, rank_change, points, title, type, stat_time) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (snapshot_id, player_id) DO UPDATE SET rank_change = COALESCE(excluded.rank_change, rank_change),
           title = COALESCE(excluded.title, title)`,
      ).run(snapshotId, playerId, row.rank, row.rankChange, row.points, row.title ?? null, r.type, statTime);
      this.count('player_scores', !exists);
      if (!exists && (r.type === 1 || r.type === 2)) this.scoreEvents(playerId, r.type, statTime, row.points, row.status);
    }
    // lines with ids (or assigned to them) tell who is who: doubles a plain-text paste created for a renamed player
    // go into the real one
    if (identified) this.players.mergeDoubles(snapshotId);
  }

  private spy(r: SpyReportRecord) {
    const time = this.epoch(r.reportTime);
    if (!time) return;
    // behind the planets (a pirate base): no player owns it, its title names the base in place of the player
    const planet = r.coords.p <= this.positions;
    const playerId = planet && r.playerName ? this.players.byName(r.playerName, time) : null;
    const res = this.db
      .prepare(
        `INSERT OR IGNORE INTO spy_reports (group_id, user_id, msg_id, g, s, p, planet_type, planet_name, player_name, player_id,
           report_time, sections, destroy_chance) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        this.t.groupId, this.t.userId, r.msgId, r.coords.g, r.coords.s, r.coords.p, r.planetType, r.planetName,
        r.playerName, playerId, time, JSON.stringify(r.sections), r.destroyChance,
      );
    this.count('spy_reports', res.changes > 0, `${r.playerName ?? '?'} ${r.coords.g}:${r.coords.s}:${r.coords.p}${r.planetType === 'moon' ? ' (M)' : ''}`);
    if (!planet) return;
    if (res.changes > 0 && r.planetType === 'moon' && r.sections[0]) this.phalanxEvent(r, time, playerId);
    if ((r.planetType === 'planet' || r.planetType === 'moon') && this.newestAt(r.coords, time)) {
      this.upsertPlanet(r.coords.g, r.coords.s, r.coords.p, {
        name: r.planetType === 'planet' ? r.planetName : null,
        moonName: r.planetType === 'moon' ? r.planetName : null,
        playerId,
        hasMoon: r.planetType === 'moon' ? 1 : null,
      });
    }
  }

  /**
   * Point loss (total) / fleet loss against the previous snapshot, and for the total points how long
   * a player has not grown: logged once when 6/12/18/24 h without growth are reached.
   */
  scoreEvents(playerId: number, type: number, statTime: number, points: number, status: string[]) {
    const history = this.db
      .prepare(
        'SELECT points, stat_time FROM player_scores WHERE player_id = ? AND type = ? AND stat_time < ? ORDER BY stat_time DESC LIMIT 40',
      )
      .all(playerId, type, statTime) as { points: number; stat_time: number }[];
    if (!history.length) return;
    const prev = history[0];
    if (points < prev.points) {
      this.log(type === 1 ? 'points_loss' : 'fleet_loss', statTime, null, null, playerId, {
        points, before: prev.points, delta: points - prev.points, since: prev.stat_time,
      });
    }
    if (type !== 1 || status.some((x) => x === 'inactive' || x === 'longinactive' || x === 'vacation')) return;
    // stagnation: walk back while the points did not increase
    let since = statTime;
    let next = points;
    for (const h of history) {
      if (h.points < next) break;
      since = h.stat_time;
      next = h.points;
    }
    const hours = (statTime - since) / 3600;
    const prevHours = (prev.stat_time - since) / 3600;
    const step = [24, 18, 12, 6].find((w) => hours >= w - 0.25);
    if (step && prevHours < step - 0.25) {
      this.log('no_growth', statTime, null, null, playerId, { hours: step, since, points }, `no_growth:${playerId}:${step}:${since}`);
    }
  }

  /** New or upgraded sensor phalanx compared to the previous moon report that showed the buildings. */
  phalanxEvent(r: SpyReportRecord, time: number, playerId: number | null) {
    const level = r.sections[CLASS_BUILDINGS]?.[PHALANX] ?? 0;
    const prev = this.db
      .prepare(
        `SELECT sections FROM spy_reports WHERE group_id = ? AND g = ? AND s = ? AND p = ? AND planet_type = 'moon' AND report_time < ?
           AND json_extract(sections, '$."0"') IS NOT NULL ORDER BY report_time DESC LIMIT 1`,
      )
      .pluck()
      .get(this.t.groupId, r.coords.g, r.coords.s, r.coords.p, time) as string | undefined;
    const before = prev ? ((JSON.parse(prev) as Record<string, Record<string, number>>)[CLASS_BUILDINGS]?.[PHALANX] ?? 0) : null;
    if (level > 0 && !before) {
      this.log('phalanx_new', time, r.coords, 'moon', playerId, { level, known: before != null });
    } else if (before != null && level > before) {
      this.log('phalanx_up', time, r.coords, 'moon', playerId, { level, before });
    }
  }

  private log(
    kind: string, time: number, coords: { g: number; s: number; p: number } | null, planetType: string | null,
    playerId: number | null, data: Record<string, unknown>, key = `${kind}:${coords ? `${coords.g}:${coords.s}:${coords.p}:${planetType}` : ''}:${playerId}:${time}`,
  ) {
    this.db
      .prepare(
        `INSERT OR IGNORE INTO activity_log (group_id, time, kind, g, s, p, planet_type, player_id, data, dedupe_key)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(this.t.groupId, time, kind, coords?.g ?? null, coords?.s ?? null, coords?.p ?? null, planetType, playerId, JSON.stringify(data), key);
  }

  /**
   * Whether a report of `time` is the newest known state of the position: neither the system's galaxy view nor
   * another spy report is newer. An older report pasted later must not bring back a former owner or a destroyed moon.
   */
  private newestAt(c: { g: number; s: number; p: number }, time: number): boolean {
    const seen = this.db.prepare('SELECT seen_at FROM galaxy_views WHERE group_id = ? AND g = ? AND s = ?').pluck().get(this.t.groupId, c.g, c.s) as
      | number
      | undefined;
    if (seen != null && seen >= time) return false;
    return !this.db
      .prepare('SELECT 1 FROM spy_reports WHERE group_id = ? AND g = ? AND s = ? AND p = ? AND report_time > ?')
      .get(this.t.groupId, c.g, c.s, c.p, time);
  }

  private upsertPlanet(
    g: number, s: number, p: number,
    v: { name: string | null; moonName?: string | null; playerId: number | null; hasMoon: number | null },
  ) {
    this.db
      .prepare(
        `INSERT INTO planets (group_id, g, s, p, name, moon_name, player_id, has_moon) VALUES (?, ?, ?, ?, ?, ?, ?, COALESCE(?, 0))
         ON CONFLICT (group_id, g, s, p) DO UPDATE SET
           name = COALESCE(excluded.name, name),
           moon_name = COALESCE(excluded.moon_name, moon_name),
           player_id = COALESCE(excluded.player_id, player_id),
           has_moon = MAX(has_moon, excluded.has_moon),
           updated_at = unixepoch()`,
      )
      .run(this.t.groupId, g, s, p, v.name, v.moonName ?? null, v.playerId, v.hasMoon);
  }

  /**
   * Player profile popup: the player's home planet and the fight statistics. A galaxy view of that system wins (it
   * already mapped the slot, or showed it empty); a planet of another player is left alone. The fight statistics are
   * stored when they changed since the player's last card.
   */
  private playerCard(r: PlayerCardRecord) {
    const time = now();
    const { g, s, p } = r.coords;
    const playerId = this.players.player(r.ingameId, r.name, time);
    const allyId = this.players.alliance(r.allyId, r.allyName);
    if (allyId) this.db.prepare('UPDATE players SET alliance_id = ? WHERE id = ? AND last_seen <= ?').run(allyId, playerId, time);
    const combat = r.combat ? this.playerCombat(playerId, r.combat, time) : false;

    const viewed = this.db.prepare('SELECT 1 FROM galaxy_views WHERE group_id = ? AND g = ? AND s = ?').get(this.t.groupId, g, s);
    const planet = this.db
      .prepare('SELECT player_id, name FROM planets WHERE group_id = ? AND g = ? AND s = ? AND p = ?')
      .get(this.t.groupId, g, s, p) as { player_id: number | null; name: string | null } | undefined;
    if (!planet && viewed) return this.count('player_cards', combat, r.name);
    if (planet?.player_id != null && planet.player_id !== playerId) return this.count('player_cards', combat, r.name);
    const same = planet != null && planet.player_id === playerId && (r.planetName == null || r.planetName === planet.name);
    if (!same) this.upsertPlanet(g, s, p, { name: r.planetName, playerId, hasMoon: null });
    this.count('player_cards', !same || combat, r.name);
  }

  /** Stores the fight statistics of a player card unless they equal the player's newest ones; true when stored. */
  private playerCombat(playerId: number, c: NonNullable<PlayerCardRecord['combat']>, time: number): boolean {
    const row = [c.wins, c.draws, c.losses, c.involved.destroyed, c.involved.lost, c.involved.debrisMetal, c.involved.debrisCrystal,
      c.real.destroyed, c.real.lost, c.real.debrisMetal, c.real.debrisCrystal];
    const last = this.db
      .prepare(
        `SELECT wins, draws, losses, destroyed, lost, debris_metal, debris_crystal, real_destroyed, real_lost, real_debris_metal, real_debris_crystal
         FROM player_combat_stats WHERE group_id = ? AND player_id = ? ORDER BY seen_at DESC LIMIT 1`,
      )
      .raw()
      .get(this.t.groupId, playerId) as number[] | undefined;
    if (last && last.every((v, i) => v === row[i])) return false;
    this.db
      .prepare(
        `INSERT OR REPLACE INTO player_combat_stats (group_id, player_id, seen_at, wins, draws, losses, destroyed, lost, debris_metal, debris_crystal,
           real_destroyed, real_lost, real_debris_metal, real_debris_crystal) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(this.t.groupId, playerId, time, ...row);
    return true;
  }

  /**
   * The same message synced once as HTML (with message id) and once as text (without) has different dedupe
   * keys: finds the stored row with the same content instead. Rows with different message ids stay apart
   * (two expeditions with the same result in the same second). Fills in what the stored row lacks.
   */
  private sameContent(table: string, content: Record<string, unknown>, msgId: number | null, fill: Record<string, unknown> = {}) {
    const cols = Object.keys(content);
    const id = this.db
      .prepare(
        `SELECT id FROM ${table} WHERE group_id = ? AND ${cols.map((c) => `${c} IS ?`).join(' AND ')}
         AND (msg_id IS NULL OR ? IS NULL OR msg_id = ?) AND dedupe_key NOT LIKE 'manual:%' LIMIT 1`,
      )
      .pluck()
      .get(this.t.groupId, ...Object.values(content), msgId, msgId) as number | undefined;
    if (id == null) return false;
    const set = { msg_id: msgId, ...fill };
    this.db
      .prepare(`UPDATE ${table} SET ${Object.keys(set).map((c) => `${c} = COALESCE(${c}, ?)`).join(', ')} WHERE id = ?`)
      .run(...Object.values(set), id);
    return true;
  }

  private battle(r: BattleRecord) {
    const time = this.epoch(r.time);
    const content = {
      user_id: this.t.userId, time, g: r.coords.g, s: r.coords.s, p: r.coords.p, planet_type: r.planetType,
      lost_attacker: r.lostAttacker, lost_defender: r.lostDefender, loot_metal: r.loot.metal, loot_crystal: r.loot.crystal,
      loot_deuterium: r.loot.deuterium, debris_metal: r.debris.metal, debris_crystal: r.debris.crystal,
    };
    if (this.sameContent('battle_reports', content, r.msgId, { report_id: r.reportId, outcome: r.outcome })) {
      return this.count('battle_reports', false);
    }
    const key =
      r.reportId ??
      (r.msgId ? `m${r.msgId}` : `h${fnv1a(JSON.stringify([r.time, r.coords, r.lostAttacker, r.lostDefender, r.loot, r.debris]))}`);
    const res = this.db
      .prepare(
        `INSERT OR IGNORE INTO battle_reports (group_id, user_id, dedupe_key, msg_id, report_id, time, g, s, p, planet_type, outcome,
           lost_attacker, lost_defender, loot_metal, loot_crystal, loot_deuterium, debris_metal, debris_crystal)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        this.t.groupId, this.t.userId, key, r.msgId, r.reportId, time, r.coords.g, r.coords.s, r.coords.p, r.planetType,
        r.outcome, r.lostAttacker, r.lostDefender, r.loot.metal, r.loot.crystal, r.loot.deuterium, r.debris.metal, r.debris.crystal,
      );
    this.count('battle_reports', res.changes > 0, `${r.coords.g}:${r.coords.s}:${r.coords.p}${r.planetType === 'moon' ? ' (M)' : ''}`);
  }

  private expedition(r: ExpeditionRecord) {
    const time = this.epoch(r.time);
    const content = {
      user_id: this.t.userId, time, g: r.coords?.g ?? null, s: r.coords?.s ?? null, p: r.coords?.p ?? null, event: r.event, size: r.size,
      factor: r.factor, found_resources: JSON.stringify(r.foundResources), found_ships: JSON.stringify(r.foundShips),
    };
    if (this.sameContent('expeditions', content, r.msgId, { depletion: r.depletion, lost_units: r.lostUnits })) {
      if (r.event === 'BlackHole') blackHoleLosses(this.db, this.t.groupId, this.t.userId);
      return this.count('expeditions', false);
    }
    const key = r.msgId
      ? `m${r.msgId}`
      : `h${fnv1a(JSON.stringify([r.time, r.coords, r.event, r.size, r.factor, r.foundResources, r.foundShips]))}`;
    const res = this.db
      .prepare(
        `INSERT OR IGNORE INTO expeditions (group_id, user_id, dedupe_key, msg_id, time, g, s, p, event, size, factor, depletion,
           found_resources, found_ships, lost_units) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        this.t.groupId, this.t.userId, key, r.msgId, time, r.coords?.g ?? null, r.coords?.s ?? null, r.coords?.p ?? null,
        r.event, r.size, r.factor, r.depletion, JSON.stringify(r.foundResources), JSON.stringify(r.foundShips), r.lostUnits,
      );
    if (r.event === 'BlackHole') blackHoleLosses(this.db, this.t.groupId, this.t.userId);
    this.count('expeditions', res.changes > 0);
  }

  private hostile(r: HostileSpyRecord) {
    const time = this.epoch(r.time);
    const content = {
      time, from_player: r.fromPlayerName, from_g: r.fromCoords.g, from_s: r.fromCoords.s, from_p: r.fromCoords.p,
      target_g: r.targetCoords.g, target_s: r.targetCoords.s, target_p: r.targetCoords.p,
    };
    if (this.sameContent('hostile_spying', content, r.msgId)) return this.count('hostile_spying', false);
    const key = r.msgId ? `m${r.msgId}` : `h${fnv1a(JSON.stringify([r.time, r.fromCoords, r.targetCoords, r.fromPlayerName]))}`;
    const res = this.db
      .prepare(
        `INSERT OR IGNORE INTO hostile_spying (group_id, user_id, dedupe_key, msg_id, time, from_player, from_planet, from_g, from_s, from_p,
           from_type, target_planet, target_g, target_s, target_p, target_type, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        this.t.groupId, this.t.userId, key, r.msgId, time, r.fromPlayerName, r.fromPlanetName, r.fromCoords.g, r.fromCoords.s,
        r.fromCoords.p, r.fromType, r.targetPlanetName, r.targetCoords.g, r.targetCoords.s, r.targetCoords.p, r.targetType, now(),
      );
    this.count('hostile_spying', res.changes > 0);
  }

  /**
   * When a galaxy view was seen: the server time of the page (game time, like the reports its activity marks are
   * checked against) unless it lies ahead of the paste (more than a few minutes: a wrong clock), else the paste time.
   * An old copy keeps its old time however old it is: pasted again later it is no newer view (no fresher system, no
   * credits), and it never replaces a newer one. `pasted`: `seenAt` of the record (universe.json, reparse: time of the
   * raw sync), else now.
   */
  galaxySeenAt(r: GalaxyRecord, pasted = r.seenAt ?? now()): number {
    const page = this.epoch(r.pageTime ?? null);
    return page != null && page <= pasted + 300 ? page : pasted;
  }

  private galaxy(r: GalaxyRecord) {
    const db = this.db;
    const seenAt = this.galaxySeenAt(r);
    // Never overwrite a fresher view with older data (e.g. an old universe.json).
    const view = db.prepare('SELECT seen_at, fingerprint FROM galaxy_views WHERE group_id = ? AND g = ? AND s = ?').get(this.t.groupId, r.g, r.s) as
      | { seen_at: number; fingerprint: string | null }
      | undefined;
    const known = view?.seen_at;
    if (known != null && known > seenAt) {
      this.count('galaxy_systems', false);
      return;
    }
    const fingerprint = galaxyFingerprint(r);
    if (fingerprint !== view?.fingerprint) {
      this.galaxyNews = true;
      this.noteNews('galaxy_systems', `${r.g}:${r.s}`);
    }
    db.prepare(
      `INSERT INTO galaxy_views (group_id, g, s, seen_at, user_id, fingerprint) VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT (group_id, g, s) DO UPDATE SET seen_at = excluded.seen_at, user_id = excluded.user_id, fingerprint = excluded.fingerprint`,
    ).run(this.t.groupId, r.g, r.s, seenAt, this.t.userId, fingerprint);

    // Planets/moons are only news when the system was known before (a first sync would report everything).
    const before = new Map(
      (db.prepare('SELECT id, p, player_id, name, has_moon, moon_name, debris FROM planets WHERE group_id = ? AND g = ? AND s = ?').all(this.t.groupId, r.g, r.s) as {
        id: number; p: number; player_id: number | null; name: string | null; has_moon: number; moon_name: string | null; debris: string | null;
      }[]).map((x) => [x.p, x]),
    );
    const positions = new Set(r.rows.map((row) => row.position));
    // Positions not listed anymore are empty now (a cut-off text copy says nothing about the positions after its end).
    for (const e of before.values()) {
      if (!positions.has(e.p) && (r.lastPosition == null || e.p <= r.lastPosition)) {
        if (known != null && e.player_id) {
          this.log('planet_destroyed', seenAt, { g: r.g, s: r.s, p: e.p }, 'planet', e.player_id, { name: e.name ?? null });
        }
        db.prepare('DELETE FROM planets WHERE id = ?').run(e.id);
      }
    }
    for (const row of r.rows) {
      // empty positions are only kept for a destroyed planet or a debris field
      if (!row.playerName && !row.playerId && !row.destroyed && !row.debris) continue;
      const playerId = row.playerName
        ? this.players.player(row.playerId, row.playerName, seenAt)
        : row.playerId
          ? this.players.playerById(row.playerId, seenAt)
          : null;
      if (playerId) {
        const allyId = this.players.alliance(row.allyId, row.allyName ?? null, row.allyTag);
        db.prepare('UPDATE players SET alliance_id = ? WHERE id = ? AND last_seen <= ?').run(allyId, playerId, seenAt);
        this.players.playerStatus(playerId, row.status, seenAt);
        if (row.activity != null) galaxyMark(db, this.t.groupId, playerId, { g: r.g, s: r.s, p: row.position }, row.activity, seenAt);
      }
      db.prepare(
        `INSERT INTO planets (group_id, g, s, p, name, player_id, has_moon, moon_name, moon_diameter, destroyed, debris, activity, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (group_id, g, s, p) DO UPDATE SET
           name = CASE WHEN excluded.name IS NULL AND player_id IS excluded.player_id THEN name ELSE excluded.name END, player_id = excluded.player_id,
           -- universe.json and copied text have no moon names and diameters: keep the known ones while owner and moon stay the same
           moon_name = CASE WHEN excluded.has_moon = 1 AND excluded.moon_name IS NULL AND player_id IS excluded.player_id THEN moon_name ELSE excluded.moon_name END,
           moon_diameter = CASE WHEN excluded.has_moon = 1 AND excluded.moon_diameter IS NULL AND has_moon = 1 AND player_id IS excluded.player_id
             THEN moon_diameter ELSE excluded.moon_diameter END,
           has_moon = excluded.has_moon, destroyed = excluded.destroyed, debris = excluded.debris,
           activity = excluded.activity, updated_at = excluded.updated_at`,
      ).run(
        this.t.groupId, r.g, r.s, row.position, row.planetName || null, playerId, row.moon ? 1 : 0, (row.moon && row.moonName) || null,
        (row.moon && row.moonDiameter) || null, row.destroyed ? 1 : 0, row.debris ? JSON.stringify(row.debris) : null, row.activity ?? null, seenAt,
      );
      const prev = before.get(row.position);
      const c = { g: r.g, s: r.s, p: row.position };
      if (known != null) {
        if (playerId && !prev?.player_id) this.log('planet_new', seenAt, c, 'planet', playerId, { name: row.planetName || null });
        if (playerId && row.moon && !prev?.has_moon) this.log('moon_new', seenAt, c, 'moon', playerId, {});
        if (playerId && prev?.has_moon && !row.moon && prev.player_id === playerId) {
          this.log('moon_destroyed', seenAt, c, 'moon', playerId, { name: prev.moon_name ?? null });
        }
        if (prev?.player_id && !playerId) {
          this.log('planet_destroyed', seenAt, c, 'planet', prev.player_id, { name: prev.name ?? null });
        }
      }
      this.debrisEvent(c, seenAt, playerId, prev?.debris ?? null, row.debris, known == null);
    }
    // debris fields that disappeared (not those after the end of a cut-off text copy: unknown there, kept above)
    for (const [p, prev] of before) {
      if (r.lastPosition != null && p > r.lastPosition) continue;
      if (prev.debris && !r.rows.some((row) => row.position === p && row.debris)) {
        this.debrisEvent({ g: r.g, s: r.s, p }, seenAt, prev.player_id, prev.debris, null, false);
      }
    }
    this.count('galaxy_systems', true);
  }

  /** A debris field without known history (backfill). */
  debrisSeen(c: { g: number; s: number; p: number }, time: number, playerId: number | null, debris: { metal: string; crystal: string }) {
    this.debrisEvent(c, time, playerId, null, debris, true);
  }

  /** Debris field compared to the last known state: new (or first seen), grown, reduced or cleared. */
  private debrisEvent(
    c: { g: number; s: number; p: number }, time: number, playerId: number | null,
    prevJson: string | null, now: { metal: string; crystal: string } | null, firstSeen: boolean,
  ) {
    const prevRaw = prevJson ? (JSON.parse(prevJson) as { metal: string; crystal: string }) : null;
    const prev = prevRaw ? { metal: debrisAmount(prevRaw.metal), crystal: debrisAmount(prevRaw.crystal) } : null;
    const cur = now ? { metal: debrisAmount(now.metal), crystal: debrisAmount(now.crystal) } : null;
    const sum = (d: { metal: number; crystal: number }) => d.metal + d.crystal;
    if (cur && sum(cur) > 0 && (!prev || sum(prev) === 0)) {
      this.log('debris_new', time, c, null, playerId, { ...cur, firstSeen });
    } else if (cur && prev && sum(cur) > sum(prev)) {
      this.log('debris_grown', time, c, null, playerId, { ...cur, before: prev, delta: sum(cur) - sum(prev) });
    } else if (cur && prev && sum(cur) < sum(prev) && sum(cur) > 0) {
      this.log('debris_shrunk', time, c, null, playerId, { ...cur, before: prev, delta: sum(cur) - sum(prev) });
    } else if (prev && sum(prev) > 0 && (!cur || sum(cur) === 0)) {
      this.log('debris_cleared', time, c, null, playerId, { before: prev });
    }
  }

  private empire(r: EmpireRecord) {
    this.linkIngameName(r);
    // names of the member's own moons (only for positions known from the galaxy)
    for (const p of r.planets) {
      if (p.type !== 'moon' || !p.name) continue;
      this.db
        .prepare('UPDATE planets SET moon_name = ?, has_moon = 1 WHERE group_id = ? AND g = ? AND s = ? AND p = ?')
        .run(p.name, this.t.groupId, p.coords.g, p.coords.s, p.coords.p);
    }
    // page time (server clock) when known: the live view calculates from it
    this.db
      .prepare('INSERT INTO empire_snapshots (group_id, user_id, created_at, data) VALUES (?, ?, ?, ?)')
      .run(this.t.groupId, this.t.userId, this.epoch(r.pageTime ?? null) ?? now(), JSON.stringify(r));
    // Only the newest page is shown; the live fleet in the imperium also needs the first page after the last fleet
    // statistics update, which the last week covers. Older pages are never read.
    this.db
      .prepare(
        `DELETE FROM empire_snapshots WHERE group_id = ? AND user_id = ? AND created_at < ?
         AND id <> (SELECT id FROM empire_snapshots WHERE group_id = ? AND user_id = ? ORDER BY created_at DESC, id DESC LIMIT 1)`,
      )
      .run(this.t.groupId, this.t.userId, now() - EMPIRE_KEEP, this.t.groupId, this.t.userId);
    this.count('empire', true);
  }

  /** The member's in-game name: owner of their planets according to the galaxy data. */
  private linkIngameName(r: EmpireRecord) {
    for (const p of r.planets) {
      const name = this.db
        .prepare('SELECT pl.name FROM planets x JOIN players pl ON pl.id = x.player_id WHERE x.group_id = ? AND x.g = ? AND x.s = ? AND x.p = ?')
        .pluck()
        .get(this.t.groupId, p.coords.g, p.coords.s, p.coords.p) as string | undefined;
      if (!name) continue;
      this.db.prepare('UPDATE group_members SET ingame_name = ? WHERE group_id = ? AND user_id = ?').run(name, this.t.groupId, this.t.userId);
      return;
    }
  }

  /** Kept per member (visibility follows their sharing setting); the key is the same for the sender's and the recipient's copy. */
  private playerMessage(r: PlayerMessageRecord) {
    const time = this.epoch(r.time);
    if (!time) return;
    const coords = (c: { g: number; s: number; p: number } | null) => (c ? `${c.g}:${c.s}:${c.p}` : null);
    const to = r.to.map((p) => ({ name: p.name, coords: coords(p.coords) }));
    // the game hides the recipient line when the viewer is the only recipient: that is the member who synced it; a
    // message the member sent shows no recipient line in some views either: then the partner of its thread
    if (!to.length) {
      const self = this.db
        .prepare('SELECT ingame_name FROM group_members WHERE group_id = ? AND user_id = ?')
        .pluck()
        .get(this.t.groupId, this.t.userId) as string | null | undefined;
      if (self && self.toLowerCase() !== r.from.name.toLowerCase()) to.push({ name: self, coords: null });
      else {
        const partner = this.sentMessagePartner(r);
        if (partner) to.push(partner);
      }
    }
    // whitespace differs between an HTML and a plain text copy
    const norm = (s: string) => s.replace(/\s+/g, ' ');
    const key = fnv1a(JSON.stringify([time, r.from.name, to.map((p) => p.name), r.subject, norm(r.body)]));
    const exists = this.db
      .prepare('SELECT 1 FROM player_messages WHERE group_id = ? AND user_id = ? AND dedupe_key = ?')
      .get(this.t.groupId, this.t.userId, key);
    if (!exists) {
      // the same message synced once with and once without its recipients: keep one copy, with the recipients
      const twin = (
        this.db
          .prepare('SELECT id, recipients, subject, body FROM player_messages WHERE group_id = ? AND user_id = ? AND time = ? AND from_name = ?')
          .all(this.t.groupId, this.t.userId, time, r.from.name) as { id: number; recipients: string; subject: string; body: string }[]
      ).find((x) => x.subject === r.subject && norm(x.body) === norm(r.body) && (!to.length || x.recipients === '[]'));
      if (twin) {
        this.db
          .prepare(
            `UPDATE player_messages SET msg_id = COALESCE(msg_id, ?), thread = COALESCE(thread, ?), partner_ingame_id = COALESCE(partner_ingame_id, ?)
               ${to.length ? ', recipients = ?, dedupe_key = ?' : ''} WHERE id = ?`,
          )
          .run(r.msgId, r.thread, r.partnerId, ...(to.length ? [JSON.stringify(to), key] : []), twin.id);
        return this.count('player_messages', false);
      }
    }
    // a later HTML copy of a message first pasted as text adds what only the HTML has
    this.db
      .prepare(
        `INSERT INTO player_messages (group_id, user_id, dedupe_key, msg_id, time, from_name, from_coords, recipients, subject, body, thread, partner_ingame_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (group_id, user_id, dedupe_key) DO UPDATE SET msg_id = COALESCE(msg_id, excluded.msg_id),
           thread = COALESCE(thread, excluded.thread), partner_ingame_id = COALESCE(partner_ingame_id, excluded.partner_ingame_id)`,
      )
      .run(
        this.t.groupId, this.t.userId, key, r.msgId, time, r.from.name, coords(r.from.coords), JSON.stringify(to), r.subject, r.body,
        r.thread, r.partnerId,
      );
    this.count('player_messages', !exists);
  }

  /**
   * Recipient of a message the member sent without recipient line: the other side of the member's copies in the same
   * game thread, else the player of the reply link's in-game id; null when neither is known.
   */
  private sentMessagePartner(r: PlayerMessageRecord): { name: string; coords: string | null } | null {
    const self = r.from.name.toLowerCase();
    if (r.thread) {
      const rows = this.db
        .prepare('SELECT from_name, from_coords, recipients FROM player_messages WHERE group_id = ? AND user_id = ? AND thread = ? ORDER BY time DESC')
        .all(this.t.groupId, this.t.userId, r.thread) as { from_name: string; from_coords: string | null; recipients: string }[];
      for (const x of rows) {
        if (x.from_name.toLowerCase() !== self) return { name: x.from_name, coords: x.from_coords };
        const rec = JSON.parse(x.recipients) as { name: string; coords: string | null }[];
        if (rec.length === 1 && rec[0].name.toLowerCase() !== self) return rec[0];
      }
    }
    if (r.partnerId) {
      const name = this.db.prepare('SELECT name FROM players WHERE group_id = ? AND ingame_id = ?').pluck().get(this.t.groupId, r.partnerId) as string | undefined;
      if (name && name.toLowerCase() !== self) return { name, coords: null };
    }
    return null;
  }

  private recycle(rec: RecycleRecord) {
    const r = withRecycleTotals(rec, () => catalogOfGroup(this.db, this.t.groupId).capacity[RECYCLER] ?? 0);
    const key = r.msgId ? `m${r.msgId}` : `r${fnv1a(JSON.stringify([r.time, r.coords, r.metal, r.crystal, r.totalMetal, r.totalCrystal]))}`;
    const time = this.epoch(r.time);
    const content = {
      user_id: this.t.userId, time, g: r.coords.g, s: r.coords.s, p: r.coords.p,
      metal: r.metal, crystal: r.crystal, total_metal: r.totalMetal, total_crystal: r.totalCrystal,
    };
    if (this.sameContent('recycle_reports', content, r.msgId)) return this.count('recycle_reports', false);
    const res = this.db
      .prepare(
        `INSERT OR IGNORE INTO recycle_reports (group_id, user_id, dedupe_key, msg_id, time, g, s, p, metal, crystal, total_metal, total_crystal)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        this.t.groupId, this.t.userId, key, r.msgId, time, r.coords.g, r.coords.s, r.coords.p,
        r.metal, r.crystal, r.totalMetal, r.totalCrystal,
      );
    this.count('recycle_reports', res.changes > 0);
    if (!res.changes || !time) return;
    this.recycleEvent(r, time, this.t.userId, key);
  }

  /** Fleet return message of an attack: what the fleet brings home. */
  private fleetReturn(r: FleetReturnRecord) {
    const key = r.msgId ? `m${r.msgId}` : `f${fnv1a(JSON.stringify([r.time, r.target, r.home, r.metal, r.crystal, r.deuterium]))}`;
    const time = this.epoch(r.time);
    const content = {
      user_id: this.t.userId, time, g: r.target.g, s: r.target.s, p: r.target.p, home_g: r.home.g, home_s: r.home.s, home_p: r.home.p,
      metal: r.metal, crystal: r.crystal, deuterium: r.deuterium,
    };
    if (this.sameContent('fleet_returns', content, r.msgId)) return this.count('fleet_returns', false);
    const res = this.db
      .prepare(
        `INSERT OR IGNORE INTO fleet_returns (group_id, user_id, dedupe_key, msg_id, time, g, s, p, home_g, home_s, home_p, metal, crystal, deuterium)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        this.t.groupId, this.t.userId, key, r.msgId, time, r.target.g, r.target.s, r.target.p, r.home.g, r.home.s, r.home.p,
        r.metal, r.crystal, r.deuterium,
      );
    this.count('fleet_returns', res.changes > 0);
  }

  /** Generic store of a message row: same content (also synced as HTML and as text) once, keyed by message id or content. */
  /** `fill`: details that are no part of the identity; an existing row without them gets them. */
  private message(table: string, prefix: string, msgId: number | null, content: Record<string, unknown>, fill: Record<string, unknown> = {}) {
    const key = msgId ? `m${msgId}` : `${prefix}${fnv1a(JSON.stringify(Object.values(content)))}`;
    const row = { user_id: this.t.userId, ...content };
    if (this.sameContent(table, row, msgId, fill)) return this.count(table, false);
    const all = { ...row, ...fill };
    const cols = ['group_id', 'dedupe_key', 'msg_id', ...Object.keys(all)];
    const res = this.db
      .prepare(`INSERT OR IGNORE INTO ${table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`)
      .run(this.t.groupId, key, msgId, ...Object.values(all));
    this.count(table, res.changes > 0);
  }

  /** Transport message (sender's or receiver's copy): a delivery between planets. */
  private transport(r: TransportRecord) {
    this.message('transports', 't', r.msgId, {
      time: this.epoch(r.time), side: r.side, from_g: r.from.g, from_s: r.from.s, from_p: r.from.p, to_g: r.to.g, to_s: r.to.s, to_p: r.to.p,
      to_type: r.toType, metal: r.metal, crystal: r.crystal, deuterium: r.deuterium,
    });
  }

  /** Interplanetary missiles that hit a planet, with what they did (filled into a row synced before without it). */
  private missileImpact(r: MissileImpactRecord) {
    const fill = r.result ? { result: r.result, intercepted: r.intercepted, losses: JSON.stringify(r.losses) } : {};
    this.message(
      'missile_impacts', 'i', r.msgId,
      { time: this.epoch(r.time), count: r.count, from_g: r.from.g, from_s: r.from.s, from_p: r.from.p, g: r.target.g, s: r.target.s, p: r.target.p },
      fill,
    );
  }

  /** Recyclers that came home. */
  private recycleReturn(r: RecycleReturnRecord) {
    this.message('recycle_returns', 'c', r.msgId, {
      time: this.epoch(r.time), home_g: r.home.g, home_s: r.home.s, home_p: r.home.p, metal: r.metal, crystal: r.crystal, deuterium: r.deuterium,
    });
  }

  /** Debris reduced/cleared by a member's recyclers (exact amounts), also used by the backfill. */
  recycleEvent(r: RecycleRecord & { totalMetal: number; totalCrystal: number }, time: number, userId: number | null, key: string) {
    const left = { metal: Math.max(0, r.totalMetal - r.metal), crystal: Math.max(0, r.totalCrystal - r.crystal) };
    const by = this.db
      .prepare(`SELECT ${DISPLAY} FROM group_members m JOIN users u ON u.id = m.user_id WHERE m.group_id = ? AND m.user_id = ?`)
      .pluck()
      .get(this.t.groupId, userId) as string | undefined;
    const data = { ...left, before: { metal: r.totalMetal, crystal: r.totalCrystal }, collected: { metal: r.metal, crystal: r.crystal }, by: by ?? null };
    this.log(left.metal + left.crystal > 0 ? 'debris_shrunk' : 'debris_cleared', time, r.coords, null, null, data, `recycle:${key}`);
    // exact remaining debris for the galaxy view, unless the galaxy was seen after the recycling
    const seen = this.db.prepare('SELECT seen_at FROM galaxy_views WHERE group_id = ? AND g = ? AND s = ?').pluck().get(this.t.groupId, r.coords.g, r.coords.s) as
      | number
      | undefined;
    if (seen == null || seen <= time) {
      this.db
        .prepare('UPDATE planets SET debris = ? WHERE group_id = ? AND g = ? AND s = ? AND p = ?')
        .run(
          left.metal + left.crystal > 0 ? JSON.stringify({ metal: String(left.metal), crystal: String(left.crystal) }) : null,
          this.t.groupId, r.coords.g, r.coords.s, r.coords.p,
        );
    }
  }

  private battleHall(r: BattleHallRecord) {
    const insert = this.db.prepare(
      `INSERT INTO battle_hall (group_id, report_id, time, attackers, defenders, winner, units, memorial) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    // farewell flag from the page's filter: "only farewells" (2) flags every entry, "hide farewells" (1) clears it
    // (the game team can take a flag back); "all" (0) or no filter tells nothing per row
    const memorial = r.memorial === 2 ? 1 : r.memorial === 1 ? 0 : null;
    const setMemorial = this.db.prepare(
      'UPDATE battle_hall SET memorial = ? WHERE group_id = ? AND report_id = ? AND memorial IS NOT ?',
    );
    const existing = this.db.prepare(
      'SELECT attackers, defenders, winner, units FROM battle_hall WHERE group_id = ? AND report_id = ?',
    );
    const update = this.db.prepare(
      'UPDATE battle_hall SET attackers = ?, defenders = ?, winner = ?, units = ? WHERE group_id = ? AND report_id = ?',
    );
    for (const e of r.entries) {
      const row = existing.get(this.t.groupId, e.reportId) as
        | { attackers: string; defenders: string; winner: string | null; units: number }
        | undefined;
      const time = this.epoch(e.time);
      if (!row) {
        insert.run(this.t.groupId, e.reportId, time, JSON.stringify(e.attackers), JSON.stringify(e.defenders), e.winner, e.units, memorial);
        this.count('battle_hall', true);
        continue;
      }
      this.count('battle_hall', false);
      if (memorial != null) setMemorial.run(memorial, this.t.groupId, e.reportId, memorial);
      const oldA = JSON.parse(row.attackers) as string[];
      const oldD = JSON.parse(row.defenders) as string[];
      // the names stored first stay (renamed or deleted accounts), see keepOriginalNames
      const attackers = keepOriginalNames(oldA, e.attackers);
      const defenders = keepOriginalNames(oldD, e.defenders);
      const next = {
        attackers: JSON.stringify(attackers),
        defenders: JSON.stringify(defenders),
        winner: e.winner,
        units: e.units,
      };
      if (
        next.attackers !== row.attackers ||
        next.defenders !== row.defenders ||
        next.winner !== row.winner ||
        next.units !== row.units
      ) {
        update.run(next.attackers, next.defenders, next.winner, next.units, this.t.groupId, e.reportId);
      }
    }
  }

  /**
   * Marketplace: the rate (exact from the page source, else rounded from a copied page or, on pages from before the
   * market's rework, estimated from the offers of plain text; such a rate and an exact or hand-set one within an hour of
   * each other: the latter wins; a resource the estimate can't tell keeps the current value; the same rate again only
   * moves the newest row on in time) and, before the rework, the open offers. Offers are recognised by the game's id,
   * else (text copy) by resources, amounts and end within 90 s, one to one; a new one is logged as activity. The trade
   * history is collected.
   */
  private marketplace(r: MarketplaceRecord) {
    const db = this.db;
    const g = this.t.groupId;
    const seen = this.epoch(r.pageTime) ?? r.seenAt ?? now();
    if (r.rate) {
      const source = r.rate.exact ? 'source' : 'text';
      const latest = db.prepare('SELECT id, time, metal, crystal, source FROM market_rates WHERE group_id = ? ORDER BY time DESC, id DESC LIMIT 1').get(g) as
        | { id: number; time: number; metal: number; crystal: number; source: string }
        | undefined;
      const m = r.rate.m ?? latest?.metal;
      const k = r.rate.k ?? latest?.crystal;
      // an estimate from text yields to any rate within the hour that is not an estimate itself: the exact one of the
      // page source and one set by hand
      const exactNear =
        !r.rate.exact &&
        db.prepare("SELECT 1 FROM market_rates WHERE group_id = ? AND source <> 'text' AND ABS(time - ?) < 3600").get(g, seen);
      const known = db.prepare('SELECT 1 FROM market_rates WHERE group_id = ? AND time = ? AND source = ?').get(g, seen, source);
      // the same rate seen again: the newest row only moves on in time
      const same = latest && latest.source === source && latest.time <= seen && Math.abs(latest.metal - m!) < 1e-9 && Math.abs(latest.crystal - k!) < 1e-9;
      const by = this.t.syncedBy ?? this.t.userId;
      if (same && !known) db.prepare('UPDATE market_rates SET time = ?, user_id = ? WHERE id = ?').run(seen, by, latest.id);
      const isNew = !!m && !!k && !exactNear && !known && !same;
      if (isNew) {
        db.prepare('INSERT INTO market_rates (group_id, time, metal, crystal, source, user_id) VALUES (?, ?, ?, ?, ?, ?)').run(g, seen, m, k, source, by);
        // the exact rate replaces the estimates around it
        if (r.rate.exact) db.prepare("DELETE FROM market_rates WHERE group_id = ? AND source = 'text' AND ABS(time - ?) < 3600").run(g, seen);
      }
      this.count('market_rates', isNew);
    }

    type Row = { id: number; offer_id: number | null; give_res: string; give_amount: number; want_res: string; want_amount: number; ends_at: number };
    const open = db.prepare('SELECT id, offer_id, give_res, give_amount, want_res, want_amount, ends_at FROM market_offers WHERE group_id = ? AND ends_at > ?').all(g, seen - 300) as Row[];
    const claimed = new Set<number>();
    const update = db.prepare(
      `UPDATE market_offers SET last_seen = MAX(last_seen, ?), offer_id = COALESCE(offer_id, ?), ratio = COALESCE(?, ratio), ally = MAX(ally, ?) WHERE id = ?`,
    );
    const insert = db.prepare(
      `INSERT INTO market_offers (group_id, offer_id, give_res, give_amount, want_res, want_amount, ratio, ally, ends_at, first_seen, last_seen)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const o of r.offers) {
      const endsAt = seen + o.endsIn;
      let match = o.id != null ? open.find((x) => x.offer_id === o.id) : undefined;
      if (!match) {
        let best = 91;
        for (const x of open) {
          const d = Math.abs(x.ends_at - endsAt);
          if (claimed.has(x.id) || (o.id != null && x.offer_id != null) || d >= best) continue;
          if (x.give_res !== o.give.res || x.give_amount !== o.give.amount || x.want_res !== o.want.res || x.want_amount !== o.want.amount) continue;
          match = x;
          best = d;
        }
      }
      if (match) {
        claimed.add(match.id);
        update.run(seen, o.id, o.ratio, o.ally ? 1 : 0, match.id);
        this.count('market_offers', false);
        continue;
      }
      const id = Number(
        insert.run(g, o.id, o.give.res, o.give.amount, o.want.res, o.want.amount, o.ratio, o.ally ? 1 : 0, endsAt, seen, seen).lastInsertRowid,
      );
      claimed.add(id);
      this.log('market_offer', seen, null, null, null, { give: o.give, want: o.want, ratio: o.ratio, endsAt, ally: o.ally }, `market_offer:${id}`);
      this.count('market_offers', true);
    }
    db.prepare('DELETE FROM market_offers WHERE group_id = ? AND ends_at < ?').run(g, seen - 7 * 86400);

    const trade = db.prepare(
      'INSERT OR IGNORE INTO market_trades (group_id, time, give_res, give_amount, want_res, want_amount, bank) VALUES (?, ?, ?, ?, ?, ?, ?)',
    );
    for (const x of r.trades) {
      const time = x.epoch ?? this.epoch(x.time);
      if (time == null) continue;
      this.count('market_trades', trade.run(g, time, x.give.res, x.give.amount, x.want.res, x.want.amount, x.bank ? 1 : 0).changes > 0);
    }
    db.prepare(
      `INSERT INTO market_syncs (group_id, seen_at, user_id) VALUES (?, ?, ?)
       ON CONFLICT (group_id) DO UPDATE SET seen_at = excluded.seen_at, user_id = excluded.user_id WHERE excluded.seen_at >= market_syncs.seen_at`,
    ).run(g, seen, this.t.syncedBy ?? this.t.userId);
  }

  /**
   * Pasted/synced report page: archived like the crawler does. Without the report id (copied text) it takes the id of
   * the group's battle message at the same target and time (same loot when both show it), else a local id from the
   * target and time; without target and id it cannot be told apart and is skipped.
   */
  private combatReport(r: CombatReportRecord) {
    const time = this.epoch(r.time);
    let id = r.reportId;
    if (!id && r.target && time != null) {
      const { g, s, p } = r.target.coords;
      id =
        (this.db
          .prepare(
            `SELECT report_id FROM battle_reports WHERE group_id = ? AND g = ? AND s = ? AND p = ? AND planet_type = ? AND report_id IS NOT NULL
               AND time BETWEEN ? AND ? AND ((loot_metal = ? AND loot_crystal = ? AND loot_deuterium = ?) OR loot_metal + loot_crystal + loot_deuterium = 0)
             ORDER BY ABS(time - ?) LIMIT 1`,
          )
          .pluck()
          .get(this.t.groupId, g, s, p, r.target.type, time - REPORT_SLACK, time + REPORT_SLACK, r.loot.metal, r.loot.crystal, r.loot.deuterium, time) as
          | string
          | undefined) ??
        // the same battle archived from its public page (coordinates hidden until a paste fills them): same time and losses
        (this.db
          .prepare(
            `SELECT report_id FROM combat_reports WHERE group_id = ? AND (g IS NULL OR (g = ? AND s = ? AND p = ? AND planet_type = ?))
               AND time BETWEEN ? AND ? AND lost_attacker = ? AND lost_defender = ?
             ORDER BY ABS(time - ?) LIMIT 1`,
          )
          .pluck()
          .get(this.t.groupId, g, s, p, r.target.type, time - REPORT_SLACK, time + REPORT_SLACK, r.lost.attacker, r.lost.defender, time) as
          | string
          | undefined) ??
        `text-${time}-${g}-${s}-${p}`;
    }
    if (!id) {
      this.summary.warnings.push('battle_report_no_id');
      return;
    }
    this.count('combat_reports', storeCombatReport(this.db, this.t.groupId, { ...r, reportId: id }, time));
  }

  private overview(r: OverviewRecord) {
    this.db
      .prepare('INSERT INTO overview_snapshots (group_id, user_id, page_time, data) VALUES (?, ?, ?, ?)')
      .run(this.t.groupId, this.t.userId, this.epoch(r.pageTime) ?? now(), JSON.stringify(r));
    // only the newest overview page is ever read (live view)
    this.db
      .prepare(
        `DELETE FROM overview_snapshots WHERE group_id = ? AND user_id = ?
         AND id <> (SELECT id FROM overview_snapshots WHERE group_id = ? AND user_id = ? ORDER BY page_time DESC, id DESC LIMIT 1)`,
      )
      .run(this.t.groupId, this.t.userId, this.t.groupId, this.t.userId);
    this.count('overview', true);
  }

  /** Buildings page of one planet/moon: only the newest per planet is ever read. */
  private buildings(r: BuildingsRecord) {
    this.planetPage('building_snapshots', r);
    this.pageRecords(r.catchUp, { buildings: r.buildings, queue: r.queue }, r.pageTime);
    this.count('buildings', true);
  }

  /** Research page of one planet: only the newest per planet is ever read. */
  private research(r: ResearchRecord) {
    this.planetPage('research_snapshots', r);
    this.pageRecords(r.catchUp, { buildings: r.research, queue: r.queue.map((q) => ({ ...q, destroy: false })) }, r.pageTime);
    this.count('research', true);
  }

  /**
   * What the costs of a buildings or research page tell about the record levels of the universe (`recordHints`), with
   * the exact bonus behind them while it fits the rounded one shown.
   */
  private pageRecords(shown: number | null, page: CostPage, pageTime: string | null) {
    if (!shown) return;
    const exact = catchUpFromCosts(page);
    const fits = exact != null && Math.abs(exact - shown) < 0.006;
    noteRecordHints(this.db, this.t.groupId, recordHints(page, fits ? exact : shown, fits), this.epoch(pageTime) ?? now());
  }

  /** Records page: the record level of every building and research of the universe. */
  private records(r: RecordsRecord) {
    const hints = Object.entries(r.levels).map(([id, level]) => ({ id: Number(id), min: level, max: level }));
    noteRecordHints(this.db, this.t.groupId, hints, this.epoch(r.pageTime) ?? now());
    this.count('records', true);
  }

  /** Shipyard or defense page of one planet/moon: only the newest of each list per planet is ever read. */
  private shipyard(r: ShipyardRecord) {
    const { g, s, p } = r.coords;
    const key = [this.t.groupId, this.t.userId, g, s, p, r.type, r.mode];
    this.db
      .prepare('INSERT INTO shipyard_snapshots (group_id, user_id, g, s, p, planet_type, mode, page_time, data) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(...key, this.epoch(r.pageTime) ?? now(), JSON.stringify(r));
    this.db
      .prepare(
        `DELETE FROM shipyard_snapshots WHERE group_id = ? AND user_id = ? AND g = ? AND s = ? AND p = ? AND planet_type = ? AND mode = ?
         AND id <> (SELECT id FROM shipyard_snapshots WHERE group_id = ? AND user_id = ? AND g = ? AND s = ? AND p = ? AND planet_type = ? AND mode = ?
                    ORDER BY page_time DESC, id DESC LIMIT 1)`,
      )
      .run(...key, ...key);
    this.count('shipyard', true);
  }

  /** Stores a page of one planet and keeps only the newest of that planet. */
  private planetPage(table: 'building_snapshots' | 'research_snapshots', r: BuildingsRecord | ResearchRecord) {
    const { g, s, p } = r.coords;
    this.db
      .prepare(`INSERT INTO ${table} (group_id, user_id, g, s, p, planet_type, page_time, data) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(this.t.groupId, this.t.userId, g, s, p, r.type, this.epoch(r.pageTime) ?? now(), JSON.stringify(r));
    this.db
      .prepare(
        `DELETE FROM ${table} WHERE group_id = ? AND user_id = ? AND g = ? AND s = ? AND p = ? AND planet_type = ?
         AND id <> (SELECT id FROM ${table} WHERE group_id = ? AND user_id = ? AND g = ? AND s = ? AND p = ? AND planet_type = ?
                    ORDER BY page_time DESC, id DESC LIMIT 1)`,
      )
      .run(this.t.groupId, this.t.userId, g, s, p, r.type, this.t.groupId, this.t.userId, g, s, p, r.type);
  }

  /**
   * Fleet list of the member; arrivals from the remaining time, set to the shown clock when copied as text. The lists of
   * the last 12 hours are kept for the history, and the newest one before that (it holds the fleets arriving after it).
   */
  /**
   * Own recyclers flying home from a debris field (`recycle_flights`): the same flight in a later list updates its row
   * (arrival within `TOLERANCE`), so the newest ships and cargo count.
   */
  private recycleFlights(fleets: (FleetsRecord['fleets'][number] & { arrival: number })[]) {
    const find = this.db.prepare(
      `SELECT id FROM recycle_flights WHERE group_id = ? AND user_id = ? AND g = ? AND s = ? AND p = ? AND home_g = ? AND home_s = ? AND home_p = ?
       AND ABS(arrival - ?) <= ? LIMIT 1`,
    );
    for (const f of fleets) {
      if (f.owner !== 'own' || f.mission !== RECYCLE || f.phase !== 'return' || !f.to || !Object.keys(f.ships ?? {}).length) continue;
      const { g, s, p } = f.from.coords;
      const home = f.to.coords;
      const row = {
        ships: JSON.stringify(f.ships), metal: f.resources?.[901] ?? null, crystal: f.resources?.[902] ?? null, arrival: f.arrival,
      };
      const id = find.pluck().get(this.t.groupId, this.t.userId, g, s, p, home.g, home.s, home.p, f.arrival, TOLERANCE) as number | undefined;
      if (id != null) {
        this.db.prepare('UPDATE recycle_flights SET ships = ?, metal = COALESCE(?, metal), crystal = COALESCE(?, crystal), arrival = ? WHERE id = ?')
          .run(row.ships, row.metal, row.crystal, row.arrival, id);
      } else {
        this.db
          .prepare(
            `INSERT INTO recycle_flights (group_id, user_id, g, s, p, home_g, home_s, home_p, arrival, ships, metal, crystal)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          )
          .run(this.t.groupId, this.t.userId, g, s, p, home.g, home.s, home.p, row.arrival, row.ships, row.metal, row.crystal);
      }
    }
  }

  private fleets(r: FleetsRecord) {
    const pageTime = this.epoch(r.pageTime) ?? now();
    const fleets = r.fleets.map((f) => {
      const approx = pageTime + f.seconds;
      return { ...f, arrival: f.clock ? nearestClock(approx, f.clock, this.t.timezone) : approx };
    });
    const prev = this.db
      .prepare('SELECT page_time AS time, data FROM fleet_snapshots WHERE group_id = ? AND user_id = ? AND page_time < ? ORDER BY page_time DESC, id DESC LIMIT 1')
      .get(this.t.groupId, this.t.userId, pageTime) as { time: number; data: string } | undefined;
    fleetActivity(this.db, this.t.groupId, this.t.userId, prev ? { time: prev.time, data: this.parseJson(prev.data, 'fleet_snapshot') } : null, { time: pageTime, data: fleets });
    this.db
      .prepare('INSERT INTO fleet_snapshots (group_id, user_id, page_time, data) VALUES (?, ?, ?, ?)')
      .run(this.t.groupId, this.t.userId, pageTime, JSON.stringify(fleets));
    const cutoff = now() - FLEET_HISTORY;
    this.db
      .prepare(
        `DELETE FROM fleet_snapshots WHERE group_id = ? AND user_id = ? AND page_time < ?
         AND id <> (SELECT id FROM fleet_snapshots WHERE group_id = ? AND user_id = ? AND page_time < ? ORDER BY page_time DESC, id DESC LIMIT 1)`,
      )
      .run(this.t.groupId, this.t.userId, cutoff, this.t.groupId, this.t.userId, cutoff);
    this.recycleFlights(fleets);
    blackHoleLosses(this.db, this.t.groupId, this.t.userId);
    this.count('fleets', true);
  }
}

/** Seconds a battle report and its battle message may lie apart. */
export const REPORT_SLACK = 5;

/**
 * Stores a battle report compactly. An archived report gets what it lacked (the target hidden on the public page, the
 * loot of reports archived before it was read); returns false when it was already archived with nothing to add.
 * A report with its game id takes over the same battle pasted as text earlier (local id, same time and losses, the
 * same target when the report shows it).
 */
export function storeCombatReport(db: DB, groupId: number, r: CombatReportRecord, time: number | null): boolean {
  let renamed = false;
  if (r.reportId && !r.reportId.startsWith('text-') && time != null) {
    const exists = db.prepare('SELECT 1 FROM combat_reports WHERE group_id = ? AND report_id = ?').get(groupId, r.reportId);
    const local = exists
      ? undefined
      : (db
          .prepare(
            `SELECT report_id FROM combat_reports WHERE group_id = ? AND report_id LIKE 'text-%' AND time BETWEEN ? AND ?
               AND lost_attacker = ? AND lost_defender = ? AND (? IS NULL OR (g = ? AND s = ? AND p = ? AND planet_type = ?))
             ORDER BY ABS(time - ?) LIMIT 1`,
          )
          .pluck()
          .get(
            groupId, time - REPORT_SLACK, time + REPORT_SLACK, r.lost.attacker, r.lost.defender,
            // the target when the report shows it (the public page hides it): a battle elsewhere is not this one
            r.target?.coords.g ?? null, r.target?.coords.g ?? null, r.target?.coords.s ?? null, r.target?.coords.p ?? null, r.target?.type ?? null, time,
          ) as string | undefined);
    if (local) {
      db.prepare('UPDATE combat_reports SET report_id = ? WHERE group_id = ? AND report_id = ?').run(r.reportId, groupId, local);
      renamed = true;
    }
  }
  // start planets too (the draft of a settlement computes the flight deuterium from them); the attacked planet's
  // defence with a 4th value: the structures repaired after the battle
  const parsed: [number, string, unknown, CombatFrom?][] = r.fleets.map((f) => {
    const ships = Object.entries(f.start).map(([id, n]) => {
      const repaired = f.repaired?.[Number(id)];
      return repaired != null ? [Number(id), n, f.end[Number(id)] ?? 0, repaired] : [Number(id), n, f.end[Number(id)] ?? 0];
    });
    const row: [number, string, unknown, CombatFrom?] = [f.side === 'attacker' ? 0 : 1, f.name, ships];
    if (f.from) row.push([f.from.coords.g, f.from.coords.s, f.from.coords.p, f.from.type === 'moon' ? 1 : 0]);
    return row;
  });
  const stored = db.prepare('SELECT fleets FROM combat_reports WHERE group_id = ? AND report_id = ?').get(groupId, r.reportId) as
    | { fleets: string }
    | undefined;
  // names as stored first (renamed or deleted accounts), ships from the new parse
  const fleetsJson = JSON.stringify(stored ? mergeCombatFleets(stored.fleets, parsed) : parsed);
  const res = db
    .prepare(
      `INSERT INTO combat_reports (group_id, report_id, time, winner, rounds, lost_attacker, lost_defender, debris_metal, debris_crystal, fleets,
         loot_metal, loot_crystal, loot_deuterium, g, s, p, planet_type, moon_destruction, moon_chance, moon_extra, moon_created)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (group_id, report_id) DO UPDATE SET
         g = COALESCE(g, excluded.g), s = COALESCE(s, excluded.s), p = COALESCE(p, excluded.p),
         planet_type = COALESCE(planet_type, excluded.planet_type),
         moon_destruction = MAX(moon_destruction, excluded.moon_destruction),
         moon_chance = COALESCE(moon_chance, excluded.moon_chance), moon_extra = MAX(moon_extra, excluded.moon_extra),
         moon_created = MAX(moon_created, excluded.moon_created),
         fleets = excluded.fleets,
         loot_metal = IIF(loot_metal + loot_crystal + loot_deuterium = 0, excluded.loot_metal, loot_metal),
         loot_crystal = IIF(loot_metal + loot_crystal + loot_deuterium = 0, excluded.loot_crystal, loot_crystal),
         loot_deuterium = IIF(loot_metal + loot_crystal + loot_deuterium = 0, excluded.loot_deuterium, loot_deuterium)
       WHERE (g IS NULL AND excluded.g IS NOT NULL)
         OR (loot_metal + loot_crystal + loot_deuterium = 0 AND excluded.loot_metal + excluded.loot_crystal + excluded.loot_deuterium > 0)
         OR (moon_destruction = 0 AND excluded.moon_destruction = 1)
         OR (moon_chance IS NULL AND excluded.moon_chance IS NOT NULL)
         OR fleets <> excluded.fleets`,
    )
    .run(
      groupId, r.reportId, time, r.winner, r.rounds, r.lost.attacker, r.lost.defender, r.debris.metal, r.debris.crystal, fleetsJson,
      r.loot.metal, r.loot.crystal, r.loot.deuterium, r.target?.coords.g ?? null, r.target?.coords.s ?? null, r.target?.coords.p ?? null,
      r.target?.type ?? null, r.moonDestruction ? 1 : 0, r.moonChance ?? null, r.moonExtra ?? 0, r.moonCreated ? 1 : 0,
    );
  db.prepare("UPDATE battle_hall SET report_status = 'archived' WHERE group_id = ? AND report_id = ?").run(groupId, r.reportId);
  return renamed || res.changes > 0;
}
