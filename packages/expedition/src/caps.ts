/**
 * Expedition caps and fleet values, ported from the game's `MissionCaseExpedition::calculatePointsAndCapacity` and
 * `FleetFunctions::calculateMaxFactor` / `calculateMaxFactorRes`.
 */
import { activeUnits, type UnitCatalog } from '@pr0hub/core/units';

/** Fleet as ship id -> amount. */
export type Fleet = Record<string, number>;

/**
 * Cap of the ship finds by the points of the first player (`calculateMaxFactor`): the first tier whose threshold the
 * top player's points exceed; 100 below all of them.
 */
export const CAP_TIERS: readonly { above: number; ships: number }[] = [
  { above: 100_000_000, ships: 12500 },
  { above: 75_000_000, ships: 10500 },
  { above: 50_000_000, ships: 9000 },
  { above: 25_000_000, ships: 7500 },
  { above: 5_000_000, ships: 6000 },
  { above: 1_000_000, ships: 4500 },
  { above: 100_000, ships: 3000 },
  { above: 10_000, ships: 1250 },
];
export const LOWEST_SHIP_CAP = 100;

/** Expedition points cap of the ship finds. */
export function shipCap(topPoints: number): number {
  return CAP_TIERS.find((t) => topPoints > t.above)?.ships ?? LOWEST_SHIP_CAP;
}

/** Expedition points cap of the resource finds: twice the ship cap, but 2400 instead of 2500 like in the game. */
export function resourceCap(topPoints: number): number {
  const cap = shipCap(topPoints) * 2;
  return cap === 2500 ? 2400 : cap;
}

/** The tier of the top player's points: both caps and the points where the next tier starts (null: highest). */
export function capTier(topPoints: number): { ships: number; resources: number; next: number | null } {
  const i = CAP_TIERS.findIndex((t) => topPoints > t.above);
  const next = i === 0 ? null : (i === -1 ? CAP_TIERS[CAP_TIERS.length - 1] : CAP_TIERS[i - 1]).above;
  return { ships: shipCap(topPoints), resources: resourceCap(topPoints), next };
}

/** Expedition points of one ship: (metal + crystal) × 5 / 1000. */
export function expoPoints(id: number | string, catalog: UnitCatalog = activeUnits()): number {
  const cost = catalog.units[String(id)]?.cost;
  return cost ? ((cost[0] + cost[1]) * 5) / 1000 : 0;
}

/** Expedition points of a fleet. */
export function fleetPoints(fleet: Fleet, catalog: UnitCatalog = activeUnits()): number {
  let sum = 0;
  for (const [id, n] of Object.entries(fleet)) if (n > 0) sum += n * expoPoints(id, catalog);
  return sum;
}

/** Cargo capacity of a fleet as the expedition counts it: every ship, spy probes too. */
export function fleetCargo(fleet: Fleet, catalog: UnitCatalog = activeUnits()): number {
  let sum = 0;
  for (const [id, n] of Object.entries(fleet)) if (n > 0) sum += n * (catalog.capacity[Number(id)] ?? 0);
  return sum;
}

/** Costs (metal, crystal, deuterium) of a fleet. */
export function fleetCost(fleet: Fleet, catalog: UnitCatalog = activeUnits()): [number, number, number] {
  const out: [number, number, number] = [0, 0, 0];
  for (const [id, n] of Object.entries(fleet)) {
    const cost = catalog.units[String(id)]?.cost;
    if (!cost || !(n > 0)) continue;
    for (let r = 0; r < 3; r++) out[r] += n * cost[r];
  }
  return out;
}

/** Market rates for the DSE (deuterium standard units): this much metal or crystal is worth 1 deuterium. */
export interface Rates {
  metal: number;
  crystal: number;
}

export const DEFAULT_RATES: Rates = { metal: 2.8, crystal: 0.8 };

/** Resources (metal, crystal, deuterium) in DSE. */
export const dse = (r: readonly [number, number, number], rates: Rates): number => r[0] / rates.metal + r[1] / rates.crystal + r[2];

/** Value of a fleet in DSE (its build costs). */
export const fleetValue = (fleet: Fleet, rates: Rates, catalog: UnitCatalog = activeUnits()) => dse(fleetCost(fleet, catalog), rates);

/** Ship sizes of the deck cards. */
export type Size = 'Small' | 'Medium' | 'Big';
export const SIZES: readonly Size[] = ['Small', 'Medium', 'Big'];

/** Resource find factor per size (`handleEventFoundRes`): random_int(min, max). */
export const RESOURCE_FACTORS: Record<Size, readonly [number, number]> = { Small: [10, 50], Medium: [50, 100], Big: [100, 200] };
/** Ship find factor per size (`handleEventFoundShips`). */
export const SHIP_FACTORS: Record<Size, readonly [number, number]> = { Small: [10, 50], Medium: [52, 100], Big: [102, 200] };
/** Points a resource find counts at least. */
export const MIN_RESOURCE_POINTS = 200;
/** Value (metal + crystal) of ships a ship find is at least worth. */
export const MIN_SHIP_FIND = 10000;

/** Points the resource find counts: the fleet's points within the resource cap, at least 200. */
export const resourcePoints = (points: number, resCap: number) => Math.max(Math.min(points, resCap), MIN_RESOURCE_POINTS);

/** The largest metal find of a size (no cargo limit); crystal is half of it, deuterium a third. */
export const maxMetalFind = (size: Size, points: number, resCap: number) => RESOURCE_FACTORS[size][1] * resourcePoints(points, resCap);

/**
 * Ships a ship find can bring, by the largest ship of the fleet (`determineFindableShips`): the order below decides
 * which ship is the largest; ships outside it (storm transporter, recyclers, …) do not count.
 */
const FINDABLE_ORDER = [210, 202, 204, 203, 205, 206, 207, 215, 211, 213] as const;
const FINDABLE: Record<number, readonly number[]> = {
  210: [210, 202],
  202: [210, 202, 204],
  204: [210, 202, 204, 203],
  203: [210, 202, 204, 203, 205],
  205: [210, 202, 204, 203, 205, 206],
  206: [210, 202, 204, 203, 205, 206, 207],
  207: [210, 202, 204, 203, 205, 206, 207, 215],
  215: [210, 202, 204, 203, 205, 206, 207, 215, 211],
  211: [210, 202, 204, 203, 205, 206, 207, 215, 211, 213],
  213: [210, 202, 204, 203, 205, 206, 207, 215, 211, 213],
};

/** The ship that decides the findable ships (the largest of `FINDABLE_ORDER` in the fleet; probe without any). */
export function leadShip(fleet: Fleet): number {
  let lead = 210;
  for (const id of FINDABLE_ORDER) if ((fleet[id] ?? 0) > 0) lead = id;
  return lead;
}

/** Ships a ship find can bring with this fleet. */
export const findableShips = (fleet: Fleet): readonly number[] => FINDABLE[leadShip(fleet)];

/** Ships that raise the findable ships, smallest first. */
export const LEAD_SHIPS: readonly number[] = FINDABLE_ORDER;
