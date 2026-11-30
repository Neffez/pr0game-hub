import { levelsAfterQueue, researchAfterQueue, targetsOf, type HubState } from './hub.js';
import type { Base, BuildOrder, Step } from './types.js';

/** A step added by hand: +1 level of a building or research, `count` units of a ship or defense. */
export type NewStep = Pick<Step, 'kind' | 'element' | 'count'> & { kind: 'building' | 'research' | 'ship' | 'defense'; element: number };

/** What `insertSteps` reads of the hub: the planets' levels and queues, the research and its queue. */
export type InsertHub = Pick<HubState, 'researchQueue' | 'research'> & { planets: { key: string; planet: Parameters<typeof levelsAfterQueue>[0] }[] };

/**
 * Inserts steps into a planet's list at `at` (index, clamped; past the end appends). Steps are "+1 level", so an
 * element the build order has no step of yet (on this planet; research in the whole order) starts from the hub's
 * level now (queues included) instead of the base: a base of 0 or an old file level would make the new step a level
 * that is long built. Elements that already have steps keep their base, unless the hub is already past the level (unit
 * count) the list has before the first new step (built or researched without the build order, units the earlier steps
 * do not account for): then the base goes up so that step starts at the hub's level, `count` units more than there are
 * now. Planets the hub does not know (planned planets) keep their base. `newId` gives the step ids.
 */
export function insertSteps(
  order: BuildOrder, key: string, add: NewStep[], at: number, hub: InsertHub, newId: () => string,
): BuildOrder {
  const list = order.planets[key] ?? [];
  const pos = Math.max(0, Math.min(Math.floor(at), list.length));
  const steps: Step[] = add.map((s) => {
    const step: Step = { id: newId(), kind: s.kind, element: s.element };
    if (s.kind === 'ship' || s.kind === 'defense') step.count = Math.max(1, Math.floor(s.count ?? 1));
    return step;
  });
  const base: Base = { planets: { ...order.base.planets }, research: { ...order.base.research } };
  const planet = hub.planets.find((p) => p.key === key);
  const hasStep = (s: NewStep) =>
    s.kind === 'research'
      ? Object.values(order.planets).some((l) => l.some((x) => x.kind === 'research' && x.element === s.element))
      : list.some((x) => x.kind === s.kind && x.element === s.element);
  const hubLevel = (s: NewStep) => (s.kind === 'research' ? (researchAfterQueue(hub)[s.element] ?? 0) : planet ? (levelsAfterQueue(planet.planet)[s.element] ?? 0) : null);
  for (const s of add) {
    if (hasStep(s)) continue;
    if (s.kind === 'research') base.research[s.element] = hubLevel(s)!;
    else if (planet) base.planets[key] = { ...base.planets[key], [s.element]: hubLevel(s)! };
  }
  const out = { ...order, base, planets: { ...order.planets, [key]: [...list.slice(0, pos), ...steps, ...list.slice(pos)] } };
  // levels or units reached without the build order (built or researched by hand, units on the planet the earlier
  // steps do not account for): the first new step starts at the hub's level, so the base of the element goes up and
  // its other steps move up with it (those before stay reached)
  const targets = targetsOf(out);
  for (const [i, s] of add.entries()) {
    if (add.slice(0, i).some((x) => x.kind === s.kind && x.element === s.element)) continue;
    const level = hubLevel(s);
    const target = targets.get(steps[i].id);
    if (level == null || target == null) continue;
    // the level (unit count) the list has before the step
    const before = target - (steps[i].count ?? 1);
    if (before >= level) continue;
    if (s.kind === 'research') base.research[s.element] = (base.research[s.element] ?? 0) + level - before;
    else base.planets[key] = { ...base.planets[key], [s.element]: (base.planets[key]?.[s.element] ?? 0) + level - before };
  }
  return out;
}
