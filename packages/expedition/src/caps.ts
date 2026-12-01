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

/** Finder ships per findable ship: by findable ship id, the ships of the fleet that let it be found. */
export type Finders = Readonly<Record<number, readonly number[]>>;

/**
 * The game's expedition settings of the findable ships: a ship can come with a ship find when the fleet holds at least
 * one of its finder ships. For the classic ships this is the old ladder of `determineFindableShips` (the largest ship
 * finds up to one step higher); the storm transporter (225) finds light and heavy cargo, light and heavy fighters,
 * probes and storm transporters, the heavy cruiser (222) everything up to bombers and destroyers. Colony ships,
 * recyclers, solar satellites, death stars, behemoths and void titans are never found and find nothing.
 */
export const DEFAULT_FINDERS: Finders = {
  202: [202, 203, 204, 205, 206, 207, 210, 211, 213, 215, 222, 225],
  203: [203, 204, 205, 206, 207, 211, 213, 215, 222, 225],
  204: [202, 203, 204, 205, 206, 207, 211, 213, 215, 222, 225],
  205: [203, 205, 206, 207, 211, 213, 215, 222, 225],
  206: [205, 206, 207, 211, 213, 215, 222],
  207: [206, 207, 211, 213, 215, 222],
  210: [202, 203, 204, 205, 206, 207, 210, 211, 213, 215, 222, 225],
  211: [211, 213, 215, 222],
  213: [211, 213, 222],
  215: [207, 211, 213, 215, 222],
  222: [211, 213, 215, 222],
  225: [205, 206, 207, 211, 213, 215, 222, 225],
};

/** Ships a ship find can bring with this fleet (a finder of each in the fleet), by id. */
export function findableShips(fleet: Fleet, finders: Finders = DEFAULT_FINDERS): readonly number[] {
  return Object.entries(finders)
    .filter(([, list]) => list.some((id) => (fleet[id] ?? 0) > 0))
    .map(([id]) => Number(id))
    .sort((a, b) => a - b);
}

/** Ships that find others: every finder of the settings, by id. */
export const finderShips = (finders: Finders = DEFAULT_FINDERS): number[] => [...new Set(Object.values(finders).flat())].sort((a, b) => a - b);

/**
 * The ship of the fleet that widens the findable ships most (alone it finds the most kinds); the probe without any
 * finder.
 */
export function leadShip(fleet: Fleet, finders: Finders = DEFAULT_FINDERS): number {
  let lead = 210;
  let most = -1;
  for (const id of finderShips(finders)) {
    if (!((fleet[id] ?? 0) > 0)) continue;
    const n = findableShips({ [id]: 1 }, finders).length;
    if (n > most || (n === most && id > lead)) {
      lead = id;
      most = n;
    }
  }
  return lead;
}

/** Ships that raise the findable ships, in the classic order (smallest first), with the heavy cruiser. */
export const LEAD_SHIPS: readonly number[] = [210, 202, 204, 203, 205, 206, 207, 215, 222, 211, 213];
