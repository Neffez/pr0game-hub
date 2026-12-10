/**
 * Fleet save: keep a fleet in the air (or parked elsewhere) while its owner is offline or an attack lands. Timing like
 * the game: `flightTimes` (floored timestamps), the fuel of ShowFleetStep3Page (charged once for there and back) and
 * MissionCaseStay (a deploy gets half of it back on arrival), recalls like FleetFunctions::sendFleetBack.
 */
import { distance, fleetConsumption, flightDuration, flightTimes, recallFor, slowestShip, SPEED_PERCENTS, type Coords, type Drives, type Fleet, type Universe } from './flight.js';
import type { ShipCatalog } from './ships.js';

/** Ships that make the recycling mission available (the game's ship type `recycler`: recycler, optimized recycler). */
export const RECYCLERS = [209, 227];

/** The colony ship: makes the colonization mission available to a free position. */
export const COLONY_SHIP = 208;

/**
 * Where the fleet can go: an own planet or moon, or an existing debris field (the game offers recycling with a
 * recycler in the fleet; the field may be harvested empty, but it has to exist), or a free position (the game offers
 * colonization with a colony ship in the fleet; nothing may be there when the fleet is sent, not even a destroyed
 * planet).
 */
export interface SaveTarget {
  coords: Coords;
  type: 'planet' | 'moon' | 'debris' | 'free';
  name?: string | null;
}

/**
 * `deploy`: one way, the fleet stays at the target (rest = arrival). `transport`: there and back home (rest = landing
 * home; a transport to an own planet unloads and returns). `recall`: deploy far away and recall it so it lands back
 * home at the wanted time (needs the owner online at the recall). `harvest`: recycling at a debris field and back home
 * (needs a recycler in the fleet). `colonize`: colonization of a free position and back home (needs a colony ship in
 * the fleet; MissionCaseColonisation sends the whole fleet back on arrival when the owner has the maximum number of
 * planets, so the colony ship survives; below the maximum it would found a colony there and the rest flies home).
 */
export type SaveKind = 'deploy' | 'transport' | 'recall' | 'harvest' | 'colonize';

export interface FleetSaveOption {
  kind: SaveKind;
  target: SaveTarget;
  /** speed in percent */
  speed: number;
  /** one-way flight seconds (float, like the game) */
  duration: number;
  departure: number;
  arrival: number;
  /** recall only: when to recall the fleet */
  recall: number | null;
  /** when the fleet is at rest again (deploy: arrival, transport, harvest, colonize and recall: home) */
  rest: number;
  /** seconds after the wanted time (`rest - back`, ≥ 0) */
  late: number;
  /** deuterium needed at the start (also takes cargo space) */
  fuel: number;
  /** deuterium used in the end (a deploy gets half of the fuel back) */
  cost: number;
}

export interface FleetSaveInput {
  universe: Universe;
  catalog: ShipCatalog;
  drives: Drives;
  from: SaveTarget;
  fleet: Fleet;
  /** earliest departure (now) */
  now: number;
  /** latest departure (the owner goes offline, the attack lands) */
  latest: number;
  /** the fleet must not be at rest before this time (wake-up, after the impact) */
  back: number;
  targets: SaveTarget[];
  kinds?: SaveKind[];
  speeds?: readonly number[];
}

const same = (a: SaveTarget, b: SaveTarget) => a.type === b.type && a.coords.every((v, i) => v === b.coords[i]);

/**
 * Fleet save options for one fleet, the most fitting first: rest as close as possible after `back`, then the least
 * deuterium. Departures are as late as needed to land at `back` (never before `now`, never after `latest`); options
 * that come to rest before `back` are left out. Recalls go to the farthest target at full speed.
 */
