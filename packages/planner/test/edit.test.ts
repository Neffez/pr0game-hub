import { describe, expect, it } from 'vitest';
import { doneStateOf, insertSteps, moveUnits, targetsOf, validateBuildOrder, type BuildOrder, type HubPlanet, type HubState } from '../src/index.js';

const HOME = '1:100:8:planet';
const COLONY = '1:120:4:planet';
const planet = (key: string, values: Record<string, number>, queue: HubPlanet['planet']['queue'] = []): HubPlanet => {
  const [g, s, p] = key.split(':').map(Number);
  return {
    key, name: key, coords: { g, s, p }, type: 'planet', temp: 50, arrivals: [],
    planet: { type: 'planet', values, resources: { 901: 0, 902: 0, 903: 0 }, perHour: {}, time: 0, queue },
  };
};
const hub: HubState = {
  planets: [planet(HOME, { 1: 10, 2: 8, 202: 3 }, [{ id: 1, level: 11, destroy: false, end: null } as never]), planet(COLONY, { 1: 4 })],
  research: { 113: 3 }, researchQueue: [{ id: 113, level: 4, end: null }], buildingSpeed: 2500, researchSpeed: 2500, shipyardSpeed: 2500,
  resourceSpeed: 2500, universityFactor: 8, catchUp: 0, storageFactor: 1,
};
let n = 0;
const id = () => `n${n++}`;

describe('insertSteps', () => {
  it('starts a new element from the hub level with its queue', () => {
    const order: BuildOrder = { base: { planets: {}, research: {} }, planets: {} };
    const out = insertSteps(order, HOME, [{ kind: 'building', element: 1 }, { kind: 'building', element: 1 }, { kind: 'research', element: 113 }, { kind: 'ship', element: 202, count: 5 }], 0, hub, id);
    expect(out.base).toEqual({ planets: { [HOME]: { 1: 11, 202: 3 } }, research: { 113: 4 } });
    const targets = targetsOf(out);
    expect(out.planets[HOME].map((s) => targets.get(s.id))).toEqual([12, 13, 5, 8]);
    expect('order' in validateBuildOrder(out)).toBe(true);
  });

  it('keeps the base of elements with steps ahead of the hub and inserts at the position', () => {
    const order: BuildOrder = {
      base: { planets: { [HOME]: { 1: 15 } }, research: { 113: 6 } },
      planets: {
        [HOME]: [{ id: 'a', kind: 'building', element: 1 }, { id: 'b', kind: 'building', element: 2 }],
        [COLONY]: [{ id: 'r', kind: 'research', element: 113 }],
      },
    };
    const out = insertSteps(order, HOME, [{ kind: 'building', element: 1 }, { kind: 'research', element: 113 }], 1, hub, id);
    expect(out.base.planets[HOME]).toEqual({ 1: 15 });
    expect(out.base.research).toEqual({ 113: 6 });
    expect(out.planets[HOME].map((s) => s.id)).toEqual(['a', expect.any(String), expect.any(String), 'b']);
    const targets = targetsOf(out);
    expect(out.planets[HOME].slice(0, 2).map((s) => targets.get(s.id))).toEqual([16, 17]);
    // the original is unchanged
    expect(order.planets[HOME]).toHaveLength(2);
  });

  it('levels reached without the build order: the new step is the next level by the hub', () => {
    // energy technology 1 and metal mine 6 in the list, the hub has researched 4 (queue) and built 11 (queue)
    const order: BuildOrder = {
      base: { planets: { [HOME]: { 1: 5 } }, research: { 113: 0 } },
      planets: { [HOME]: [{ id: 'a', kind: 'building', element: 1 }, { id: 'r', kind: 'research', element: 113 }] },
    };
    const before = structuredClone(order);
    const out = insertSteps(order, HOME, [{ kind: 'research', element: 113 }, { kind: 'research', element: 113 }, { kind: 'building', element: 1 }], 99, hub, id);
    const targets = targetsOf(out);
    expect(out.planets[HOME].map((s) => targets.get(s.id))).toEqual([11, 4, 5, 6, 12]);
    expect(order).toEqual(before);
  });

  it('units on the planet the earlier steps do not account for: the new step is that many more than there are', () => {
    // two light fighters built through the list (done) from a base of 0, the planet has 3 (more built or a base
    // from an old file): one more is the 4th, not already reached
    const order: BuildOrder = {
      base: { planets: { [HOME]: { 202: 0 } }, research: {} },
      planets: { [HOME]: [{ id: 'a', kind: 'ship', element: 202, count: 2, done: true }] },
    };
    const out = insertSteps(order, HOME, [{ kind: 'ship', element: 202, count: 1 }, { kind: 'ship', element: 202, count: 2 }], 99, hub, id);
    const targets = targetsOf(out);
    expect(out.planets[HOME].map((s) => targets.get(s.id))).toEqual([3, 4, 6]);
    // a list already ahead of the planet keeps its base
    const ahead = insertSteps({ ...order, base: { planets: { [HOME]: { 202: 5 } }, research: {} } }, HOME, [{ kind: 'ship', element: 202, count: 1 }], 99, hub, id);
    expect(ahead.base.planets[HOME]).toEqual({ 202: 5 });
  });

  it('appends past the end and leaves planned planets on their base', () => {
    const key = '0:0:2:planet';
    const order: BuildOrder = { base: { planets: { [key]: { 1: 1 } }, research: {} }, planets: { [key]: [{ id: 'a', kind: 'building', element: 2 }] } };
    const out = insertSteps(order, key, [{ kind: 'building', element: 1 }], 99, hub, id);
    expect(out.base.planets[key]).toEqual({ 1: 1 });
    expect(out.planets[key].map((s) => s.kind === 'building' && s.element)).toEqual([2, 1]);
  });
});

