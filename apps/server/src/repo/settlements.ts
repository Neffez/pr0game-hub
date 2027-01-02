import { distance, drivesFromResearch, fleetConsumption, flightDuration, slowestShip } from '@pr0hub/flight';
import { adoptKeys, cleanState, debrisSummary, diffOverrides, emptyState, marketRates, settle, MAX_PARTICIPANTS, SHARE_WITHIN, type Battle, type BattleFleet, type LootState, type Overrides, type Ships } from '@pr0hub/loot';
import { unitCost, withUnits } from '@pr0hub/core/units';
import { catalogOf, type GroupContext } from '../context.js';
import type { DB } from '../db.js';
import { REPORT_SLACK } from '../store.js';
import { isDebrisProbe } from './debris.js';
import { fleetHistory, sameFleet, sharedFleets, type StoredFleet } from './fleets.js';
import { shipsKey } from './hostile.js';
import { latestMarketRate } from './market.js';
import { latestEmpires } from './empire.js';
import { memberPlayers } from './members.js';
import { DISPLAY, displayOf } from './sql.js';
import { defendedMember, launchedOf, planDrives, type LaunchFleet, type PlanRow } from './plans.js';
import { memberOfFleet } from './reportPlan.js';

/**
 * Battles count for a plan from an hour before its time until an hour after its (day/hour) window, and further waves
 * each within an hour of the previous battle.
 */
const BATTLE_SLACK = 3600;
/** Later waves count for a plan at most this long after its (day/hour) window. */
const MAX_WAVES = 12 * 3600;
/** Share a recycling helper keeps by default (%). */
export const HELPER_KEEP = 20;

/** Attack missions whose return flight brings the loot home (attack, ACS attack, destroy). */
const ATTACK_MISSIONS = [1, 2, 9];

/** Id of a member in a settlement. */
export const memberKey = (userId: number) => `u${userId}`;

/** Where the hub took a value of the draft from, for the web view. */
export interface DraftSources {
  /** per battle (its key): report id (null: battle message without report) and whether the fleets come from the battle report */
  battles: { key: string; reportId: string | null; time: number | null; fleets: 'report' | 'plan' }[];
  /** participant id -> battle index -> loot of their fleets on the way home (wins over the share by cargo space) */
  returnLoot: Record<string, Record<number, { m: number; k: number; d: number }>>;
  /** participant id -> where that loot comes from: their fleet return messages, else their fleet lists (overview) */
  returnSource: Record<string, 'message' | 'overview'>;
  /** participant id -> deuterium of the attack flights computed from the plan fleet */
  flightDeut: Record<string, number>;
  /**
   * participant id -> how the flight deuterium was computed: `fleet` with the flight time of the fleets' return flights
   * in the overview (exact, needs the drive levels), `plan` with the planned speed (estimate), `report` from the start
   * planets and ships in the battle report at 100 % speed (estimate; participants without a plan fleet with a start
   * planet, guests too)
   */
  flightDeutFrom: Record<string, 'fleet' | 'plan' | 'report'>;
  /** person id -> deuterium of their recycler flights, estimated from the recycler return messages */
  recDeut: Record<string, number>;
  /** participant id -> interplanetary missiles fired on the target (missile impact messages) */
  missiles: Record<string, number>;
  /** recycling reports taken (id of the person, time) */
  recycling: { by: string; time: number | null }[];
  /** name in battle reports (lower case: in-game, hub and user name) -> participant id, for reports pasted in the web view */
  names: Record<string, string>;
}

/** A fleet's start planet in an archived combat report (`CombatFrom` of the store). */
type ReportFrom = [g: number, s: number, p: number, moon: 0 | 1];
type PlanFleet = LaunchFleet & { member: string; ingame_name: string | null; speed: number; manual: string | null; drives_time: number | null };
/** `name`: a guest taken from a battle report whose player is not in the galaxy data */
type Guest = { player: { id: number; name: string } | null; name?: string; ships: Record<number, number> };
const guestName = (g: Guest) => g.player?.name ?? g.name ?? null;

const lower = (s: string) => s.trim().toLowerCase();

/**
 * Settlement prefilled from the hub's data: participants from the plan's fleets (members first, then guest fleets, then
 * the battle reports' fleets the plan does not know),
 * battles at the target around the plan's time (fleets and losses from the archived battle report, else the planned
 * ships), loot by cargo space like the game unless the members' fleet return messages tell what each fleet brought home, recycling
 * reports at the target within 24 hours (members outside the plan as helpers) and the deuterium of the attack flights.
 * A hold is settled like an ACS: the defenders (hold fleets and the attacked member) share the debris to cover their
 * lost ships; the attacker's loot is not theirs.
 */
export function settlementDraft(db: DB, ctx: GroupContext, plan: PlanRow & { time_precision: string; guests: string | null }): { state: LootState; sources: DraftSources } {
  return withUnits(catalogOf(ctx.universe), () => draftOf(db, ctx, plan));
}

