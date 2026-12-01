/** Flight of an expedition: to position "max planets + 1" of a system, flight math of `@pr0hub/flight`. */
import { distance, fleetConsumption, flightDuration, slowestShip, type Coords, type Drives, type Universe } from '@pr0hub/flight';
import { activeUnits, type UnitCatalog } from '@pr0hub/core/units';
import type { Fleet } from './caps.js';
import type { Trip } from './evaluate.js';

export interface TripInput {
  universe: Universe;
  /** planet positions per system (the expedition flies to the one after the last) */
  positions: number;
  from: Coords;
  /** galaxy and system of the target; the start system without */
  target?: [number, number] | null;
  drives: Drives;
  /** speed step 10-100 */
  speed?: number;
  /** holding hours as the game offers them (block / expo_hold_multiplier, rounded to 0.01) */
  stayHours: number;
  /** honour boost on the consumption (1 = none) */
  honorBoost?: number;
  units?: UnitCatalog;
}

/** Holding hours of a block of the game's selection (1 … astrophysics level): block / multiplier, 2 decimals. */
export const stayHours = (block: number, holdMultiplier = 1) => Math.round((block / (holdMultiplier || 1)) * 100) / 100;

export interface TripDetails extends Trip {
  distance: number;
  /** speed of the slowest ship, null without a flying ship */
  slowest: { id: string; speed: number } | null;
}

/** One-way time, holding time and deuterium of an expedition with this fleet. */
export function expeditionTrip(fleet: Fleet, input: TripInput): TripDetails {
  const units = input.units ?? activeUnits();
  const target: Coords = [input.target?.[0] ?? input.from[0], input.target?.[1] ?? input.from[1], input.positions + 1];
  const dist = distance(input.universe, input.from, target);
  const slowest = slowestShip(fleet, input.drives, units.drives);
  const oneWay = slowest ? flightDuration(input.universe, dist, slowest.speed, input.speed ?? 100) : 0;
  const fuel = slowest ? fleetConsumption(input.universe, fleet, oneWay, dist, input.drives, input.honorBoost ?? 1, units.drives) : 0;
  return { oneWay, stay: Math.round(input.stayHours * 3600), fuel, distance: dist, slowest };
}
