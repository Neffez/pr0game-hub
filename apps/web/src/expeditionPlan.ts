/**
 * Expedition planner of the hub (tab "Planner" on the expeditions page): the start bodies of the own empire with the
 * ships on them and on returning expeditions, the group's expedition traffic per system, the target system, the
 * input of the optimizer worker (`expeditionPlan.worker.ts`) and the link into the expedition calculator.
 */
import { ESCORT_SHIPS, expoPoints, fleetPoints, type CargoTarget, type ExpoSettings, type Fleet, type Goal, type NightOptions, type TripInput } from '@pr0hub/expedition';
import { drivesFromResearch } from '@pr0hub/flight';
import { TOOL_HASH, toolsHash, UNITS_HASH, type UniverseSettings } from '@pr0hub/core/universe';
import type { DeckCard } from '@pr0hub/core/deck';
import type { UnitCatalog } from '@pr0hub/core/units';
import type { Expedition, Imperium } from './apiTypes';

export type Coords3 = [number, number, number];

/** Game mission id of an expedition. */
export const EXPEDITION_MISSION = 15;
/** Research the planner uses: battle (weapons, shields, armour), drives, fuel efficiency, astrophysics. */
export const PLAN_TECHS = [109, 110, 111, 115, 117, 118, 134, 124] as const;
export const ASTRO = 124;
/** Expeditions to a system within 24 hours before it can be depleted (the 11th draws "nothing" by chance). */
export const FREE_TRAFFIC = 10;

/** A position of the empire to start from: its moon when it has one (no phalanx sees it), else the planet. */
export interface StartBody {
  key: string;
  coords: Coords3;
  moon: boolean;
  name: string;
  /** ships on the planet and its moon */
  ships: Fleet;
  /** ships of own expeditions returning there (flying when the empire page was taken) */
  flying: Fleet;
}

const shipsOf = (values: Record<string, number>, units: UnitCatalog): Fleet => {
  const out: Fleet = {};
  for (const [id, n] of Object.entries(values)) if (units.drives[id] && n > 0) out[id] = n;
  return out;
};

const addFleet = (a: Fleet, b: Fleet): Fleet => {
  const out: Fleet = { ...a };
  for (const [id, n] of Object.entries(b)) if (n > 0) out[id] = (out[id] ?? 0) + n;
  return out;
};

/**
 * Start bodies of the newest empire page, most expedition points first. Each position starts from its moon when it
 * has one; the planet's ships count too (moved over to the moon). Own expeditions of the fleet list that were still
 * flying at the empire page's time come back to the position they started from.
 */
export function startBodies(imperium: Pick<Imperium, 'empire' | 'fleets'>, units: UnitCatalog): StartBody[] {
  const empire = imperium.empire;
  if (!empire) return [];
  const byPos = new Map<string, StartBody>();
  for (const p of empire.data.planets) {
    const c: Coords3 = [p.coords.g, p.coords.s, p.coords.p];
    const key = c.join(':');
    const body = byPos.get(key) ?? { key, coords: c, moon: false, name: p.name, ships: {}, flying: {} };
    body.ships = addFleet(body.ships, shipsOf(p.values, units));
    if (p.type === 'moon') {
      body.moon = true;
      body.name = p.name;
    }
    byPos.set(key, body);
  }
  // one flight shows as several lines (out, hold, return): the return line brings the ships home ("to"); out and hold
  // lines ("from" is home) count only for flights whose return the list does not show
  const pos = (b: { coords: { g: number; s: number; p: number } } | null) => (b ? `${b.coords.g}:${b.coords.s}:${b.coords.p}` : '');
  const expos = (imperium.fleets?.data ?? []).filter((f) => f.owner === 'own' && f.mission === EXPEDITION_MISSION && f.arrival > empire.time);
  const returning = new Set(expos.filter((f) => f.phase === 'return').map((f) => `${pos(f.to)}|${pos(f.from)}`));
  for (const f of expos) {
    const home = f.phase === 'return' ? pos(f.to) : pos(f.from);
    if (f.phase !== 'return' && returning.has(`${home}|${pos(f.to)}`)) continue;
    const body = byPos.get(home);
    if (body) body.flying = addFleet(body.flying, shipsOf(f.ships, units));
  }
  const points = (b: StartBody) => fleetPoints(addFleet(b.ships, b.flying), units);
  return [...byPos.values()].sort((a, b) => points(b) - points(a));
}

