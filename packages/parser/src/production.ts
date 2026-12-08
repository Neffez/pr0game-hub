/**
 * Resource production of a planet like the game's `ResourceUpdate::ReBuildCache` with the formulas of the `vars`
 * table: mines, solar and fusion power plant, solar satellites, the energy factor when energy is short, the mining
 * research (131-133, +2 % per level), the resource multiplier and the basic income. The hub otherwise takes production
 * from synced pages; this is for planning levels that are not built yet (build orders).
 */

import { STORAGE, storageCapacity } from './tech.js';

export const METAL_MINE = 1;
export const CRYSTAL_MINE = 2;
export const DEUTERIUM_SYNTHESIZER = 3;
export const SOLAR_PLANT = 4;
export const FUSION_REACTOR = 12;
export const SOLAR_SATELLITE = 212;
export const ENERGY_TECH = 113;

/** Elements with a production setting on the game's resources page. */
export const PRODUCERS = [METAL_MINE, CRYSTAL_MINE, DEUTERIUM_SYNTHESIZER, SOLAR_PLANT, FUSION_REACTOR, SOLAR_SATELLITE];

/** Game defaults of `metal_basic_income`, `crystal_basic_income`, `deuterium_basic_income` (per hour at 1x). */
export const BASIC_INCOME: Record<number, number> = { 901: 20, 902: 10, 903: 0 };

export interface ProductionInput {
  /** building levels and the number of solar satellites (212) */
  levels: Record<string, number>;
  /** research levels of the account (113 energy, 131-133 mining) */
  research: Record<string, number>;
  /** max temperature of the planet */
  temp: number;
  /** production setting per producer, 0 … 1 (game: 0 … 10 × 10 %); default 1 */
  factors?: Record<string, number>;
  /** resource multiplier as a factor (game `resource_multiplier` / 2500) */
  resourceSpeed: number;
  /** game `energy_multiplier`, default 1 */
  energySpeed?: number;
  /**
   * Energy produced when it is known (e.g. a spy report shows it): replaces the formula's power plants and
   * satellites, whose energy depends on the temperature and the satellite count.
   */
  energy?: number;
  basicIncome?: Record<number, number>;
  /**
   * Production bonus of the planet in percent per resource (901-903; the game's `*_bonus_percent` of the position with
   * `planet_ressource_bonus`): it raises the mines like the game's `ReBuildCache`, not the basic income.
   */
  bonus?: Record<number, number>;
}

export interface Production {
  /** metal, crystal, deuterium per hour (basic income included) */
  901: number;
  902: number;
  903: number;
  /** energy produced and used (positive), like the game's resource bar */
  energy: number;
  energyUsed: number;
}

/** Production per hour of a planet. */
export function productionOf(i: ProductionInput): Production {
  const lvl = (id: number) => i.levels[id] ?? 0;
  const f = (id: number) => i.factors?.[id] ?? 1;
  const tech = (id: number) => i.research[id] ?? 0;
  const grow = (base: number, l: number) => base * l * Math.pow(1.1, l);

  const plus = { 901: 0, 902: 0, 903: 0, 911: 0 };
  const minus = { 901: 0, 902: 0, 903: 0, 911: 0 };
  const m = lvl(METAL_MINE);
  plus[901] += grow(30, m) * f(METAL_MINE);
  minus[911] += grow(10, m) * f(METAL_MINE);
  const c = lvl(CRYSTAL_MINE);
  plus[902] += grow(20, c) * f(CRYSTAL_MINE);
  minus[911] += grow(10, c) * f(CRYSTAL_MINE);
  const d = lvl(DEUTERIUM_SYNTHESIZER);
  plus[903] += Math.floor(grow(10, d) * (1.44 - 0.004 * i.temp)) * f(DEUTERIUM_SYNTHESIZER);
  minus[911] += grow(20, d) * f(DEUTERIUM_SYNTHESIZER);
  plus[911] += grow(20, lvl(SOLAR_PLANT)) * f(SOLAR_PLANT);
  const fu = lvl(FUSION_REACTOR);
  minus[903] += grow(10, fu) * f(FUSION_REACTOR);
  plus[911] += 30 * fu * Math.pow(1.05 + tech(ENERGY_TECH) * 0.01, fu) * f(FUSION_REACTOR);
  plus[911] += ((i.temp + 160) / 6) * f(SOLAR_SATELLITE) * lvl(SOLAR_SATELLITE);

  const es = i.energySpeed ?? 1;
  const energy = i.energy ?? Math.round(plus[911] * es);
  const energyUsed = minus[911] * es;
  const income = i.basicIncome ?? BASIC_INCOME;
  const out: Production = { 901: 0, 902: 0, 903: 0, energy, energyUsed };
  const level = energyUsed === 0 ? 0 : Math.min(1, energy / energyUsed);
  ([901, 902, 903] as const).forEach((r, k) => {
    const bonus = 1 + (i.bonus?.[r] ?? 0) / 100;
    const mine = energyUsed === 0 ? 0 : (plus[r] * bonus * (1 + 0.02 * tech(131 + k)) * level - minus[r]) * i.resourceSpeed;
    out[r] = mine + (income[r] ?? 0) * i.resourceSpeed;
  });
  return out;
}

