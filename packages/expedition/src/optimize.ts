/**
 * The best expedition fleet out of the ships at hand. A fleet is one spy probe (shows the system's depletion), one
 * ship that raises the findable ships (never more than one combat ship), a cargo ship and a filler ship of
 * `FILLER_SHIPS`: their counts reach a points target (the
 * resource cap or the ship cap) and a cargo target (the largest metal find of a size). Every combination is evaluated;
 * the goal ranks them: most net DSE per hour, or the cheapest fleet that reaches the resource cap and the cargo
 * target.
 */
import { activeUnits, type UnitCatalog } from '@pr0hub/core/units';
import { expoPoints, fleetValue, LEAD_SHIPS, RESOURCE_FACTORS, resourcePoints, type Fleet, type Rates, type Size } from './caps.js';
import type { Evaluation } from './evaluate.js';

export type Goal = 'perHour' | 'cheapest';
/** Cargo for the largest metal find of a size; `auto`: whatever earns most (only with the goal `perHour`). */
export type CargoTarget = Size | 'auto';

/** The one escort ship: chosen by the optimizer or none (`auto`), always the best one (`best`), none, or this ship. */
export type LeadChoice = 'auto' | 'best' | 'none' | number;

export const PROBE = 210;
/**
 * Ships that fill the points and the cargo: transporters and light fighters. Combat ships fly as the one escort only
 * (one raises the findable ships; more would only be lost and are needed for raids).
 */
export const FILLER_SHIPS: readonly number[] = [202, 203, 204, 225];

/** The game refuses an expedition of spy probes only: a fleet needs another ship. */
export const sendable = (fleet: Fleet) => Object.entries(fleet).some(([id, n]) => n > 0 && Number(id) !== PROBE);

/** Combat ships that fly as the escort only: the findable-ship order from the heavy fighter on. */
export const ESCORT_SHIPS: readonly number[] = LEAD_SHIPS.slice(LEAD_SHIPS.indexOf(205));
export const isEscortShip = (id: number | string) => ESCORT_SHIPS.includes(Number(id));

/**
 * Whether the optimizer may use a ship: the member's choice (`use`, by id), else transporters, light fighters, the
 * probe and the escort ships yes, other ships (recyclers, colony ships, …) no.
 */
export const shipAllowed = (id: number | string, use: Record<string, boolean> = {}, units: UnitCatalog = activeUnits()) =>
  use[id] ?? (Number(id) === PROBE || FILLER_SHIPS.includes(Number(id)) || isEscortShip(id));

/**
 * The ships at hand and the fillers after the member's choice: excluded ships are left out; included ships that are no
 * escort fill points and cargo.
 */
export function applyShipChoice(available: Fleet, use: Record<string, boolean> = {}, units: UnitCatalog = activeUnits()): { available: Fleet; fillers: number[] } {
  const out: Fleet = {};
  const fillers: number[] = [];
  for (const [id, n] of Object.entries(available)) {
    if (n <= 0 || !shipAllowed(id, use, units)) continue;
    out[id] = n;
    if (Number(id) !== PROBE && !isEscortShip(id)) fillers.push(Number(id));
  }
  return { available: out, fillers };
}

export interface OptimizeOptions {
  /** ships at hand for this expedition */
  available: Fleet;
  goal: Goal;
  cargo: CargoTarget;
  /** ships that fill points and cargo (default `FILLER_SHIPS`); escort ships fly one at most anyway */
  fillers?: readonly number[];
  /** take one spy probe when there is one */
  probe: boolean;
  /** one ship raising the findable ships (`best` and a ship id: none when there is none at hand) */
  lead: LeadChoice;
  /** evaluation without battles (fast) */
  evaluate: (fleet: Fleet) => Evaluation;
  /** evaluation with battles, for the best few (goal perHour) and the result */
  refine?: (fleet: Fleet) => Evaluation;
  /** fleets refined with battles */
  keep?: number;
  rates: Rates;
  units?: UnitCatalog;
}

export interface Candidate {
  fleet: Fleet;
  evaluation: Evaluation;
  /** reaches the resource cap (or uses every ship with points) */
  meetsCap: boolean;
  /** cargo for the largest metal find of the target size */
  meetsCargo: boolean;
  /** the escort ship raising the findable ships, null without */
  lead: number | null;
}