function draftOf(db: DB, ctx: GroupContext, plan: PlanRow & { time_precision: string; guests: string | null }): { state: LootState; sources: DraftSources } {
  const state = emptyState();
  // the group's market rate as rates and as the reference (the settlement warns when rates typed in are far off)
  const market = latestMarketRate(db, ctx.groupId);
  if (market) {
    state.settings.refRates = { m: market.m, k: market.k, d: 1 };
    state.settings.rates = marketRates(state.settings.refRates);
  }
  const hold = plan.mission === 'hold';
  const sources: DraftSources = {
    battles: [], returnLoot: {}, returnSource: {}, flightDeut: {}, flightDeutFrom: {}, recDeut: {}, missiles: {}, recycling: [], names: {},
  };
  const fleets = db
    .prepare(
      `SELECT f.id, f.plan_id, f.user_id, ${DISPLAY} AS member, gm.ingame_name, f.g, f.s, f.p, f.planet_type, f.ships, f.speed, f.status,
         f.drives AS manual, f.drives_time
       FROM attack_plan_fleets f JOIN users u ON u.id = f.user_id LEFT JOIN group_members gm ON gm.group_id = ? AND gm.user_id = f.user_id
       WHERE f.plan_id = ? AND f.status <> 'withdrawn' ORDER BY f.id`,
    )
    .all(ctx.groupId, plan.id) as PlanFleet[];
  const seen = launchedOf(db, ctx, [plan], fleets);
  const returnCache = new Map<string, StoredFleet[]>();
  const shipsOf = (f: PlanFleet): Ships => seen.get(f.id)?.ships ?? (JSON.parse(f.ships) as Ships);

  // participants: members of the plan, then guest fleets (at most the game's ACS limit)
  const names = new Map<string, string>();
  for (const f of fleets) {
    const id = memberKey(f.user_id);
    if (state.participants.some((p) => p.id === id) || state.participants.length >= MAX_PARTICIPANTS) continue;
    state.participants.push({ id, name: f.member, flightDeut: 0, recDeut: 0, missiles: 0 });
  }
  // a hold: the attacked member defends with the ships on the planet
  const defended = defendedMember(db, ctx, plan);
  const attacked = defended != null
    ? (db
        .prepare(
          `SELECT u.id, ${DISPLAY} AS name, gm.ingame_name FROM users u
           LEFT JOIN group_members gm ON gm.group_id = ? AND gm.user_id = u.id WHERE u.id = ?`,
        )
        .get(ctx.groupId, defended) as { id: number; name: string; ingame_name: string | null } | undefined)
    : undefined;
  if (attacked && !state.participants.some((p) => p.id === memberKey(attacked.id)) && state.participants.length < MAX_PARTICIPANTS) {
    state.participants.push({ id: memberKey(attacked.id), name: attacked.name, flightDeut: 0, recDeut: 0, missiles: 0 });
  }
  const guests = (plan.guests ? (JSON.parse(plan.guests) as Guest[]) : []).filter((g) => guestName(g));
  guests.forEach((g, i) => {
    const name = guestName(g)!;
    if (state.participants.length >= MAX_PARTICIPANTS || state.participants.some((p) => lower(p.name) === lower(name))) return;
    state.participants.push({ id: `g${i + 1}`, name, flightDeut: 0, recDeut: 0, missiles: 0 });
  });
  // battle report names -> participant: in-game name, hub name and the member's player in the galaxy data
  const players = memberPlayers(db, ctx);
  const playerName = db.prepare('SELECT name FROM players WHERE id = ?').pluck();
  for (const p of state.participants) {
    names.set(lower(p.name), p.id);
    const userId = p.id.startsWith('u') ? Number(p.id.slice(1)) : null;
    const player = userId != null ? players.get(userId) : null;
    const name = player ? (playerName.get(player) as string | undefined) : undefined;
    if (name) names.set(lower(name), p.id);
  }
  const username = db.prepare('SELECT username FROM users WHERE id = ?').pluck();
  for (const f of fleets) {
    names.set(lower(username.get(f.user_id) as string), memberKey(f.user_id));
    if (f.ingame_name) names.set(lower(f.ingame_name), memberKey(f.user_id));
  }
  if (attacked) {
    names.set(lower(username.get(attacked.id) as string), memberKey(attacked.id));
    if (attacked.ingame_name) names.set(lower(attacked.ingame_name), memberKey(attacked.id));
  }

  // flight deuterium of the plan fleets (as the game charges it at launch)
  const u = ctx.universe.settings;
  const cat = catalogOf(ctx.universe);
  const probeCost = (unitCost(210, cat) ?? []).reduce((a, b) => a + b, 0);
  const drivesOf = planDrives(db, ctx);
  /**
   * per attack flight (a plan fleet, or a fleet of the battle report): what it costs, with the planned speed (100 % for
   * a report fleet) until its real flight time is known; `known`: the owner's drive levels are known (without them the
   * levels count as 0 and only the estimate at a given speed holds, a flight time needs the ships' real speeds);
   * `planned` / `fastest`: flight time in seconds at the planned speed and at 100 %
   */
  type Flight = {
    pid: string; userId: number | null; from: { g: number; s: number; p: number; type: string }; ships: Ships;
    drives: ReturnType<typeof drivesFromResearch>; known: boolean; dist: number; deut: number; exact: boolean; source: 'plan' | 'report';
    planned: number; fastest: number;
  };
  const flights: Flight[] = [];
  const sumFlights = () => {
    for (const p of state.participants) {
      const mine = flights.filter((x) => x.pid === p.id);
      if (!mine.length) continue;
      p.flightDeut = mine.reduce((a, x) => a + x.deut, 0);
      sources.flightDeut[p.id] = p.flightDeut;
      sources.flightDeutFrom[p.id] = mine.every((x) => x.exact) ? 'fleet' : mine.some((x) => x.source === 'report') ? 'report' : 'plan';
    }
  };
  const addFlight = (
    pid: string, userId: number | null, from: Flight['from'], ships: Ships, research: Record<number, number> | undefined, speed: number, source: Flight['source'],
  ) => {
    const drives = drivesFromResearch(research ?? {});
    const slowest = slowestShip(ships, drives, cat.drives);
    if (!slowest || plan.g == null) return;
    const dist = distance(u, [from.g, from.s, from.p], [plan.g, plan.s!, plan.p!]);
    const planned = flightDuration(u, dist, slowest.speed, speed);
    const deut = fleetConsumption(u, ships, planned, dist, drives, 1, cat.drives);
    const fastest = Math.floor(flightDuration(u, dist, slowest.speed, 100));
    flights.push({ pid, userId, from, ships, drives, known: !!research, dist, deut, exact: false, source, planned: Math.floor(planned), fastest });
  };
  if (plan.g != null) {
    for (const f of fleets) {
      if (f.g == null) continue;
      const research = drivesOf({ user_id: f.user_id, manual: f.manual, drives_time: f.drives_time })?.research;
      addFlight(memberKey(f.user_id), f.user_id, { g: f.g, s: f.s!, p: f.p!, type: f.planet_type ?? 'planet' }, shipsOf(f), research, f.speed, 'plan');
    }
    sumFlights();
  }

  if (plan.g == null) return { state, sources: { ...sources, names: Object.fromEntries(names) } };
  const window = plan.time_precision === 'day' ? 86400 : plan.time_precision === 'hour' ? 3600 : 0;
  const since = plan.target_time - BATTLE_SLACK;
  // later waves belong to the plan as long as each follows the previous battle within the slack, up to the next plan
  // at the target (its battles are its own)
  const nextPlan = db
    .prepare(
      `SELECT MIN(target_time) FROM attack_plans WHERE group_id = ? AND g = ? AND s = ? AND p = ? AND planet_type = ? AND mission = ?
         AND status <> 'cancelled' AND id <> ? AND target_time > ?`,
    )
    .pluck()
    .get(ctx.groupId, plan.g, plan.s, plan.p, plan.planet_type, plan.mission, plan.id, plan.target_time) as number | null;
  const until = Math.min(plan.target_time + window + MAX_WAVES, nextPlan == null ? Infinity : nextPlan - BATTLE_SLACK - 1);
  type BattleRow = {
    report_id: string | null; c_report_id: string | null; time: number | null; loot_metal: number; loot_crystal: number; loot_deuterium: number;
    fleets: string | null; c_metal: number | null; c_crystal: number | null; c_deuterium: number | null; debris_metal: number | null; debris_crystal: number | null;
    outcome: string | null; lost_attacker: number; lost_defender: number;
  };
  // battle messages with their archived report (by id, or a report pasted as text at the same target and time)
  const sameReport = `c.group_id = b.group_id AND (c.report_id = b.report_id OR (c.g = b.g AND c.s = b.s AND c.p = b.p AND c.planet_type = b.planet_type
    AND ABS(c.time - b.time) <= ${REPORT_SLACK}))`;
  const battleRows = [
    ...(db
      .prepare(
        `SELECT b.report_id, c.report_id AS c_report_id, b.time, b.loot_metal, b.loot_crystal, b.loot_deuterium, c.fleets,
           c.loot_metal AS c_metal, c.loot_crystal AS c_crystal, c.loot_deuterium AS c_deuterium,
           COALESCE(c.debris_metal, b.debris_metal) AS debris_metal, COALESCE(c.debris_crystal, b.debris_crystal) AS debris_crystal,
           b.outcome, b.lost_attacker, b.lost_defender
         FROM battle_reports b LEFT JOIN combat_reports c ON ${sameReport}
         WHERE b.group_id = ? AND b.g = ? AND b.s = ? AND b.p = ? AND b.planet_type = ? AND b.time BETWEEN ? AND ?
         ORDER BY b.time, b.id, c.report_id = b.report_id DESC`,
      )
      .all(ctx.groupId, plan.g, plan.s, plan.p, plan.planet_type, since, until) as BattleRow[]),
    // archived reports at the target without a battle message (e.g. pasted as text only)
    ...(db
      .prepare(
        `SELECT NULL AS report_id, c.report_id AS c_report_id, c.time, c.loot_metal, c.loot_crystal, c.loot_deuterium, c.fleets,
           c.loot_metal AS c_metal, c.loot_crystal AS c_crystal, c.loot_deuterium AS c_deuterium, c.debris_metal, c.debris_crystal,
           CASE c.winner WHEN 'attacker' THEN 'win' WHEN 'defender' THEN 'lose' ELSE 'draw' END AS outcome, c.lost_attacker, c.lost_defender
         FROM combat_reports c
         WHERE c.group_id = ? AND c.g = ? AND c.s = ? AND c.p = ? AND c.planet_type = ? AND c.time BETWEEN ? AND ?
           AND NOT EXISTS (SELECT 1 FROM battle_reports b WHERE ${sameReport})`,
      )
      .all(ctx.groupId, plan.g, plan.s, plan.p, plan.planet_type, since, until) as BattleRow[]),
  ]
    // a single espionage probe shot down before the attack (it only leaves debris for the recyclers) is no wave
    .filter((b) => hold || !isDebrisProbe(b, probeCost))
    .sort((a, b) => (a.time ?? 0) - (b.time ?? 0));
  // the waves: each battle within the slack of the previous one (or of the plan's window)
  let lastWave = plan.target_time + window;
  const waveEnd = battleRows.findIndex((b) => {
    if ((b.time ?? 0) > lastWave + BATTLE_SLACK) return true;
    lastWave = Math.max(lastWave, b.time ?? 0);
    return false;
  });
  if (waveEnd >= 0) battleRows.length = waveEnd;
  // fleets of the battle reports on the settling side the plan does not know (e.g. the plan existed before the report
  // was pasted, or a member joined the ACS without a plan fleet): members by name or start planet, others as guests
  {
    const memberOf = memberOfFleet(db, ctx);
    const member = db.prepare(
      `SELECT ${DISPLAY} AS name, u.username, gm.ingame_name FROM users u LEFT JOIN group_members gm ON gm.group_id = ? AND gm.user_id = u.id WHERE u.id = ?`,
    );
    let guestNo = guests.length;
    for (const b of battleRows) {
      if (!b.fleets) continue;
      for (const [side, name, , from] of JSON.parse(b.fleets) as [number, string, unknown, ReportFrom?][]) {
        if (side !== (hold ? 1 : 0) || names.has(lower(name)) || state.participants.length >= MAX_PARTICIPANTS) continue;
        const userId = memberOf({ name, from: from ? { coords: { g: from[0], s: from[1], p: from[2] } } : null });
        if (userId != null && state.participants.some((p) => p.id === memberKey(userId))) {
          names.set(lower(name), memberKey(userId));
          continue;
        }
        if (userId != null) {
          const m = member.get(ctx.groupId, userId) as { name: string; username: string; ingame_name: string | null } | undefined;
          if (!m) continue;
          const id = memberKey(userId);
          state.participants.push({ id, name: m.name, flightDeut: 0, recDeut: 0, missiles: 0 });
          for (const n of [name, m.name, m.username, m.ingame_name]) if (n) names.set(lower(n), id);
        } else {
          const id = `g${++guestNo}`;
          state.participants.push({ id, name, flightDeut: 0, recDeut: 0, missiles: 0 });
          names.set(lower(name), id);
        }
      }
    }
  }
  // one battle synced by several members: same report id, or the same time and loot
  const keys = new Set<string>();
  // per battle and participant: the ships each of their fleets in the report has left (each one flies home)
  const survivors: Map<string, string[]>[] = [];
  // the fleets of the report with their start planet and ships before the battle (each battle is a flight of its own)
  const reportFleets: { pid: string; from: ReportFrom; ships: Ships }[] = [];
  for (const b of battleRows) {
    const key = b.report_id ?? b.c_report_id ?? `${b.time}:${b.loot_metal}:${b.loot_crystal}:${b.loot_deuterium}`;
    if (keys.has(key) || state.battles.length >= 20) continue;
    keys.add(key);
    const loot = hold ? { m: 0, k: 0, d: 0 } : { m: b.loot_metal, k: b.loot_crystal, d: b.loot_deuterium };
    if (!hold && !loot.m && !loot.k && !loot.d && b.c_metal != null) Object.assign(loot, { m: b.c_metal, k: b.c_crystal, d: b.c_deuterium });
    const battleFleets = new Map<string, BattleFleet>();
    const add = (participant: string, start: Ships, end: Ships) => {
      const f = battleFleets.get(participant) ?? { participant, start: {}, end: {} };
      for (const [id, n] of Object.entries(start)) f.start[Number(id)] = (f.start[Number(id)] ?? 0) + n;
      for (const [id, n] of Object.entries(end)) f.end[Number(id)] = (f.end[Number(id)] ?? 0) + n;
      battleFleets.set(participant, f);
    };
    const left = new Map<string, string[]>();
    if (b.fleets) {
      // attackers, or the defenders of a hold: their ships and the attacked planet's defence as far as it was not
      // repaired (only known from reports archived with the repair table: the 4th value)
      for (const [side, name, all, from] of JSON.parse(b.fleets) as [number, string, [number, number, number, number?][], ReportFrom?][]) {
        const participant = side === (hold ? 1 : 0) ? names.get(lower(name)) : undefined;
        const ships = hold
          ? all
              .filter(([id, , , repaired]) => (id >= 200 && id < 300) || (id >= 400 && id < 500 && repaired != null))
              .map(([id, before, after, repaired]): [number, number, number] => [id, before, Math.min(before, after + (repaired ?? 0))])
          : all;
        if (!participant) continue;
        // a flight to the target (not the attacked planet of a hold, which stands there)
        const flying = Object.fromEntries(all.filter(([id, before]) => id >= 200 && id < 300 && before > 0).map(([id, before]) => [id, before]));
        if (from && Object.keys(flying).length && !(from[0] === plan.g && from[1] === plan.s && from[2] === plan.p && from[3] === (plan.planet_type === 'moon' ? 1 : 0))) {
          reportFleets.push({ pid: participant, from, ships: flying });
        }
        add(participant, Object.fromEntries(ships.map(([id, before]) => [id, before])), Object.fromEntries(ships.map(([id, , after]) => [id, after])));
        left.set(participant, [...(left.get(participant) ?? []), shipsKey(Object.fromEntries(ships.map(([id, , after]) => [id, after])))]);
      }
    } else {
      // no archived report: the fleets as planned or seen flying, losses unknown
      for (const f of fleets) add(memberKey(f.user_id), shipsOf(f), shipsOf(f));
      guests.forEach((g, i) => {
        const p = state.participants.find((x) => x.id === `g${i + 1}`);
        if (p) add(p.id, g.ships, g.ships);
      });
    }
    const battle: Battle = { key: b.c_report_id ?? b.report_id ?? `t${b.time ?? 0}`, time: b.time, loot, fleets: [...battleFleets.values()].filter((f) => state.participants.some((p) => p.id === f.participant)) };
    // the field at the target after the battle
    if (b.debris_metal || b.debris_crystal) battle.debris = { m: b.debris_metal ?? 0, k: b.debris_crystal ?? 0 };
    state.battles.push(battle);
    survivors.push(left);
    sources.battles.push({ key: battle.key!, reportId: b.c_report_id ?? b.report_id, time: b.time, fleets: b.fleets ? 'report' : 'plan' });
  }

  // participants without a plan fleet with a start planet (e.g. the plan existed before the report was pasted, or a
  // guest): their flights from the battle report's start planets at 100 % speed
  if (plan.g != null && reportFleets.length) {
    const planned = new Set(flights.map((x) => x.pid));
    for (const r of reportFleets) {
      if (planned.has(r.pid)) continue;
      const userId = r.pid.startsWith('u') ? Number(r.pid.slice(1)) : null;
      const research = userId != null ? drivesOf({ user_id: userId, manual: null, drives_time: null })?.research : undefined;
      addFlight(r.pid, userId, { g: r.from[0], s: r.from[1], p: r.from[2], type: r.from[3] ? 'moon' : 'planet' }, r.ships, research, 100, 'report');
    }
    sumFlights();
  }

  // the real flight time of an attack fleet: its return flight from the target in the overview takes as long as the
  // way out (arrival home minus the battle), so its deuterium is exact whatever speed it flew at; only with one battle
  // (with several waves it is not known which battle a fleet fought in, the planned speed stays). Several fleets from
  // one planet: each takes the return flight with its ship types and the flight time closest to its planned one; a
  // return in under half the time the fleet needs at 100 % is another fleet's (e.g. probes; half: the stored drive
  // levels may be older than the flight), its time would multiply the deuterium
  if (!hold && state.battles.length === 1 && state.battles[0].time != null) {
    const at = state.battles[0].time;
    const pairs: { x: Flight; back: StoredFleet; duration: number; score: number }[] = [];
    for (const x of flights) {
      if (x.userId == null || !x.known) continue;
      for (const back of returnFlights(x.userId, at)) {
        if (back.to == null || back.to.coords.g !== x.from.g || back.to.coords.s !== x.from.s || back.to.coords.p !== x.from.p || back.to.type !== x.from.type) {
          continue;
        }
        const duration = back.arrival - at;
        if (duration <= 0 || duration < x.fastest / 2 || duration > 7 * 86400) continue;
        const otherShips = Object.entries(back.ships).some(([id, n]) => n > 0 && !((x.ships as Record<string, number>)[id] > 0));
        pairs.push({ x, back, duration, score: (otherShips ? 1e9 : 0) + Math.abs(duration - x.planned) });
      }
    }
    pairs.sort((a, b) => a.score - b.score);
    const used = new Set<StoredFleet>();
    const timed = new Set<Flight>();
    for (const { x, back, duration } of pairs) {
      if (used.has(back) || timed.has(x)) continue;
      used.add(back);
      timed.add(x);
      x.deut = fleetConsumption(u, x.ships, duration, x.dist, x.drives, 1, cat.drives);
      x.exact = true;
    }
    sumFlights();
  }

  // interplanetary missiles each member fired on the target from a day before until the last battle (their copy of
  // the impact message)
  {
    const last = Math.max(plan.target_time + window, ...state.battles.map((b) => b.time ?? 0));
    const fired = db
      .prepare(
        `SELECT user_id, SUM(count) AS n FROM missile_impacts WHERE group_id = ? AND g = ? AND s = ? AND p = ? AND time BETWEEN ? AND ?
         GROUP BY user_id`,
      )
      .all(ctx.groupId, plan.g, plan.s, plan.p, plan.target_time - 86400, last + BATTLE_SLACK) as { user_id: number; n: number }[];
    for (const r of fired) {
      const p = state.participants.find((x) => x.id === memberKey(r.user_id));
      if (!p) continue;
      p.missiles = r.n;
      sources.missiles[p.id] = r.n;
    }
  }

  // loot each fleet brought home (only with one battle: several waves cannot be told apart), wins over the shares by
  // cargo space; per participant from their fleet return messages, else from their fleet lists (overview)
  if (!hold && state.battles.length === 1) {
    const battle = state.battles[0];
    const at = battle.time ?? plan.target_time;
    const returns = db
      .prepare(
        `SELECT user_id, home_g, home_s, home_p, metal, crystal, deuterium FROM fleet_returns
         WHERE group_id = ? AND g = ? AND s = ? AND p = ? AND time > ? AND time <= ? ORDER BY time, id`,
      )
      .all(ctx.groupId, plan.g, plan.s, plan.p, at, at + SHARE_WITHIN) as {
      user_id: number; home_g: number; home_s: number; home_p: number; metal: number; crystal: number; deuterium: number;
    }[];
    for (const p of state.participants) {
      if (!p.id.startsWith('u')) continue;
      const userId = Number(p.id.slice(1));
      const fleet = battle.fleets.find((f) => f.participant === p.id);
      if (!fleet) continue;
      const left = survivors[0]?.get(p.id);
      // fleet return messages: the first returns after the battle, one per fleet in the report, to planets they started from
      const homes = fleets.filter((f) => f.user_id === userId && f.g != null).map((f) => `${f.g}:${f.s}:${f.p}`);
      const theirs = returns.filter((r) => r.user_id === userId && (!homes.length || homes.includes(`${r.home_g}:${r.home_s}:${r.home_p}`)));
      const messages = theirs.slice(0, left?.length ?? theirs.length).map((r) => ({ m: r.metal, k: r.crystal, d: r.deuterium }));
      const flights = messages.length ? [] : overviewReturns(userId, at, left);
      const taken = messages.length ? messages : flights;
      if (!taken.length) continue;
      const carried = taken.reduce((a, r) => ({ m: a.m + r.m, k: a.k + r.k, d: a.d + r.d }), { m: 0, k: 0, d: 0 });
      fleet.loot = carried;
      sources.returnLoot[p.id] = { 0: carried };
      sources.returnSource[p.id] = messages.length ? 'message' : 'overview';
    }
    // more than the battle's loot on the way home (cargo from the way out): the shares by cargo space count
    const home = battle.fleets.reduce((a, f) => ({ m: a.m + (f.loot?.m ?? 0), k: a.k + (f.loot?.k ?? 0), d: a.d + (f.loot?.d ?? 0) }), { m: 0, k: 0, d: 0 });
    if (home.m > battle.loot.m + 10 || home.k > battle.loot.k + 10 || home.d > battle.loot.d + 10) {
      for (const f of battle.fleets) delete f.loot;
      sources.returnLoot = {};
      sources.returnSource = {};
    }
  }

  /**
   * Cargo of a member's own flights home from the target in their fleet lists (overview): the same flight in several
   * lists once; with the battle report the first one after the battle per fleet of theirs, with the ships it has left
   * (a later raid with the same ships is not this one).
   */
  function overviewReturns(userId: number, at: number, left: string[] | undefined) {
    const unique = returnFlights(userId, at).filter((m) => m.resources);
    const wanted = left?.slice();
    const home = wanted
      ? unique.filter((m) => {
          const i = wanted.indexOf(shipsKey(m.ships));
          if (i >= 0) wanted.splice(i, 1);
          return i >= 0;
        })
      : unique;
    return home.map((m) => ({ m: m.resources?.[901] ?? 0, k: m.resources?.[902] ?? 0, d: m.resources?.[903] ?? 0 }));
  }

  /**
   * A member's own attack flights home from the target after `at` in their fleet lists (as shared with the viewer), the
   * same flight in several lists once, earliest first.
   */
  function returnFlights(userId: number, at: number): StoredFleet[] {
    const key = `${userId}:${at}`;
    const known = returnCache.get(key);
    if (known) return known;
    const latest = sharedFleets(db, ctx.groupId, userId, ctx.user.id)?.data ?? [];
    const moves = [...fleetHistory(db, ctx.groupId, userId, ctx.user.id, at), ...latest].filter(
      (m: StoredFleet) =>
        m.owner === 'own' && m.phase === 'return' && m.mission != null && ATTACK_MISSIONS.includes(m.mission) &&
        m.from.coords.g === plan.g && m.from.coords.s === plan.s && m.from.coords.p === plan.p && m.from.type === plan.planet_type && m.arrival > at,
    );
    const unique: StoredFleet[] = [];
    for (const m of moves.reverse()) if (!unique.some((u) => sameFleet(m, u) && shipsKey(u.ships) === shipsKey(m.ships))) unique.push(m);
    unique.sort((a, b) => a.arrival - b.arrival);
    returnCache.set(key, unique);
    return unique;
  }

  // recycling at the target within 24 hours of the first battle
  const from = state.battles[0]?.time ?? plan.target_time - BATTLE_SLACK;
  const recycled = db
    .prepare(
      `SELECT r.id, r.user_id, ${DISPLAY} AS member, r.time, r.metal, r.crystal, r.total_metal, r.total_crystal
       FROM recycle_reports r JOIN users u ON u.id = r.user_id
       WHERE r.group_id = ? AND r.g = ? AND r.s = ? AND r.p = ? AND r.time BETWEEN ? AND ? ORDER BY r.time, r.id`,
    )
    .all(ctx.groupId, plan.g, plan.s, plan.p, from - 60, from + SHARE_WITHIN) as {
    id: number; user_id: number; member: string; time: number | null; metal: number; crystal: number; total_metal: number; total_crystal: number;
  }[];
  for (const r of recycled) {
    const id = memberKey(r.user_id);
    if (!state.participants.some((p) => p.id === id) && !state.helpers.some((h) => h.id === id)) {
      state.helpers.push({ id, name: r.member, keepPct: HELPER_KEEP, recDeut: 0 });
    }
    state.recycling.push({
      key: `r${r.id}`, by: id, m: r.metal, k: r.crystal, time: r.time, ...(r.total_metal || r.total_crystal ? { field: { m: r.total_metal, k: r.total_crystal } } : {}),
    });
    sources.recycling.push({ by: id, time: r.time });
  }

  // deuterium of the recycler flights: each recycling report with the recyclers' flight home in the member's fleet
  // lists (exact ships; the same cargo first, else the next arrival), else (estimate) with the recyclers' return
  // message carrying that cargo home and the recyclers needed for the cargo; the flight took as long as from the report
  // to the return
  const recyclerFlights = db.prepare(
    `SELECT id, home_g, home_s, home_p, arrival AS time, ships FROM recycle_flights
     WHERE group_id = ? AND user_id = ? AND g = ? AND s = ? AND p = ? AND arrival > ? AND arrival <= ?
     ORDER BY (metal IS ? AND crystal IS ?) DESC, arrival`,
  );
  const usedFlights = new Set<number>();
  const recyclerReturns = db.prepare(
    `SELECT home_g, home_s, home_p, time FROM recycle_returns WHERE group_id = ? AND user_id = ? AND metal = ? AND crystal = ? AND time > ? AND time <= ?
     ORDER BY time LIMIT 1`,
  );
  for (const r of recycled) {
    if (r.time == null) continue;
    type Back = { home_g: number; home_s: number; home_p: number; time: number };
    const flight = (
      recyclerFlights.all(ctx.groupId, r.user_id, plan.g, plan.s, plan.p, r.time, r.time + 7 * 86400, r.metal, r.crystal) as (Back & { id: number; ships: string })[]
    ).find((f) => !usedFlights.has(f.id));
    if (flight) usedFlights.add(flight.id);
    const back: Back | undefined =
      flight ?? (recyclerReturns.get(ctx.groupId, r.user_id, r.metal, r.crystal, r.time, r.time + 7 * 86400) as Back | undefined);
    if (!back) continue;
    const ships: Ships = flight
      ? (JSON.parse(flight.ships) as Ships)
      : { 209: Math.max(1, Math.ceil((r.metal + r.crystal) / (cat.capacity[209] ?? 20000))) };
    const drives = drivesFromResearch(drivesOf({ user_id: r.user_id, manual: null, drives_time: null })?.research ?? {});
    const dist = distance(u, [back.home_g, back.home_s, back.home_p], [plan.g, plan.s!, plan.p!]);
    const id = memberKey(r.user_id);
    const deut = fleetConsumption(u, ships, back.time - r.time, dist, drives, 1, cat.drives);
    sources.recDeut[id] = (sources.recDeut[id] ?? 0) + deut;
  }
  for (const p of [...state.participants, ...state.helpers]) if (sources.recDeut[p.id] != null) p.recDeut = sources.recDeut[p.id];
  return { state: cleanState(state), sources: { ...sources, names: Object.fromEntries(names) } };
}

