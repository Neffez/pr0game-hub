/**
 * Expedition planner of the hub (tab "Planner" on the expeditions page). The wave itself (start bodies, target system,
 * the optimizer's job, the calculator link) is `wave.ts` of `@pr0hub/expedition`, shared with the plan API; here the
 * hub's API answers become its input.
 */
import { DEFAULT_RATES, type FleetLine, type WaveData, type WaveJob } from '@pr0hub/expedition';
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

/** Job of the planner worker: the wave's job, its id and the universe's unit overrides. */
export interface PlanJob extends WaveJob {
  id: number;
  units: object;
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
