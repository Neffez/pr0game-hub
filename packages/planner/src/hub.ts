import { levelAfter, type Arrival, type BuildPlanet, type CatchUpRecords } from '@pr0hub/core/buildings';
import type { Pr0planImport } from './pr0plan.js';
import { fixedOf, type Base, type BuildOrder, type Step, type TransportSettings } from './types.js';

/**
 * The hub state a build order is checked and simulated against: the shape of `GET /api/{uni}/buildings` (server:
 * `BuildingsState`), reduced to what the planner needs.
 */
export interface HubPlanet {
  key: string;
  name: string;
  coords: { g: number; s: number; p: number };
  type: 'planet' | 'moon';
  planet: BuildPlanet;
  arrivals: Arrival[];
  temp: number | null;
  /** production setting of the mines (1, 2, 3 -> 0 … 1) from the empire page, when known */
  factors?: Record<string, number> | null;
}

export interface HubState {
  planets: HubPlanet[];
  research: Record<string, number>;
  researchQueue: { id: number; level: number; end: number | null }[];
  /** speeds as the game config (2500 = 1x), null when unknown */
  buildingSpeed: number | null;
  researchSpeed: number | null;
  shipyardSpeed: number | null;
  resourceSpeed: number | null;
  universityFactor: number;
  catchUp: number | null;
  /** record levels of the universe: less of the catch-up bonus near them (`catchUpAt`); none known: the full bonus */
  catchUpRecords?: CatchUpRecords | null;
  storageFactor: number;
  /**
   * own colonizations on their way (colony ships flying out to a free position): where, when they land and their
   * cargo. A colonization of the build order that is checked off founds its planned planet then, with the cargo.
   */
  colonizing?: { coords: { g: number; s: number; p: number }; at: number; resources: Record<number, number> }[];
}

/** Building levels and unit counts of a planet as built, with its own ships in flight (`away`). */
export function levelsBuilt(p: Pick<BuildPlanet, 'values' | 'away'>): Record<string, number> {
  const out: Record<string, number> = { ...p.values };
  for (const [id, n] of Object.entries(p.away ?? {})) out[id] = (out[id] ?? 0) + n;
  return out;
}

/** Building levels after the build queue and unit counts with the shipyard queue and the ships in flight of a planet. */
export function levelsAfterQueue(p: Pick<BuildPlanet, 'values' | 'queue' | 'shipyard' | 'away'>): Record<string, number> {
  const out = levelsBuilt(p);
  for (const q of p.queue) out[q.id] = levelAfter(q);
  for (const [id, n] of Object.entries(p.shipyard ?? {})) out[id] = (out[id] ?? 0) + n;
  return out;
}

/** Research levels after the research queue. */
export function researchAfterQueue(hub: Pick<HubState, 'research' | 'researchQueue'>): Record<string, number> {
  const out = { ...hub.research };
  for (const q of hub.researchQueue) out[q.id] = Math.max(out[q.id] ?? 0, q.level);
  return out;
}

/** The hub's levels now (queues included) as a base, for the given planets. */
export function baseFromHub(hub: HubState, keys: string[]): Base {
  const base: Base = { planets: {}, research: researchAfterQueue(hub) };
  for (const key of keys) {
    const p = hub.planets.find((x) => x.key === key);
    if (p) base.planets[key] = levelsAfterQueue(p.planet);
  }
  return base;
}

/**
 * Target level (building, research) or unit count (ship, defense) of every step: the base plus the steps before it
 * for the same element. Research counts across planets in the order of the planets, then the steps.
 */
export function targetsOf(order: BuildOrder): Map<string, number> {
  const out = new Map<string, number>();
  const research = { ...order.base.research };
  for (const [key, steps] of Object.entries(order.planets)) {
    const levels = { ...(order.base.planets[key] ?? {}) };
    for (const s of steps) {
      if (s.element == null) continue;
      if (s.kind === 'research') out.set(s.id, (research[s.element] = (research[s.element] ?? 0) + 1));
      else if (s.kind === 'building') out.set(s.id, (levels[s.element] = (levels[s.element] ?? 0) + 1));
      else if (s.kind === 'ship' || s.kind === 'defense') out.set(s.id, (levels[s.element] = (levels[s.element] ?? 0) + (s.count ?? 1)));
    }
  }
  return out;
}

export type DoneState = 'done' | 'queued' | 'open';

/**
 * Whether a step is reached by the hub's levels: `done` when built (or checked off), `queued` when only the queue
 * reaches it, else `open`. Production and transport steps are only done when checked off.
 */