/**
 * Planets ("g:s:p") of the members (settlement ids): their newest empire page, the planets their players own in the
 * galaxy data, the start planets of their raid plan fleets and the home planets of their fleet and recycler returns.
 * The first source that names a planet wins. Computed once per request (the context is per request).
 */
const planetCache = new WeakMap<GroupContext, Map<string, string>>();
function memberPlanets(db: DB, ctx: GroupContext): Map<string, string> {
  const known = planetCache.get(ctx);
  if (known) return known;
  const owner = new Map<string, string>();
  const add = (g: number, s: number, p: number, userId: number | null) => {
    const key = `${g}:${s}:${p}`;
    if (userId != null && !owner.has(key)) owner.set(key, memberKey(userId));
  };
  for (const e of latestEmpires(db, ctx)) for (const pl of e.rec.planets ?? []) add(pl.coords.g, pl.coords.s, pl.coords.p, e.userId);
  const planets = db.prepare('SELECT g, s, p FROM planets WHERE group_id = ? AND player_id = ?');
  for (const [userId, player] of memberPlayers(db, ctx)) {
    if (player == null) continue;
    for (const pl of planets.all(ctx.groupId, player) as { g: number; s: number; p: number }[]) add(pl.g, pl.s, pl.p, userId);
  }
  const homes = db
    .prepare(
      `SELECT f.user_id, f.g, f.s, f.p FROM attack_plan_fleets f JOIN attack_plans a ON a.id = f.plan_id WHERE a.group_id = ? AND f.g IS NOT NULL
       UNION SELECT user_id, home_g, home_s, home_p FROM fleet_returns WHERE group_id = ?
       UNION SELECT user_id, home_g, home_s, home_p FROM recycle_returns WHERE group_id = ?`,
    )
    .all(ctx.groupId, ctx.groupId, ctx.groupId) as { user_id: number | null; g: number; s: number; p: number }[];
  for (const h of homes) add(h.g, h.s, h.p, h.user_id);
  planetCache.set(ctx, owner);
  return owner;
}