/** Expeditions per system ("g:s") of the group's list (the last 24 hours). */
export function groupTraffic(list: readonly Pick<Expedition, 'g' | 's'>[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const e of list) if (e.g != null && e.s != null) out.set(`${e.g}:${e.s}`, (out.get(`${e.g}:${e.s}`) ?? 0) + 1);
  return out;
}

/**
 * Target system of a wave of `wave` expeditions: the start system while the group's expeditions there and the wave
 * stay within the free traffic, else the nearest system of the galaxy that does (searching both directions, wrapping
 * around in circular universes); the start system when none is found.
 */
export function pickTarget(start: Coords3, traffic: Map<string, number>, wave: number, u: Pick<UniverseSettings, 'systems' | 'circularSystems'>): [number, number] {
  const [g, s] = start;
  const fits = (sys: number) => (traffic.get(`${g}:${sys}`) ?? 0) + wave <= FREE_TRAFFIC;
  if (fits(s)) return [g, s];
  for (let d = 1; d < u.systems; d++) {
    for (const sys of [s - d, s + d]) {
      let n = sys;
      if (u.circularSystems) n = ((((n - 1) % u.systems) + u.systems) % u.systems) + 1;
      if (n >= 1 && n <= u.systems && fits(n)) return [g, n];
    }
  }
  return [g, s];
}

/** Expeditions the research allows at once (`getExpeditionLimit`). */
export const expeditionLimit = (research: Record<string, number>) => Math.floor(Math.sqrt(research[ASTRO] ?? 0));

/** Settings of the planner the member chooses (stored per browser). */
export interface PlanSettings {
  /** start position "g:s:p"; null: the one with most expedition points */
  start: string | null;
  /** expeditions of the wave; null: all expedition slots (with returning expeditions) or the free ones */
  slots: number | null;
  /** count the ships of own expeditions still flying */
  flying: boolean;
  goal: Goal;
  cargo: CargoTarget;
  probe: boolean;
  /** the one escort ship: chosen by the optimizer, none, or this ship */
  lead: 'auto' | 'none' | number;
  /** holding block (1 … astrophysics) */
  hold: number;
  speed: number;
  /** night expedition: back no earlier than this local time ("HH:MM"); hold and speed are chosen for it */
  night: string | null;
  /** ships the optimizer may use or not, by id (unset: transporters, light fighters, probe and escorts yes) */
  use: Record<string, boolean>;
  /** the cards left in the own deck, or the full deck (long-run average) */
  deck: 'remaining' | 'full';
  /** target "g:s"; null: picked by the group's traffic */
  target: string | null;
  /** points of the first player; null: from the synced statistics */
  topPoints: number | null;
}

export const DEFAULT_PLAN: PlanSettings = {
  start: null,
  slots: null,
  flying: true,
  goal: 'perHour',
  cargo: 'auto',
  probe: true,
  lead: 'auto',
  hold: 1,
  speed: 100,
  night: null,
  use: {},
  deck: 'remaining',
  target: null,
  topPoints: null,
};

/** Job of the planner worker: the ships of one expedition and everything to evaluate a fleet. */
export interface PlanJob {
  id: number;
  available: Fleet;
  goal: Goal;
  cargo: CargoTarget;
  probe: boolean;
  lead: 'auto' | 'none' | number;
  fillers: number[];
  settings: Omit<ExpoSettings, 'units'>;
  trip: Omit<TripInput, 'units'>;
  night: NightOptions | null;
  research: Record<string, number>;
  bigShields: boolean;
  units: object;
  runs: number;
}