export function doneStateOf(step: Step, target: number | undefined, key: string, hub: HubState): DoneState {
  if (step.done) return 'done';
  if (step.element == null || target == null) return 'open';
  const p = hub.planets.find((x) => x.key === key);
  if (step.kind === 'research') {
    if ((hub.research[step.element] ?? 0) >= target) return 'done';
    return (researchAfterQueue(hub)[step.element] ?? 0) >= target ? 'queued' : 'open';
  }
  if (!p) return 'open';
  if ((levelsBuilt(p.planet)[step.element] ?? 0) >= target) return 'done';
  return (levelsAfterQueue(p.planet)[step.element] ?? 0) >= target ? 'queued' : 'open';
}

/** A deployment of own ships from one planet to another that has landed (hub keys, arrival epoch seconds). */
export interface UnitMove {
  from: string;
  to: string;
  at: number;
  /** element id -> count */
  ships: Record<string, number>;
}

/** Moves of the same flight differ by up to this much in their arrival (two fleet lists, seconds). */
const MOVE_TOLERANCE = 5;

/**
 * Applies landed deployments to the base of the ship steps: units stationed on another planet leave the base of the
 * start and join the one of the target, so open steps stay "this many more than there are" on both (1 battleship
 * more is still 1 more, not 8 after 7 left). Only planets with steps of the element change (without steps, a new step
 * starts from the hub anyway); the base can go below 0 when units of steps already checked off left. Each move counts
 * once: applied ones are kept in `moved` (dropped once their arrival is before `keepSince`, when a new one comes).
 * Returns the build order changed, null when there is no new move.
 */
export function moveUnits(order: BuildOrder, moves: UnitMove[], keepSince: number): BuildOrder | null {
  const known = (order.moved ?? []).filter((m) => m.at >= keepSince);
  const fresh = moves.filter((m) => !known.some((k) => k.from === m.from && k.to === m.to && Math.abs(k.at - m.at) <= MOVE_TOLERANCE));
  if (!fresh.length) return null;
  const base: Base = { planets: { ...order.base.planets }, research: order.base.research };
  const hasSteps = (key: string, id: number) => (order.planets[key] ?? []).some((s) => (s.kind === 'ship' || s.kind === 'defense') && s.element === id);
  const shift = (key: string, id: number, n: number) => {
    if (hasSteps(key, id)) base.planets[key] = { ...base.planets[key], [id]: (base.planets[key]?.[id] ?? 0) + n };
  };
  for (const m of fresh) {
    for (const [id, n] of Object.entries(m.ships)) {
      shift(m.from, Number(id), -n);
      shift(m.to, Number(id), n);
    }
  }
  const moved = [...known, ...fresh.map(({ from, to, at }) => ({ from, to, at }))];
  const { moved: _, ...rest } = order;
  return moved.length ? { ...rest, base, moved } : { ...rest, base };
}

/** An own fleet movement as the hub synced it (current list or history), planets by key. */
export interface OwnFleet {
  from: string;
  to: string | null;
  /** game mission id (3 transport, 4 deploy, 7 colonize, 8 recycle) */
  mission: number | null;
  resources: Record<string, number>;
  /** arrival at the target (epoch seconds) */
  arrival: number;
}

/** Step kinds that stay checked off once the hub saw them done, whatever its levels say later. */
const KEPT_DONE: Step['kind'][] = ['ship', 'defense', 'research'];
/** game mission id of a colonization */
const MISSION_COLONIZE = 7;
/** game mission id of recycling a debris field */
const MISSION_RECYCLE = 8;
/** Transports must bring at least this share of each resource of the step. */
const TRANSPORT_SHARE = 0.9;
/** Production settings match within this (the game has steps of 10 %). */
const FACTOR_TOLERANCE = 0.05;
/** A transport with a wanted arrival counts by a fleet landing at most this much earlier (seconds, sent a bit early). */
const ARRIVAL_TOLERANCE = 15 * 60;

/**
 * The earliest arrival of a fleet that can be the transport: one with a set departure (`notBefore`) lands after it, one
 * with a wanted arrival (`arriveAt`) about then. Fleets landing before are earlier flights on the same route.
 */
function earliestArrival(t: TransportSettings): number {
  return Math.max(t.notBefore ?? 0, t.arriveAt != null ? t.arriveAt - ARRIVAL_TOLERANCE : 0);
}

/**
 * Production and transport steps the synced pages show as done: the empire page's production setting of the mines
 * equals the step's, an own transport or deployment from the planet to the step's target with (about) its resources
 * (a recycling step: an own recycling flight to the debris field at the target's position)
 * arrived or is on its way, after the step was added (`added`, else `since`: the import) and not before the step's set
 * time (departure or arrival). Ship, defense and research steps the hub's levels reach are returned too, so they stay
 * done. Only steps whose earlier steps on the planet are all done, queued or skipped count, in list order; each fleet
 * counts once, and transports already checked off keep the earliest fleet that fits them, so a transport added later
 * is not checked off by a fleet that flew before it. Returns the ids to check off.
 */