type Res = { m: number; k: number; d: number };
const RES = ['m', 'k', 'd'] as const;
/** Share of a delivery that counts it as done (rounding in the game, a little less sent). */
const DELIVERED = 0.99;
/** Transports count for a settlement from its finalizing on for this long. */
const DELIVERY_WINDOW = 3 * 86400;
/** Finalized settlements whose deliveries are worked out (the settlements list goes back 90 days). */
const FINALIZED_SPAN = 92 * 86400;

/** A delivery of a finalized settlement and how far it is done. */
export interface Delivery {
  key: string;
  from: string;
  to: string;
  res: Res;
  /** what the members' transport messages show delivered for it */
  delivered: Res;
  /** delivered in full by transport messages */
  auto: boolean;
  /** ticked off by hand or delivered in full */
  done: boolean;
}

export interface FinalizedSettlement {
  planId: number;
  state: LootState;
  finalizedAt: number;
  finalizedBy: number | null;
  /** saved before settlements could be finalized (migration 069): no notification */
  migrated: boolean;
  deadline: number | null;
  deliveries: Delivery[];
}

const finalizedCache = new WeakMap<GroupContext, Map<number, FinalizedSettlement>>();
/** After a change of a settlement within the request: worked out again on the next call. */
export const forgetFinalized = (ctx: GroupContext) => finalizedCache.delete(ctx);