/**
 * Factor per resource between the production a synced page showed and the formula for the same levels: it carries
 * what the hub does not know (production settings, planet bonus) over to planned levels. 1 when either is 0.
 */
export function calibrate(synced: Record<string, number>, formula: Production): Record<number, number> {
  const out: Record<number, number> = {};
  for (const r of [901, 902, 903] as const) {
    const s = synced[r];
    const p = formula[r];
    out[r] = s != null && p > 0 && s > 0 ? s / p : 1;
  }
  return out;
}

/**
 * Max temperature range per position as the game's default `planet_data` (install.sql): a new colony gets a random
 * max temperature within it, the min temperature is 40 °C lower.
 */
export const POSITION_TEMP: Record<number, readonly [number, number]> = {
  1: [220, 260], 2: [170, 210], 3: [120, 160], 4: [70, 110], 5: [60, 100], 6: [50, 90], 7: [40, 80], 8: [30, 70],
  9: [20, 60], 10: [10, 50], 11: [0, 40], 12: [-10, 30], 13: [-50, -10], 14: [-90, -50], 15: [-130, -90],
};

/** Max temperature of a planet when nothing better is known (the game's `initial_temp` config default). */
export const INITIAL_TEMP = 50;

/** Expected max temperature of a planet at `position` (the middle of its range; unknown positions count as 8). */
export function positionTemp(position: number): number {
  const [min, max] = POSITION_TEMP[position] ?? POSITION_TEMP[8];
  return Math.floor((min + max) / 2);
}

export interface ProjectionInput {
  /** metal, crystal, deuterium seen (e.g. in a spy report) */
  resources: Record<number, number>;
  /** building levels and the number of solar satellites (212) */
  levels: Record<string, number>;
  /** research levels (113 energy, 131-133 mining); unknown = 0 */
  research?: Record<string, number>;
  /** max temperature; `positionTemp` when unknown */
  temp: number;
  /** resource multiplier as a factor (game `resource_multiplier` / 2500) */
  resourceSpeed: number;
  /** storage capacity factor of the universe (game `storage_multiplier`), default 1 */
  storageFactor?: number;
  /** hours since the resources were seen */
  hours: number;
  /** production setting per producer, 0 … 1; default 1 (inactive players rarely change it) */
  factors?: Record<string, number>;
}

export interface Projection {
  /** expected metal, crystal, deuterium after `hours` */
  resources: Record<901 | 902 | 903, number>;
  /** production per hour used */
  perHour: Record<901 | 902 | 903, number>;
  /** storage capacity per resource */
  capacity: Record<901 | 902 | 903, number>;
  /** the storage is full (production stopped) */
  full: Record<901 | 902 | 903, boolean>;
}

/**
 * Resources of a planet some hours after they were seen, like the game's `ResourceUpdate`: production per hour from
 * the levels, which stops at the storage capacity; resources already above it (loot, transports) stay.
 */