export function detectDone(order: BuildOrder, hub: HubState, fleets: OwnFleet[], since: number): string[] {
  const targets = targetsOf(order);
  const sorted = [...fleets].sort((a, b) => a.arrival - b.arrival);
  const used = new Set<OwnFleet>();
  const out: string[] = [];
  /** the earliest unused fleet that carries out the transport step `s` from the planet `key` */
  const fleetOf = (key: string, s: Step) => {
    const t = s.transport!;
    // a colonization flies to the coordinates the planned planet will have
    const c = order.planned?.[t.target!]?.coords;
    let to = c ? `${c.g}:${c.s}:${c.p}:planet` : t.target;
    // recycling flies to the debris field at the target's position
    if (t.mission === 'recycle' && to) to = `${to.split(':').slice(0, 3).join(':')}:debris`;
    const missions = t.mission === 'colonize' ? [MISSION_COLONIZE] : t.mission === 'recycle' ? [MISSION_RECYCLE] : [3, 4];
    const after = Math.max(since, s.added ?? since, earliestArrival(t));
    const fleet = sorted.find(
      (f) =>
        !used.has(f) && f.from === key && f.to === to && missions.includes(f.mission ?? 0) && f.arrival > after &&
        Object.entries(fixedOf(t)).every(([r, v]) => (f.resources[r] ?? 0) >= v * TRANSPORT_SHARE),
    );
    if (fleet) used.add(fleet);
    return fleet;
  };
  // the fleets of transports already checked off are taken first
  for (const [key, steps] of Object.entries(order.planets)) {
    for (const s of steps) if (s.done && !s.deactivated && s.kind === 'transport' && s.transport!.target) fleetOf(key, s);
  }
  for (const [key, steps] of Object.entries(order.planets)) {
    const planet = hub.planets.find((p) => p.key === key);
    if (!planet) continue;
    for (const s of steps) {
      const state = doneStateOf(s, targets.get(s.id), key, hub);
      // built units and finished research are kept: ships that fly away (the colony ship of a colonization) lower
      // the count again, and a hub that falls behind on the research level would offer the step a second time
      if (!s.deactivated && !s.done && state === 'done' && KEPT_DONE.includes(s.kind)) out.push(s.id);
      if (s.deactivated || state !== 'open') continue;
      if (s.kind === 'prod') {
        const f = planet.factors;
        const match = !!f && Object.entries(s.prod!.factors).every(([id, v]) => !['1', '2', '3'].includes(id) || Math.abs((f[id] ?? 1) - v) <= FACTOR_TOLERANCE);
        if (!match) break;
        out.push(s.id);
        continue;
      }
      if (s.kind === 'transport' && s.transport!.target) {
        if (!fleetOf(key, s)) break;
        out.push(s.id);
        continue;
      }
      // an open step that is not detected ends the planet's list
      break;
    }
  }
  return out;
}

export interface SettingsDiff {
  key: 'resourceSpeed' | 'buildSpeed' | 'researchSpeed' | 'temp';
  /** hub planet key for `temp` */
  planet?: string;
  file: number;
  hub: number;
}

/**
 * Differences between the settings in a pr0plan file and the hub: the speeds (pr0plan multipliers against the hub's
 * game config / 2500) and the max temperature of the mapped planets. Unknown hub values are not compared.
 */
export function compareSettings(imp: Pr0planImport, hub: HubState, mapping: Record<string, string | null>): SettingsDiff[] {
  const s = imp.settings;
  if (!s) return [];
  const out: SettingsDiff[] = [];
  const speed = (key: SettingsDiff['key'], file: number, hubSpeed: number | null) => {
    if (hubSpeed == null) return;
    const h = hubSpeed / 2500;
    if (Math.abs(h - file) > 1e-6) out.push({ key, file, hub: h });
  };
  speed('resourceSpeed', s.resourceSpeed, hub.resourceSpeed);
  speed('buildSpeed', s.buildSpeed, hub.buildingSpeed);
  speed('researchSpeed', s.researchSpeed, hub.researchSpeed);
  for (const [id, key] of Object.entries(mapping)) {
    const file = s.planets[id]?.temp;
    const temp = key ? hub.planets.find((p) => p.key === key)?.temp : null;
    if (key && file != null && temp != null && file !== temp) out.push({ key: 'temp', planet: key, file, hub: temp });
  }
  return out;
}