export interface OptimizeResult {
  best: Candidate | null;
  /** ranked, best first */
  candidates: Candidate[];
  /** cargo needed for the target at the resource cap (0 with `auto`) */
  cargoNeeded: number;
}

const key = (fleet: Fleet) =>
  Object.entries(fleet)
    .filter(([, n]) => n > 0)
    .sort(([a], [b]) => Number(a) - Number(b))
    .map(([id, n]) => `${id}:${n}`)
    .join(',');

/** The ships at hand per expedition when `slots` expeditions are sent at once. */
export function perExpedition(available: Fleet, slots: number): Fleet {
  const n = Math.max(1, Math.floor(slots));
  const out: Fleet = {};
  for (const [id, amount] of Object.entries(available)) {
    const share = Math.floor(amount / n);
    if (share > 0) out[id] = share;
  }
  return out;
}

/** Ships that fly an expedition: ships with drives and points (no solar satellites). */
function flying(available: Fleet, units: UnitCatalog): number[] {
  return Object.entries(available)
    .filter(([id, n]) => n > 0 && Number(id) < 300 && units.drives[id] && expoPoints(id, units) > 0)
    .map(([id]) => Number(id));
}

const add = (fleet: Fleet, id: number, n: number) => {
  if (n > 0) fleet[id] = (fleet[id] ?? 0) + n;
};

/**
 * Counts of a cargo and a filler ship (at most what is left) that reach `points` and `cargo` on top of `base`: the
 * fewest cargo ships whose cargo, with the fillers needed for the points, is enough.
 */
function fill(base: Fleet, left: Fleet, cargoId: number, fillerId: number, points: number, cargo: number, units: UnitCatalog): Fleet {
  const pts = (id: number) => expoPoints(id, units);
  const cap = (id: number) => units.capacity[id] ?? 0;
  let basePoints = 0;
  let baseCargo = 0;
  for (const [id, n] of Object.entries(base)) {
    basePoints += n * pts(Number(id));
    baseCargo += n * cap(Number(id));
  }
  const needPoints = Math.max(0, points - basePoints);
  const needCargo = Math.max(0, cargo - baseCargo);
  const fleet: Fleet = { ...base };
  if (cargoId === fillerId) {
    const n = Math.max(Math.ceil(needPoints / pts(cargoId)), cap(cargoId) > 0 ? Math.ceil(needCargo / cap(cargoId)) : 0);
    add(fleet, cargoId, Math.min(n, left[cargoId] ?? 0));
    return fleet;
  }
  const fillers = (c: number) => Math.min(left[fillerId] ?? 0, Math.ceil(Math.max(0, needPoints - c * pts(cargoId)) / pts(fillerId)));
  let c = Math.min(left[cargoId] ?? 0, cap(cargoId) > 0 ? Math.ceil(needCargo / cap(cargoId)) : 0);
  // the fillers bring cargo too: fewer cargo ships may do
  while (c > 0 && (c - 1) * cap(cargoId) + fillers(c - 1) * cap(fillerId) >= needCargo) c--;
  add(fleet, cargoId, c);
  add(fleet, fillerId, fillers(c));
  return fleet;
}