export function projectResources(i: ProjectionInput): Projection {
  const prod = productionOf({ levels: i.levels, research: i.research ?? {}, temp: i.temp, factors: i.factors, resourceSpeed: i.resourceSpeed });
  const hours = Math.max(0, i.hours);
  const out: Projection = { resources: { 901: 0, 902: 0, 903: 0 }, perHour: { 901: 0, 902: 0, 903: 0 }, capacity: { 901: 0, 902: 0, 903: 0 }, full: { 901: false, 902: false, 903: false } };
  for (const r of [901, 902, 903] as const) {
    const seen = Math.max(0, i.resources[r] ?? 0);
    const capacity = storageCapacity(i.levels[STORAGE[r]] ?? 0, i.storageFactor ?? 1);
    const perHour = Math.max(0, prod[r]);
    out.perHour[r] = perHour;
    out.capacity[r] = capacity;
    out.resources[r] = seen >= capacity ? seen : Math.min(capacity, seen + perHour * hours);
    out.full[r] = out.resources[r] >= capacity;
  }
  return out;
}

/**
 * The universe's resource multiplier (as a factor) from synced production: per planet the metal per hour a page
 * showed against the formula at 1x for the same levels; the median of the planets, rounded to 0.01. Null without
 * a planet that tells (no production shown, no temperature, no metal mine, not enough energy for the known levels).
 */
export function deriveResourceSpeed(planets: { levels: Record<string, number>; research: Record<string, number>; temp?: number | null; perHour?: Record<number, number> }[]): number | null {
  const ratios: number[] = [];
  for (const p of planets) {
    const shown = p.perHour?.[901];
    if (shown == null || shown <= 0 || p.temp == null || !(p.levels[METAL_MINE] > 0)) continue;
    // the production settings are unknown here: only full production on every producer tells, and only with enough
    // energy (a page without the power plants would make the formula's mines produce nothing)
    const formula = productionOf({ levels: p.levels, research: p.research, temp: p.temp, resourceSpeed: 1 });
    if (formula.energyUsed > 0 && formula.energy >= formula.energyUsed && formula[901] > 0) ratios.push(shown / formula[901]);
  }
  if (!ratios.length) return null;
  ratios.sort((a, b) => a - b);
  const mid = ratios[Math.floor(ratios.length / 2)];
  return Math.round(mid * 100) / 100;
}

export interface FleetSaveInput {
  /**
   * metal, crystal, deuterium a spy report showed (the game shows them rounded down), and the energy produced (911)
   * when it shows it: then the production level uses that instead of the formula's power plants and satellites
   */
  resources: Record<number, number>;
  /** building levels and the number of solar satellites (212) */
  levels: Record<string, number>;
  /** research levels (113 energy, 131-133 mining); unknown = 0 */
  research?: Record<string, number>;
  /**
   * max temperature; `positionTemp` when unknown (only the energy of satellites and deuterium depend on it); with
   * satellites and the energy of the report the temperature that gives that energy is used instead
   */
  temp: number;
  /** resource multiplier as a factor (game `resource_multiplier` / 2500) */
  resourceSpeed: number;
  /** storage capacity factor of the universe, default 1 */
  storageFactor?: number;
  /** production bonus of the position in percent per resource (901-903) */
  bonus?: Record<number, number>;
}

/** Whole seconds before a report, earliest and latest, both included. */
export interface SecondsAgo {
  min: number;
  max: number;
}

export interface FleetSave {
  /** seconds before the report when metal and crystal were both at 0: the departure of a fleet that took them all */
  ago: SecondsAgo;
  /** per resource the seconds that fit it alone; null without production or with a full storage */
  byResource: Record<901 | 902 | 903, SecondsAgo | null>;
  /** deuterium fits the same second too; null when it cannot tell (no production, full storage) */
  deuterium: boolean | null;
  /** production per hour used */
  perHour: Record<901 | 902 | 903, number>;
}

/**
 * When a player last took all metal and crystal from a planet (a fleet save that loaded everything), from the
 * resources of a spy report and the production since: the game's `ShowFleetStep3Page` loads at most the whole units
 * on the planet, so less than 1 of each stays behind; `ResourceUpdate` then adds the production per second until the
 * spy report, which shows the amount rounded down. So for each resource the elapsed whole seconds `t` satisfy
 * `shown - 1 < t * perSecond < shown + 1`. When the seconds of metal and crystal overlap, both were emptied at the
 * same second, which a player rarely does by anything else. Null when they do not overlap or either cannot tell (no
 * production, storage full: production stopped).
 */