/** Input of the flight to the target (expedition hold multiplier 1: the hub has no setting for it). */
export function planTrip(u: UniverseSettings, from: Coords3, target: [number, number], research: Record<string, number>, hold: number, speed: number): Omit<TripInput, 'units'> {
  return {
    universe: u,
    positions: u.positions,
    from,
    target,
    drives: drivesFromResearch(research),
    speed,
    stayHours: hold,
  };
}

/** Deck cards of the open deck in the shape of the expedition package (remaining counts). */
export const remainingCards = (cards: readonly { type: string; size: string; remaining: number }[]): DeckCard[] =>
  cards.map((c) => ({ type: c.type as DeckCard['type'], size: c.size as DeckCard['size'], count: Math.max(0, c.remaining) }));

/** Combat ships at hand that can fly as the escort (from the heavy fighter on, in the game's order). */
export const escortShips = (fleet: Fleet) => ESCORT_SHIPS.filter((id) => (fleet[id] ?? 0) > 0);

/** Expedition points of a fleet (for the start selection). */
export const pointsOf = (fleet: Fleet, units: UnitCatalog) => Object.entries(fleet).reduce((s, [id, n]) => s + n * expoPoints(id, units), 0);
export { addFleet };

const fleetText = (f: Fleet) =>
  Object.entries(f)
    .filter(([, n]) => n > 0)
    .map(([id, n]) => `${id}.${n}`)
    .join('-');

export interface CalcLinkInput {
  topPoints: number;
  from: Coords3;
  target: [number, number];
  hold: number;
  speed: number;
  night: string | null;
  /** other expeditions to the target within 24 hours */
  traffic: number;
  research: Record<string, number>;
  fleet: Fleet;
  available: Fleet;
  goal: Goal;
  cargo: CargoTarget;
  probe: boolean;
  lead: 'auto' | 'none' | number;
  use: Record<string, boolean>;
  slots: number;
  rate: { m: number; k: number } | null;
  units: string;
}

/** Link into the expedition calculator with the planner's values (its share link, see `encodeHash` of the tool). */
export function expoCalcLink(base: string, u: UniverseSettings, v: CalcLinkInput): string {
  const p = new URLSearchParams();
  p.set('tp', String(Math.round(v.topPoints)));
  p.set('f', v.from.join(':'));
  if (v.target[0] !== v.from[0] || v.target[1] !== v.from[1]) p.set('ts', v.target.join(':'));
  if (v.hold !== 1) p.set('h', String(v.hold));
  if (v.speed !== 100) p.set('sp', String(v.speed));
  if (v.night) p.set('n', v.night.replace(':', ''));
  if (v.traffic) p.set('tr', String(v.traffic));
  const research = fleetText(Object.fromEntries(PLAN_TECHS.filter((id) => v.research[id] != null).map((id) => [id, v.research[id]])));
  if (research) p.set('r', research);
  if (fleetText(v.fleet)) p.set('fl', fleetText(v.fleet));
  if (fleetText(v.available)) p.set('av', fleetText(v.available));
  const use = Object.entries(v.use).map(([id, on]) => `${id}.${on ? 1 : 0}`).join('-');
  if (use) p.set('u', use);
  p.set('o', [v.goal === 'cheapest' ? 'c' : 'h', v.cargo, v.probe ? 1 : 0, v.lead, v.slots].join('.'));
  for (const [key, value] of Object.entries(toolsHash(u))) p.set(key, String(value));
  if (v.rate) {
    p.set(TOOL_HASH.rate_metal, String(v.rate.m));
    p.set(TOOL_HASH.rate_crystal, String(v.rate.k));
  }
  if (v.units) p.set(UNITS_HASH, v.units);
  return `${base}#${p.toString()}`;
}
