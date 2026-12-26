/**
 * Expedition planner of the hub (tab "Planner" on the expeditions page). The wave itself (start bodies, target system,
 * the optimizer's job, the calculator link) is `wave.ts` of `@pr0hub/expedition`, shared with the plan API; here the
 * hub's API answers become its input.
 */
import { DEFAULT_RATES, fleetValue, type Candidate, type Fleet, type FleetLine, type Rates, type WaveData, type WaveJob } from '@pr0hub/expedition';
import type { DeckCard } from '@pr0hub/core/deck';
import type { UniverseSettings } from '@pr0hub/core/universe';
import type { UnitCatalog } from '@pr0hub/core/units';
import type { ApiResponse, Deck, Expeditions, Imperium, Stats } from './apiTypes';

export {
  addFleet,
  DEFAULT_WAVE as DEFAULT_PLAN,
  escortShips,
  EXPEDITION_MISSION,
  expeditionLimit,
  expoCalcLink,
  FREE_TRAFFIC,
  groupTraffic,
  pickTarget,
  pointsOf,
  startBodies,
  type WaveSettings as PlanSettings,
} from '@pr0hub/expedition';

/**
 * Job of the planner worker: the wave's job, its id and the universe's unit overrides; with planned ships also the job
 * of the same wave without them (null: too few ships without them).
 */
export interface PlanJob extends WaveJob {
  id: number;
  units: object;
  baseline: WaveJob | null;
}

/** Expeditions of the wave that can fly with this fleet. */
export const sendsOf = (fleet: Fleet, ships: Fleet, wave: number) =>
  Math.min(wave, ...Object.entries(fleet).filter(([, n]) => n > 0).map(([id, n]) => Math.floor((ships[id] ?? 0) / n)));

export interface PlannedGain {
  /** ships the wave needs beyond the ones at hand, and their build costs in DSE */
  build: Fleet;
  cost: number;
  /** DSE per hour the wave brings more than the best one without the planned ships */
  perHour: number;
  /** flight hours and expeditions until the gain has paid the build costs; null when it never does */
  hours: number | null;
  expeditions: number | null;
}

/** What building the planned ships brings: a fleet of the wave with them against the best one without them. */
export function plannedGain(o: {
  best: Candidate;
  baseline: Candidate | null;
  stock: Fleet;
  ships: Fleet;
  wave: number;
  rates: Rates;
  units: UnitCatalog;
}): PlannedGain {
  const sends = sendsOf(o.best.fleet, o.ships, o.wave);
  const build: Fleet = {};
  for (const [id, n] of Object.entries(o.best.fleet)) {
    const missing = n * sends - (o.stock[id] ?? 0);
    if (missing > 0) build[id] = missing;
  }
  const cost = fleetValue(build, o.rates, o.units);
  const before = o.baseline ? o.baseline.evaluation.perHour * sendsOf(o.baseline.fleet, o.stock, o.wave) : 0;
  const perHour = o.best.evaluation.perHour * sends - before;
  const hours = perHour > 0 ? cost / perHour : null;
  return { build, cost, perHour, hours, expeditions: hours == null ? null : Math.ceil((hours / o.best.evaluation.hours) * sends) };
}

/** First player of the synced statistics. */
export function firstPlayer(stats: Stats | null): { points: number; name: string } | null {
  const first = stats?.rows.find((r) => r.rank === 1);
  return first ? { points: first.points, name: first.name } : null;
}

export interface PlanSources {
  imperium: Imperium | null;
  stats: Stats | null;
  deck: Deck | null;
  expeditions: Expeditions | null;
  slots: ApiResponse<'/api/{uni}/fleets/slots'>['slots'];
  universe: UniverseSettings;
  fullDeck: readonly DeckCard[];
  rate: { m: number; k: number } | null;
  units: UnitCatalog;
  now: number;
}

/** The wave's input from the hub's API answers. */
export function waveData(s: PlanSources): WaveData {
  const empire = s.imperium?.empire;
  return {
    empire: empire ? { time: empire.time, planets: empire.data.planets, research: empire.data.research } : null,
    fleets: (s.imperium?.fleets?.data ?? []) as FleetLine[],
    syncedTop: firstPlayer(s.stats)?.points ?? null,
    deck: s.deck ? { cards: s.deck.state.cards, remainingTotal: s.deck.state.remainingTotal } : null,
    fullDeck: s.fullDeck,
    // the list holds at most 300 expeditions: enough for one group's last 24 hours
    expeditions: s.expeditions?.list ?? [],
    slots: s.slots ? { used: s.slots.expeditions.used, max: s.slots.expeditions.max } : null,
    universe: s.universe,
    rates: s.rate ? { metal: s.rate.m, crystal: s.rate.k } : DEFAULT_RATES,
    units: s.units,
    now: s.now,
  };
}