export function fleetSaveTime(i: FleetSaveInput): FleetSave | null {
  const reported = i.resources[911];
  const energy = reported != null && reported >= 0 ? reported : undefined;
  const temp = energy != null ? tempFromEnergy(i.levels, i.research ?? {}, energy, i.temp) : i.temp;
  const prod = productionOf({ levels: i.levels, research: i.research ?? {}, temp, resourceSpeed: i.resourceSpeed, bonus: i.bonus, energy });
  const byResource: FleetSave['byResource'] = { 901: null, 902: null, 903: null };
  const perHour: FleetSave['perHour'] = { 901: 0, 902: 0, 903: 0 };
  for (const r of [901, 902, 903] as const) {
    perHour[r] = prod[r];
    const shown = i.resources[r];
    const capacity = storageCapacity(i.levels[STORAGE[r]] ?? 0, i.storageFactor ?? 1);
    if (shown == null || shown < 0 || prod[r] <= 0 || shown + 1 >= capacity) continue;
    const perSecond = prod[r] / 3600;
    const min = Math.max(0, Math.floor((shown - 1) / perSecond) + 1);
    const max = Math.ceil((shown + 1) / perSecond) - 1;
    if (max >= min) byResource[r] = { min, max };
  }
  const m = byResource[901];
  const k = byResource[902];
  if (!m || !k) return null;
  const ago = { min: Math.max(m.min, k.min), max: Math.min(m.max, k.max) };
  if (ago.min > ago.max) return null;
  const d = byResource[903];
  return { ago, byResource, deuterium: d ? d.min <= ago.max && d.max >= ago.min : null, perHour };
}

/** lowest and highest max temperature a planet can get */
const TEMP_RANGE = [Math.min(...Object.values(POSITION_TEMP).map((r) => r[0])), Math.max(...Object.values(POSITION_TEMP).map((r) => r[1]))] as const;

/**
 * Max temperature of a planet from the energy produced that a spy report shows: the solar satellites give
 * `(temp + 160) / 6` each, the power plants do not depend on it. The whole degrees whose energy rounds to the shown
 * value within the game's range of max temperatures (`POSITION_TEMP`), the one nearest `guess` (several fit with
 * few satellites); `guess` without satellites or when none fits (e.g. another energy multiplier).
 */
export function tempFromEnergy(levels: Record<string, number>, research: Record<string, number>, energy: number, guess: number): number {
  const sats = levels[SOLAR_SATELLITE] ?? 0;
  if (sats <= 0) return guess;
  const energyAt = (temp: number) => productionOf({ levels, research, temp, resourceSpeed: 1 }).energy;
  const withoutSats = productionOf({ levels: { ...levels, [SOLAR_SATELLITE]: 0 }, research, temp: guess, resourceSpeed: 1 }).energy;
  const center = Math.round(((energy - withoutSats) * 6) / sats - 160);
  const spread = Math.ceil(6 / sats) + 1;
  let best: number | null = null;
  for (let t = center - spread; t <= center + spread; t++) {
    if (t < TEMP_RANGE[0] || t > TEMP_RANGE[1]) continue;
    if (energyAt(t) === energy && (best == null || Math.abs(t - guess) < Math.abs(best - guess))) best = t;
  }
  return best ?? guess;
}

/** What a spy report tells about the production of a planet at its time. */
export interface ProductionState {
  /** building levels */
  levels: Record<string, number>;
  research: Record<string, number>;
  /** energy produced, as the report shows it */
  energy: number;
  /** solar satellites; undefined when the report does not show the fleet */
  satellites?: number;
}

export interface ResourceDeviationInput {
  before: Record<number, number>;
  after: Record<number, number>;
  seconds: number;
  /** the planet at both reports; null for a moon (no production) */
  planet: { start: ProductionState; end: ProductionState; position: number; resourceSpeed: number; storageFactor?: number; bonus?: Record<number, number> } | null;
}

