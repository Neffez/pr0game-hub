import init, { wasm_fight_battle_rounds } from '@pr0hub/battle/wasm';
import wasmUrl from '@pr0hub/battle/wasm/battlerust_bg.wasm?url';
import { combatOutcomes, evaluate, expeditionTrip, nightTrip, optimizeFleet, type Candidate, type Fleet } from '@pr0hub/expedition';
import { unitCatalog, type UnitOverrides } from '@pr0hub/core/units';
import type { PlanJob } from './expeditionPlan';

/**
 * Expedition planner in the browser: the optimizer of `@pr0hub/expedition` on the ships of one expedition, the best
 * few fleets refined with battles against pirates and aliens on the Battlerust engine. Without the engine the fleets
 * are ranked without battles (`combatKnown` false). The page terminates the worker to cancel it.
 */
export interface PlanResult {
  id: number;
  candidates: Candidate[];
  cargoNeeded: number;
  battles: boolean;
  error?: string;
}

const scope = self as unknown as { onmessage: ((e: MessageEvent<PlanJob>) => void) | null; postMessage(m: PlanResult): void };
const engine = init({ module_or_path: wasmUrl }).then(
  () => true,
  () => false,
);

scope.onmessage = async (e) => {
  const job = e.data;
  try {
    const battles = await engine;
    const units = unitCatalog(job.units as UnitOverrides);
    const settings = { ...job.settings, units };
    const trip = (fleet: Fleet) => (job.night ? nightTrip(fleet, { ...job.trip, units }, job.night) : expeditionTrip(fleet, { ...job.trip, units }));
    const fights = (fleet: Fleet) =>
      combatOutcomes(wasm_fight_battle_rounds, fleet, job.research, { runs: job.runs, rates: job.settings.rates!, units, bigShields: job.bigShields });
    const result = optimizeFleet({
      available: job.available,
      goal: job.goal,
      cargo: job.cargo,
      probe: job.probe,
      lead: job.lead,
      fillers: job.fillers,
      rates: job.settings.rates!,
      units,
      keep: 6,
      evaluate: (fleet) => evaluate(fleet, settings, trip(fleet)),
      refine: battles ? (fleet) => evaluate(fleet, settings, trip(fleet), fights(fleet)) : undefined,
    });
    scope.postMessage({ id: job.id, candidates: result.candidates.slice(0, 6), cargoNeeded: result.cargoNeeded, battles });
  } catch (err) {
    scope.postMessage({ id: job.id, candidates: [], cargoNeeded: 0, battles: false, error: String((err as Error)?.message ?? err) });
  }
};