/**
 * The group's finalized settlements of the last 92 days with their deliveries: ticked off by hand, or delivered by the
 * members' transport messages (the sender's or the receiver's copy, both of one transport once; planets by
 * `memberPlanets` or by who synced the copy). A transport counts from the settlement's finalizing on for three days and
 * for one settlement only: settlements finalized first take the transports between the same two members first.
 * Computed once per request.
 */
export function finalizedSettlements(db: DB, ctx: GroupContext, t = ctx.now): Map<number, FinalizedSettlement> {
  const known = finalizedCache.get(ctx);
  if (known) return known;
  const rows = db
    .prepare(
      `SELECT s.plan_id, s.data, s.done, s.finalized_at, s.finalized_by, s.migrated FROM raid_settlements s JOIN attack_plans a ON a.id = s.plan_id
       WHERE s.group_id = ? AND s.finalized_at IS NOT NULL AND a.target_time > ? ORDER BY s.finalized_at, s.plan_id`,
    )
    .all(ctx.groupId, t - FINALIZED_SPAN) as { plan_id: number; data: string; done: string; finalized_at: number; finalized_by: number | null; migrated: number }[];
  const out = new Map<number, FinalizedSettlement>();
  for (const r of rows) {
    const state = cleanState(JSON.parse(r.data));
    const result = settle(state, catalogOf(ctx.universe));
    const manual = new Set(JSON.parse(r.done) as string[]);
    const deliveries = (state.transfers ?? result.transfers)
      .filter((x) => x.res.m + x.res.k + x.res.d > 0)
      .map((x) => {
        const key = `${x.from}>${x.to}`;
        return { key, from: x.from, to: x.to, res: { ...x.res }, delivered: { m: 0, k: 0, d: 0 }, auto: false, done: manual.has(key) };
      });
    out.set(r.plan_id, {
      planId: r.plan_id, state, finalizedAt: r.finalized_at, finalizedBy: r.finalized_by, migrated: !!r.migrated, deadline: result.deadline, deliveries,
    });
  }
  allocateTransports(db, ctx, [...out.values()]);
  finalizedCache.set(ctx, out);
  return out;
}