/** Lowest and highest max temperature the energy of a report allows; the range of the position without satellites. */
function tempRange(s: ProductionState, position: number): readonly [number, number] {
  const range = POSITION_TEMP[position] ?? TEMP_RANGE;
  if (!s.satellites) return range;
  const levels = { ...s.levels, [SOLAR_SATELLITE]: s.satellites };
  const fits: number[] = [];
  for (let t = TEMP_RANGE[0]; t <= TEMP_RANGE[1]; t++) {
    if (productionOf({ levels, research: s.research, temp: t, resourceSpeed: 1 }).energy === s.energy) fits.push(t);
  }
  return fits.length ? [fits[0], fits[fits.length - 1]] : range;
}

/**
 * How far the resources of a spy report lie outside what production alone makes of those of the report before:
 * positive when there is more (something arrived), negative when there is less (used), 0 within the range. At least
 * that much was moved. The range covers both reports' levels, research and energy (something may have been finished in between),
 * the temperatures possible, a fusion reactor turned down, storages that fill up and the rounding of amounts and times.
 */
export function resourceDeviation(i: ResourceDeviationInput): Record<901 | 902 | 903, number> {
  const lo = { 901: Infinity, 902: Infinity, 903: Infinity };
  const hi = { 901: -Infinity, 902: -Infinity, 903: -Infinity };
  const cover = (r: 901 | 902 | 903, perHour: number, capacity: number) => {
    const seen = i.before[r] ?? 0;
    const slack = 2 + Math.abs(perHour) / 1800; // two seconds
    const full = (n: number) => (perHour > 0 ? (seen >= capacity ? seen : Math.min(capacity, n)) : Math.max(0, n));
    const expected = full(seen + (perHour * i.seconds) / 3600);
    lo[r] = Math.min(lo[r], expected - slack);
    hi[r] = Math.max(hi[r], expected + slack);
  };
  const p = i.planet;
  if (!p) for (const r of [901, 902, 903] as const) cover(r, 0, 0);
  else {
    const states = [p.start, p.end];
    const temps = states.flatMap((s) => tempRange(s, p.position));
    for (const s of states) {
      for (const temp of temps) {
        for (const fusion of [0, 1]) {
          const prod = productionOf({
            levels: s.levels, research: s.research, temp, energy: s.energy, factors: { [FUSION_REACTOR]: fusion }, resourceSpeed: p.resourceSpeed, bonus: p.bonus,
          });
          for (const r of [901, 902, 903] as const) {
            for (const st of states) cover(r, prod[r], storageCapacity(st.levels[STORAGE[r]] ?? 0, p.storageFactor ?? 1));
          }
        }
      }
    }
  }
  const out = { 901: 0, 902: 0, 903: 0 };
  for (const r of [901, 902, 903] as const) {
    const n = i.after[r] ?? 0;
    if (n > hi[r]) out[r] = Math.max(1, Math.floor(n - hi[r]));
    else if (n < lo[r]) out[r] = -Math.max(1, Math.floor(lo[r] - n));
  }
  return out;
}

/** A fleet save seen by several reports: departure narrowed to what all of them allow. */
export interface MergedFleetSave<T> {
  key: string;
  /** earliest and latest second of the departure (epoch seconds) */
  from: number;
  to: number;
  /** the items behind it, in the order given */
  items: T[];
}

/**
 * Reports taken during the same fleet save point to the same departure, each within its own window of whole seconds
 * (the amounts are rounded down): windows with the same `key` (the planet) that overlap belong to one save, which
 * then left within their intersection. Groups keep the order of their first item.
 */
export function mergeFleetSaves<T extends { key: string; from: number; to: number }>(items: T[]): MergedFleetSave<T>[] {
  const out: MergedFleetSave<T>[] = [];
  for (const item of items) {
    const group = out.find((g) => g.key === item.key && g.from <= item.to && g.to >= item.from);
    if (group) {
      group.from = Math.max(group.from, item.from);
      group.to = Math.min(group.to, item.to);
      group.items.push(item);
    } else {
      out.push({ key: item.key, from: item.from, to: item.to, items: [item] });
    }
  }
  return out;
}
