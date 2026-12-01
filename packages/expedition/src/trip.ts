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

/** Next time of day "HH:MM" (local time of the runtime) after `now` (epoch seconds). */
export function nextTime(hhmm: string, now: number): number {
  const [h, m] = hhmm.split(':').map(Number);
  const d = new Date(now * 1000);
  d.setHours(h, m, 0, 0);
  if (d.getTime() / 1000 <= now) d.setDate(d.getDate() + 1);
  return Math.floor(d.getTime() / 1000);
}

/** Night expedition: back no earlier than `wake` (epoch seconds) when sent at `start`. */
export interface NightOptions {
  start: number;
  wake: number;
  /** holding blocks the game offers (1 … astrophysics level) */
  maxBlock: number;
  /** game config expo_hold_multiplier */
  holdMultiplier?: number;
}

export interface NightTrip extends TripDetails {
  /** chosen holding block and speed step */
  hold: number;
  speed: number;
  /** epoch seconds the fleet is back without a faster or slower return */
  back: number;
  /** false: even the longest hold at the slowest speed is back before `wake` */
  reaches: boolean;
}

/** Fuel saved by a slower flight counts within this much of the earliest return after waking up. */
const NIGHT_SLACK = 15 * 60;

/**
 * Holding block and speed of a night expedition: of all combinations, the earliest return at or after `wake` (the
 * holding time does not change the outcome, the slot is taken through the night anyway); within 15 minutes of it the
 * one using the least deuterium. When none gets back that late, the latest return.
 */
export function nightTrip(fleet: Fleet, input: TripInput, night: NightOptions): NightTrip {
  const options: NightTrip[] = [];
  for (let speed = 100; speed >= 10; speed -= 10) {
    for (let block = 1; block <= Math.max(1, night.maxBlock); block++) {
      const t = expeditionTrip(fleet, { ...input, speed, stayHours: stayHours(block, night.holdMultiplier ?? 1) });
      const back = night.start + 2 * Math.floor(t.oneWay) + t.stay;
      options.push({ ...t, hold: block, speed, back, reaches: back >= night.wake });
    }
  }
  const late = options.filter((o) => o.reaches);
  if (!late.length) return options.reduce((a, b) => (b.back > a.back || (b.back === a.back && b.fuel < a.fuel) ? b : a));
  const first = Math.min(...late.map((o) => o.back));
  return late.filter((o) => o.back <= first + NIGHT_SLACK).reduce((a, b) => (b.fuel < a.fuel || (b.fuel === a.fuel && b.back < a.back) ? b : a));
}