/** Shares the members' transports out to the deliveries of the settlements (in order of finalizing). */
function allocateTransports(db: DB, ctx: GroupContext, list: FinalizedSettlement[]) {
  if (!list.some((s) => s.deliveries.length)) return;
  const from = Math.min(...list.map((s) => s.finalizedAt));
  const until = Math.max(...list.map((s) => s.finalizedAt)) + DELIVERY_WINDOW;
  const rows = db
    .prepare(
      `SELECT user_id, time, side, from_g, from_s, from_p, to_g, to_s, to_p, metal, crystal, deuterium FROM transports
       WHERE group_id = ? AND time BETWEEN ? AND ? ORDER BY time, id`,
    )
    .all(ctx.groupId, from, until) as {
    user_id: number | null; time: number; side: 'own' | 'foreign'; from_g: number; from_s: number; from_p: number; to_g: number; to_s: number; to_p: number;
    metal: number; crystal: number; deuterium: number;
  }[];
  if (!rows.length) return;
  const owner = new Map(memberPlanets(db, ctx));
  for (const r of rows) {
    if (r.user_id == null) continue;
    const mine = r.side === 'own' ? `${r.from_g}:${r.from_s}:${r.from_p}` : `${r.to_g}:${r.to_s}:${r.to_p}`;
    if (!owner.has(mine)) owner.set(mine, memberKey(r.user_id));
  }
  // one entry per transport (both copies once), with what is left of it to share out
  const seen = new Set<string>();
  const transports: { pair: string; time: number; left: Res }[] = [];
  for (const r of rows) {
    const a = owner.get(`${r.from_g}:${r.from_s}:${r.from_p}`);
    const b = owner.get(`${r.to_g}:${r.to_s}:${r.to_p}`);
    const key = `${r.from_g}:${r.from_s}:${r.from_p}|${r.to_g}:${r.to_s}:${r.to_p}|${r.time}|${r.metal}|${r.crystal}|${r.deuterium}`;
    if (seen.has(key) || !a || !b || a === b) continue;
    seen.add(key);
    transports.push({ pair: `${a}>${b}`, time: r.time, left: { m: r.metal, k: r.crystal, d: r.deuterium } });
  }
  for (const s of list) {
    for (const d of s.deliveries) {
      for (const tr of transports) {
        if (tr.pair !== d.key || tr.time < s.finalizedAt || tr.time > s.finalizedAt + DELIVERY_WINDOW) continue;
        for (const k of RES) {
          const take = Math.min(tr.left[k], Math.max(0, d.res[k] - d.delivered[k]));
          d.delivered[k] += take;
          tr.left[k] -= take;
        }
      }
      d.auto = RES.every((k) => d.delivered[k] >= d.res[k] * DELIVERED - 1);
      if (d.auto) d.done = true;
    }
  }
}

