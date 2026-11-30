import { insertSteps, levelsAfterQueue, researchAfterQueue, type InsertHub, type NewStep as PlannerStep } from '@pr0hub/planner';
import { uniApi } from './api';
import type { BuildOrderAnswer } from './apiTypes';
import { changeBuildOrder } from './buildOrderApi';

/** A step for the build order: +1 level of a building or research, or `count` ships or defense units. */
export interface NewStep {
  kind: 'building' | 'research' | 'ship';
  element: number;
  count?: number;
}

/** The parts of the hub state the steps are counted from (levels and units now, queues included). */
export type AddHub = Pick<InsertHub, 'planets' | 'research'> & { researchQueue?: { id: number; level: number }[] };

/**
 * Puts steps into the viewer's build order for the planet `key`: after the steps checked off (next in line), or starts a
 * build order when there is none. The steps count from the hub's levels and units now like steps added in the build
 * order itself (`insertSteps`): 1 ship more is one more than the planet has, not the first of the list. `source`
 * marks who started it (`meta.source`). Changed elsewhere in between, the steps go into the build order as it is then.
 */
export async function addToBuildOrder(uni: string, key: string, steps: NewStep[], hub: AddHub, source: string): Promise<void> {
  const stamp = Date.now().toString(36);
  let n = 0;
  const newId = () => `${source.slice(0, 3)}-${stamp}-${n++}`;
  const state = { ...hub, researchQueue: (hub.researchQueue ?? []).map((q) => ({ end: null, ...q })) };
  const { buildOrder } = await uniApi<BuildOrderAnswer>(uni, '/build-order');
  await changeBuildOrder(uni, buildOrder, (from) => {
    n = 0;
    if (!from) {
      const planets = Object.fromEntries(hub.planets.map((p) => [p.key, levelsAfterQueue(p.planet)]));
      const order = insertSteps({ base: { planets, research: researchAfterQueue(state) }, planets: {} }, key, steps as PlannerStep[], 0, state, newId);
      return { method: 'PUT', body: { order, meta: { source } } };
    }
    const list = from.order.planets[key] ?? [];
    let at = 0;
    while (at < list.length && list[at].done) at++;
    const order = insertSteps(from.order, key, steps as PlannerStep[], at, state, newId);
    return { method: 'PATCH', body: { planets: order.planets, base: order.base } };
  });
}