export function fleetSaveOptions(input: FleetSaveInput): FleetSaveOption[] {
  const { universe: u, catalog, drives, from, fleet, now, latest, back } = input;
  const kinds = input.kinds ?? ['deploy', 'transport'];
  const speeds = input.speeds ?? SPEED_PERCENTS;
  const slowest = slowestShip(fleet, drives, catalog);
  if (!slowest || slowest.speed <= 0 || latest < now) return [];
  const out: FleetSaveOption[] = [];
  const fuelOf = (duration: number, dist: number) => fleetConsumption(u, fleet, duration, dist, drives, 1, catalog);
  const recyclers = RECYCLERS.some((id) => (fleet[id] ?? 0) > 0);
  const colonyShip = (fleet[COLONY_SHIP] ?? 0) > 0;
  /** the target type a mission needs: recycling a debris field, colonization a free position, the others an own body */
  const needs = (kind: SaveKind) => (kind === 'harvest' ? 'debris' : kind === 'colonize' ? 'free' : 'own');
  const typeOf = (target: SaveTarget) => (target.type === 'debris' || target.type === 'free' ? target.type : 'own');
  for (const target of input.targets) {
    if (same(target, from)) continue;
    const dist = distance(u, from.coords, target.coords);
    for (const kind of kinds) {
      if (kind === 'recall') continue;
      // recycling only at debris fields and with a recycler, colonization only to free positions and with a colony
      // ship, the other missions only to own bodies
      if (needs(kind) !== typeOf(target) || (kind === 'harvest' && !recyclers) || (kind === 'colonize' && !colonyShip)) continue;
      for (const speed of speeds) {
        const duration = flightDuration(u, dist, slowest.speed, speed);
        const span = (start: number) => {
          const t = flightTimes(start, duration);
          return (kind === 'deploy' ? t.arrival : t.home) - start;
        };
        // as late as possible so that it rests at `back`, but between now and the latest departure
        const departure = Math.min(latest, Math.max(now, back - span(back)));
        const t = flightTimes(departure, duration);
        const rest = kind === 'deploy' ? t.arrival : t.home;
        if (rest < back) continue;
        const fuel = fuelOf(duration, dist);
        out.push({
          kind, target, speed, duration, departure, arrival: t.arrival, recall: null, rest, late: rest - back, fuel,
          cost: kind === 'deploy' ? fuel - Math.floor(fuel / 2) : fuel,
        });
      }
    }
  }
  if (kinds.includes('recall')) {
    // the farthest target at full speed: the longest outbound flight leaves the most room for the recall
    let far: { target: SaveTarget; dist: number } | null = null;
    for (const target of input.targets) {
      if (same(target, from) || typeOf(target) !== 'own') continue;
      const dist = distance(u, from.coords, target.coords);
      if (!far || dist > far.dist) far = { target, dist };
    }
    if (far) {
      const duration = flightDuration(u, far.dist, slowest.speed, 100);
      const departure = now;
      const t = flightTimes(departure, duration);
      const r = recallFor(back, t);
      if (r.recall != null) {
        const fuel = fuelOf(duration, far.dist);
        out.push({
          kind: 'recall', target: far.target, speed: 100, duration, departure, arrival: t.arrival, recall: r.recall, rest: r.home,
          late: r.home - back, fuel, cost: fuel,
        });
      }
    }
  }
  return out.sort((a, b) => a.late - b.late || a.cost - b.cost || b.speed - a.speed);
}

/** A window of Unix seconds (both ends included). */
export interface SecondsWindow {
  from: number;
  to: number;
}

export interface FleetSaveReturn {
  target: SaveTarget;
  /** speed in percent */
  speed: number;
  /** one-way flight seconds (float, like the game) */
  duration: number;
  /** arrival at the target: the end of a deploy */
  arrival: SecondsWindow;
  /** landing back home after a transport, recycling or colonization without a stay */
  home: SecondsWindow;
}

export interface FleetSaveReturnInput {
  universe: Universe;
  /** the body the fleet left */
  from: Coords;
  /** when it left (e.g. from the resources of spy reports) */
  departure: SecondsWindow;
  /** speed of the slowest ship of the saved fleet (`shipSpeed` with the owner's drives) */
  speed: number;
  targets: SaveTarget[];
  speeds?: readonly number[];
}

/**
 * The other way round of `fleetSaveOptions`, for someone else's fleet save: it left at a known time (window) to an
 * assumed target at an assumed speed; when does it arrive there and when is it back home. One entry per target and
 * speed (fastest first), times like the game's `flightTimes` for both ends of the departure window.
 */
export function fleetSaveReturns(input: FleetSaveReturnInput): FleetSaveReturn[] {
  const { universe: u, from, departure, speed } = input;
  if (!(speed > 0) || departure.to < departure.from) return [];
  const out: FleetSaveReturn[] = [];
  for (const target of input.targets) {
    const dist = distance(u, from, target.coords);
    for (const percent of input.speeds ?? SPEED_PERCENTS) {
      const duration = flightDuration(u, dist, speed, percent);
      const early = flightTimes(departure.from, duration);
      const late = flightTimes(departure.to, duration);
      out.push({
        target, speed: percent, duration,
        arrival: { from: early.arrival, to: late.arrival },
        home: { from: early.home, to: late.home },
      });
    }
  }
  return out;
}