/**
 * What the hub's data covers of a settlement, so members see what is still to sync: the battle report (archived with
 * its fleets, only the battle message, or none), per member fleet of an attack with one battle the loot it brought home
 * (fleet return message, overview, none), and the recycling (reports of the field; `gap`: an emptied field the
 * recycling rows do not cover, a report may be missing). `missing` counts what is missing.
 */
export interface SettlementChecks {
  battle: 'report' | 'plan' | 'missing';
  returns: Record<string, 'message' | 'overview' | 'missing'>;
  recycling: 'ok' | 'none' | 'gap' | 'n/a';
  missing: number;
}

export function settlementChecks(mission: string, draft: LootState, sources: DraftSources): SettlementChecks {
  const battle = !draft.battles.length ? 'missing' : sources.battles.every((b) => b.fleets === 'report') ? 'report' : 'plan';
  const returns: SettlementChecks['returns'] = {};
  if (mission !== 'hold' && draft.battles.length === 1) {
    for (const f of draft.battles[0].fleets) if (f.participant.startsWith('u')) returns[f.participant] = sources.returnSource[f.participant] ?? 'missing';
  }
  const debris = debrisSummary(draft);
  const field = debris.field ? debris.field.m + debris.field.k : 0;
  const recycling = debris.taken ? 'gap' : !field ? 'n/a' : draft.recycling.length ? 'ok' : 'none';
  const missing = (battle === 'report' ? 0 : 1) + Object.values(returns).filter((r) => r === 'missing').length + (recycling === 'gap' ? 1 : 0);
  return { battle, returns, recycling, missing };
}