/** Ranks the fleets that can be built from the ships at hand (see the file comment). */
export function optimizeFleet(options: OptimizeOptions): OptimizeResult {
  const units = options.units ?? activeUnits();
  const { available, goal, rates } = options;
  const cargoTarget: CargoTarget = goal === 'cheapest' && options.cargo === 'auto' ? 'Big' : options.cargo;
  const fillers = options.fillers ?? FILLER_SHIPS;
  const ids = flying(available, units).filter((id) => fillers.includes(id) && !isEscortShip(id) && id !== PROBE);
  const probe = options.probe && (available[PROBE] ?? 0) > 0;

  // escort: the ship raising the findable ships
  const leads: (number | null)[] = [];
  if (options.lead === 'none') leads.push(null);
  else if (typeof options.lead === 'number') leads.push((available[options.lead] ?? 0) > 0 ? options.lead : null);
  else {
    for (const id of ESCORT_SHIPS) if ((available[id] ?? 0) > 0) leads.push(id);
    if (options.lead === 'auto' || !leads.length) leads.unshift(null);
  }

  // probe the caps with an empty fleet's evaluation
  const caps = options.evaluate({}).caps;
  const pointTargets = goal === 'cheapest' ? [caps.resources] : [caps.resources, caps.ships];
  const sizes: Size[] = cargoTarget === 'auto' ? ['Big', 'Medium', 'Small'] : [cargoTarget];
  const cargoFor = (size: Size, points: number) => RESOURCE_FACTORS[size][1] * resourcePoints(points, caps.resources);

  // cargo ships: the most cargo per DSE (and the fastest of them); fillers: every flying ship
  const value = (id: number) => fleetValue({ [id]: 1 }, rates, units);
  const cargoIds = ids
    .filter((id) => (units.capacity[id] ?? 0) > 0)
    .sort((a, b) => (units.capacity[b] ?? 0) / value(b) - (units.capacity[a] ?? 0) / value(a))
    .slice(0, 4);

  const seen = new Map<string, Candidate>();
  const consider = (fleet: Fleet, lead: number | null, size: Size | null) => {
    const k = key(fleet);
    if (!k || seen.has(k) || !sendable(fleet)) return;
    const evaluation = options.evaluate(fleet);
    const allPointShips = ids.every((id) => (fleet[id] ?? 0) >= (available[id] ?? 0));
    seen.set(k, {
      fleet: evaluation.fleet,
      evaluation,
      meetsCap: evaluation.points >= caps.resources || allPointShips,
      meetsCargo: size ? evaluation.cargo >= cargoFor(size, evaluation.points) : true,
      lead,
    });
  };

  for (const lead of leads) {
    const base: Fleet = {};
    if (probe) add(base, PROBE, 1);
    if (lead != null) add(base, lead, 1);
    const left: Fleet = { ...available };
    for (const [id, n] of Object.entries(base)) left[id] -= n;
    for (const points of pointTargets) {
      for (const size of sizes) {
        const cargo = cargoFor(size, points);
        for (const c of cargoIds) for (const f of ids) consider(fill(base, left, c, f, points, cargo, units), lead, cargoTarget === 'auto' ? null : size);
      }
      if (cargoTarget === 'auto') for (const f of ids) consider(fill(base, left, f, f, points, 0, units), lead, null);
    }
    // without transporters or light fighters: the probe and the escort alone
    consider(base, lead, null);
  }

  let ranked = [...seen.values()];
  const cargoNeeded = cargoTarget === 'auto' ? 0 : cargoFor(cargoTarget, caps.resources);
  if (goal === 'perHour') {
    if (cargoTarget !== 'auto') ranked.sort((a, b) => Number(b.meetsCargo) - Number(a.meetsCargo) || b.evaluation.perHour - a.evaluation.perHour);
    else ranked.sort((a, b) => b.evaluation.perHour - a.evaluation.perHour);
    if (options.refine) {
      const top = ranked.slice(0, options.keep ?? 6).map((c) => ({ ...c, evaluation: options.refine!(c.fleet) }));
      top.sort((a, b) => Number(b.meetsCargo) - Number(a.meetsCargo) || b.evaluation.perHour - a.evaluation.perHour);
      ranked = [...top, ...ranked.slice(top.length)];
    }
  } else {
    // cheapest per escort that reaches the cap and the cargo; of the escorts the one earning most per hour
    const ok = (c: Candidate) => c.meetsCap && c.meetsCargo;
    // without enough ships: the most points within the cap, then the most cargo
    const reach = (c: Candidate) => Math.min(c.evaluation.points, caps.resources);
    ranked.sort(
      (a, b) =>
        Number(ok(b)) - Number(ok(a)) ||
        (ok(a) ? 0 : reach(b) - reach(a) || b.evaluation.cargo - a.evaluation.cargo) ||
        a.evaluation.value - b.evaluation.value ||
        a.evaluation.hours - b.evaluation.hours,
    );
    const perLead = new Map<number | null, Candidate>();
    for (const c of ranked) if (!perLead.has(c.lead)) perLead.set(c.lead, c);
    let heads = [...perLead.values()].map((c) => (options.refine ? { ...c, evaluation: options.refine(c.fleet) } : c));
    const anyOk = heads.some(ok);
    if (anyOk) heads = heads.filter(ok);
    heads.sort((a, b) => b.evaluation.perHour - a.evaluation.perHour);
    const headKeys = new Set(heads.map((c) => key(c.fleet)));
    ranked = [...heads, ...ranked.filter((c) => !headKeys.has(key(c.fleet)))];
  }
  return { best: ranked[0] ?? null, candidates: ranked, cargoNeeded };
}