describe('units in flight and stationed elsewhere', () => {
  it('counts own ships in flight as on the planet', () => {
    const away: HubState = { ...hub, planets: [{ ...hub.planets[0], planet: { ...hub.planets[0].planet, values: { 202: 0 }, away: { 202: 3 } } }] };
    const order: BuildOrder = { base: { planets: {}, research: {} }, planets: {} };
    const out = insertSteps(order, HOME, [{ kind: 'ship', element: 202, count: 1 }], 0, away, id);
    expect(out.base.planets[HOME]).toEqual({ 202: 3 });
    const step = out.planets[HOME][0];
    expect(doneStateOf(step, targetsOf(out).get(step.id), HOME, away)).toBe('open');
    expect(doneStateOf(step, 3, HOME, away)).toBe('done');
  });

  it('moves the base with a landed deployment once, only where the element has steps, below 0 when done units left', () => {
    const order: BuildOrder = {
      base: { planets: { [HOME]: { 207: 7 }, [COLONY]: { 207: 0 } }, research: {} },
      planets: {
        [HOME]: [{ id: 'd', kind: 'ship', element: 207, count: 1, done: true }, { id: 'a', kind: 'ship', element: 207, count: 1 }],
        [COLONY]: [{ id: 'b', kind: 'ship', element: 207, count: 2 }],
      },
    };
    const move = { from: HOME, to: COLONY, at: 1000, ships: { 207: 8, 202: 5 } };
    const out = moveUnits(order, [move], 0)!;
    expect(out.base.planets).toEqual({ [HOME]: { 207: -1 }, [COLONY]: { 207: 8 } });
    expect(out.moved).toEqual([{ from: HOME, to: COLONY, at: 1000 }]);
    const targets = targetsOf(out);
    expect([targets.get('a'), targets.get('b')]).toEqual([1, 10]);
    expect('order' in validateBuildOrder(out)).toBe(true);
    // the same flight again (arrival a few seconds off in another list) is not applied twice
    expect(moveUnits(out, [{ ...move, at: 1003 }], 0)).toBeNull();
    // applied moves older than the history are dropped when a new one comes
    const next = moveUnits(out, [{ ...move, at: 5000 }], 2000)!;
    expect(next.moved).toEqual([{ from: HOME, to: COLONY, at: 5000 }]);
  });

  it('allows a base below 0 only for ships and defense', () => {
    const order = (levels: Record<string, number>): BuildOrder => ({ base: { planets: { [HOME]: levels }, research: {} }, planets: { [HOME]: [] } });
    expect('order' in validateBuildOrder(order({ 207: -3 }))).toBe(true);
    expect('error' in validateBuildOrder(order({ 1: -1 }))).toBe(true);
  });
});