/** Row of a settlement: corrections on top of the draft, and the state frozen when it was finalized. */
export interface StoredSettlement {
  /** corrections (null: saved before corrections existed, `final` holds the whole settlement) */
  overrides: Overrides | null;
  /** state when finalized (or last saved), null when none was stored */
  final: LootState | null;
  finalizedAt: number | null;
  finalizedBy: string | null;
  done: string[];
  updatedAt: number;
  updatedBy: string | null;
}

export function storedSettlement(db: DB, ctx: GroupContext, planId: number): StoredSettlement | null {
  const row = db
    .prepare(
      `SELECT s.data, s.overrides, s.done, s.updated_at, s.finalized_at, ${DISPLAY} AS updated_by,
         ${displayOf('uf')} AS finalized_by
       FROM raid_settlements s LEFT JOIN users u ON u.id = s.updated_by
       LEFT JOIN users uf ON uf.id = s.finalized_by
       WHERE s.plan_id = ? AND s.group_id = ?`,
    )
    .get(planId, ctx.groupId) as
    | { data: string; overrides: string | null; done: string; updated_at: number; finalized_at: number | null; updated_by: string | null; finalized_by: string | null }
    | undefined;
  if (!row) return null;
  const data = JSON.parse(row.data) as unknown;
  return {
    overrides: row.overrides != null ? (JSON.parse(row.overrides) as Overrides) : null,
    final: data && typeof data === 'object' && Object.keys(data).length ? cleanState(data) : null,
    finalizedAt: row.finalized_at,
    finalizedBy: row.finalized_at != null ? row.finalized_by : null,
    done: JSON.parse(row.done) as string[],
    updatedAt: row.updated_at,
    updatedBy: row.updated_by,
  };
}

/**
 * Corrections of a stored settlement on top of the draft; one saved before corrections existed is turned into
 * corrections of its whole state (its battles and recycling rows matched to the draft's by time).
 */
export function correctionsOf(stored: StoredSettlement | null, draft: LootState): Overrides | null {
  if (!stored) return null;
  if (stored.overrides) return stored.overrides;
  return stored.final ? diffOverrides(draft, adoptKeys(draft, stored.final)) : null;
}
