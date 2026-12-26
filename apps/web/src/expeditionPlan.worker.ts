import init, { wasm_fight_battle_rounds } from '@pr0hub/battle/wasm';
import wasmUrl from '@pr0hub/battle/wasm/battlerust_bg.wasm?url';
import { runWave, type Candidate, type WaveResult } from '@pr0hub/expedition';
import { unitCatalog, type UnitOverrides } from '@pr0hub/core/units';
import type { PlanJob } from './expeditionPlan';

/**
 * Expedition planner in the browser: `runWave` of `@pr0hub/expedition` on the job of the page, the best few fleets
 * refined with battles on the Battlerust engine. Without the engine the fleets are ranked without battles. The page
 * terminates the worker to cancel it.
 */
export interface PlanResult extends WaveResult {
  id: number;
  /** best fleet of the wave without the planned ships (null: none planned or too few ships) */
  baseline?: Candidate | null;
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
    const fight = battles ? wasm_fight_battle_rounds : null;
    const result = runWave(job, units, fight);
    const baseline = job.baseline ? (runWave(job.baseline, units, fight).candidates[0] ?? null) : null;
    scope.postMessage({ id: job.id, ...result, baseline });
  } catch (err) {
    scope.postMessage({ id: job.id, candidates: [], cargoNeeded: 0, battles: false, error: String((err as Error)?.message ?? err) });
  }
};
