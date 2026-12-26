import { describe, expect, it } from 'vitest';
import { DEFAULT_DECK } from '@pr0hub/core/deck';
import { DEFAULT_UNITS } from '@pr0hub/core/units';
import {
  capTier,
  combatOutcomes,
  DEFAULT_RATES,
  depletionChance,
  drawShips,
  enemyFleet,
  enemyResearch,
  evaluate,
  expeditionTrip,
  expoPoints,
  findableShips,
  leadShip,
  fleetValue,
  optimizeFleet,
  nextDeck,
  applyShipChoice,
  sendable,
  nightTrip,
  perExpedition,
  resourceCap,
  resourceFind,
  returnSeconds,
  seeded,
  shipCap,
  shipFind,
  stayHours,
  steadyDepletion,
  waveDepletion,
  type Fleet,
  type Trip,
  prepareWave,
  runWave,
  wakeTime,
  type WaveData,
} from '../src/index.js';
import { UNIVERSE_DEFAULTS } from '@pr0hub/core/universe';
import { fight, hasEngine } from './wasm.js';

const TOP = 150_000_000;
const TRIP: Trip = { oneWay: 3600, stay: 3600, fuel: 0 };
const settings = { topPoints: TOP, rates: DEFAULT_RATES, units: DEFAULT_UNITS };

describe('caps', () => {
  it('follows calculateMaxFactor and the 2400 exception', () => {
    expect(shipCap(100_000_001)).toBe(12500);
    expect(shipCap(100_000_000)).toBe(10500);
    expect(shipCap(10_001)).toBe(1250);
    expect(resourceCap(10_001)).toBe(2400);
    expect(shipCap(10_000)).toBe(100);
    expect(resourceCap(10_000)).toBe(200);
    expect(resourceCap(TOP)).toBe(25000);
    expect(capTier(TOP).next).toBeNull();
    expect(capTier(2_000_000)).toEqual({ ships: 4500, resources: 9000, next: 5_000_000 });
  });

  it('counts (metal + crystal) × 5 / 1000 per ship', () => {
    expect([203, 204, 225, 207, 210].map((id) => expoPoints(id, DEFAULT_UNITS))).toEqual([60, 20, 50, 300, 5]);
  });

  it('finds a ship when the fleet holds one of its finders', () => {
    // the classic ladder: the largest ship finds up to one step higher
    expect(findableShips({ 210: 1 })).toEqual([202, 210]);
    expect(findableShips({ 202: 1 })).toEqual([202, 204, 210]);
    expect(findableShips({ 204: 1 })).toEqual([202, 203, 204, 210]);
    expect(findableShips({ 203: 1 })).toEqual([202, 203, 204, 205, 210]);
    expect(findableShips({ 207: 1, 203: 10 })).toEqual([202, 203, 204, 205, 206, 207, 210, 215, 225]);
    expect(findableShips({ 213: 1 })).toEqual([202, 203, 204, 205, 206, 207, 210, 211, 213, 215, 222, 225]);
    // the storm transporter finds light and heavy fighters and storm transporters too
    expect(findableShips({ 225: 10, 210: 1 })).toEqual([202, 203, 204, 205, 210, 225]);
    // recyclers and colony ships find nothing
    expect(findableShips({ 209: 5, 208: 1 })).toEqual([]);
    expect(leadShip({ 203: 10, 225: 5, 210: 1 })).toBe(225);
    expect(leadShip({ 207: 1, 225: 5 })).toBe(207);
  });
});

describe('finds', () => {
  it('averages resource finds over the factors and the resource chances', () => {
    const big = resourceFind('Big', 30000, 1e12, 25000);
    expect(big.resources[0]).toBeCloseTo(0.5 * 150 * 25000, 6);
    expect(big.resources[1]).toBeCloseTo(0.33 * 75 * 25000, 6);
    expect(big.resources[2]).toBeCloseTo(0.17 * 50 * 25000, 6);
    expect(big.capped).toBe(0);
    // at most the cargo space: half of the big metal finds exceed 3.75M
    const limited = resourceFind('Big', 25000, 3_750_000, 25000, 100, 0);
    expect(limited.capped).toBeCloseTo(50 / 101, 6);
    // fewer than 200 points count as 200
    expect(resourceFind('Small', 0, 1e12, 25000, 100, 0).resources[0]).toBeCloseTo(30 * 200, 6);
  });

  it('draws found ships worth at most the find', () => {
    const random = seeded(1);
    for (let i = 0; i < 200; i++) {
      const found = drawShips(500_000, findableShips({ 207: 1 }), DEFAULT_UNITS, random);
      const value = Object.entries(found).reduce((s, [id, n]) => s + n * (DEFAULT_UNITS.units[id].cost[0] + DEFAULT_UNITS.units[id].cost[1]), 0);
      expect(value).toBeGreaterThan(0);
      expect(value).toBeLessThanOrEqual(500_000);
    }
  });

  it('caps ship finds at the ship cap', () => {
    const findable = findableShips({ 207: 1 });
    expect(shipFind('Small', 20000, 12500, findable, DEFAULT_UNITS)).toEqual(shipFind('Small', 12500, 12500, findable, DEFAULT_UNITS));
  });

  it('shortens or lengthens the return flight', () => {
    expect(returnSeconds('Fast', 'Small', 7200.7)).toBe(7200 - 2400);
    expect(returnSeconds('Fast', 'Big', 3000)).toBe(1);
    expect(returnSeconds('Slow', 'Medium', 3600)).toBe(3600 + 3 * 3600);
  });

  it('counts depletion like random_int(0, 100) < chance', () => {
    expect(depletionChance(10)).toBe(0);
    expect(depletionChance(11)).toBeCloseTo(25 / 101);
    expect(depletionChance(51)).toBeCloseTo(75 / 101);
  });
});

describe('evaluate', () => {
  const fleet: Fleet = { 210: 1, 207: 1, 203: 200, 204: 635 };

  it('gives chances that add up to one and loses the fleet in black holes', () => {
    const e = evaluate(fleet, { ...settings, traffic: 30 }, TRIP);
    expect(e.events.reduce((s, x) => s + x.chance, 0)).toBeCloseTo(1, 9);
    expect(e.events[0]).toMatchObject({ depleted: true, chance: 50 / 101 });
    const hole = e.events.find((x) => x.type === 'BlackHole')!;
    expect(hole.loss).toBeCloseTo(fleetValue(fleet, DEFAULT_RATES, DEFAULT_UNITS), 6);
    expect(hole.seconds).toBe(7200);
    expect(e.combatKnown).toBe(false);
    expect(e.points).toBe(5 + 300 + 12000 + 12700);
    expect(e.cargo).toBeGreaterThanOrEqual(e.maxFind.Big);
  });

  it('earns more per hour with a shorter flight', () => {
    const near = evaluate(fleet, settings, TRIP);
    const far = evaluate(fleet, settings, { ...TRIP, oneWay: 7200 });
    expect(near.perHour).toBeGreaterThan(far.perHour);
    expect(near.hours).toBeGreaterThan(2);
  });

  it('uses the deck it is given', () => {
    const onlyBig = evaluate(fleet, { ...settings, deck: [{ type: 'Res', size: 'Big', count: 1 }] }, TRIP);
    expect(onlyBig.expected.resources[0]).toBeCloseTo(0.5 * 150 * 25000, 0);
    const full = evaluate(fleet, { ...settings, deck: DEFAULT_DECK }, TRIP);
    expect(full.expected.gain).toBeGreaterThan(0);
  });
});

describe('enemies', () => {
  it('builds pirates (down) and aliens (up) like the game', () => {
    expect(enemyFleet('Pirates', 'Small', { 204: 100 })).toEqual({ 204: 35 });
    // 100 × 0.29 is 28.999… in floating point, the game floors it to 28 too
    expect(enemyFleet('Pirates', 'Small', { 203: 100 }, 29)).toEqual({ 204: 5, 203: 28 });
    expect(enemyFleet('Aliens', 'Small', { 207: 1, 210: 1 })).toEqual({ 205: 5, 207: 1, 210: 1 });
    expect(enemyResearch('Pirates', { 109: 2, 110: 10 })).toEqual({ 109: 0, 110: 7, 111: 0 });
    expect(enemyResearch('Aliens', { 109: 2 })).toEqual({ 109: 5, 110: 3, 111: 3 });
  });
});

describe('trip', () => {
  it('flies to the position after the last one', () => {
    const universe = {
      galaxies: 1, systems: 400, circularGalaxies: true, circularSystems: false, galaxyDistanceFactor: 20000, systemDistanceFactor: 95,
      systemDistance: 2700, planetDistanceFactor: 5, planetDistance: 1000, fleetSpeed: 2500,
    };
    const drives = { combustion: 10, impulse: 8, hyperspace: 6 };
    const t = expeditionTrip({ 203: 10 }, { universe, positions: 15, from: [1, 100, 8], drives, stayHours: stayHours(1, 1), units: DEFAULT_UNITS });
    expect(t.distance).toBe(8 * 5 + 1000);
    expect(t.stay).toBe(3600);
    expect(t.slowest?.id).toBe('203');
    expect(t.fuel).toBeGreaterThan(0);
    expect(stayHours(1, 3)).toBe(0.33);
  });

  it('holds a night expedition until after waking up', () => {
    const universe = {
      galaxies: 1, systems: 400, circularGalaxies: true, circularSystems: false, galaxyDistanceFactor: 20000, systemDistanceFactor: 95,
      systemDistance: 2700, planetDistanceFactor: 5, planetDistance: 1000, fleetSpeed: 2500,
    };
    const input = { universe, positions: 15, from: [1, 100, 8] as [number, number, number], drives: { combustion: 10, impulse: 8, hyperspace: 6 }, stayHours: 1, units: DEFAULT_UNITS };
    const start = 1_000_000;
    const wake = start + 8 * 3600;
    const t = nightTrip({ 203: 10 }, input, { start, wake, maxBlock: 12 });
    expect(t.reaches).toBe(true);
    expect(t.back).toBeGreaterThanOrEqual(wake);
    expect(t.back - wake).toBeLessThan(3600);
    expect(t.back).toBe(start + 2 * Math.floor(t.oneWay) + t.stay);
    // out of reach: the longest hold at the slowest speed
    const short = nightTrip({ 203: 10 }, input, { start, wake: start + 100 * 3600, maxBlock: 2 });
    expect(short).toMatchObject({ reaches: false, hold: 2, speed: 10 });
  });
});

describe('optimize', () => {
  const available: Fleet = { 210: 10, 207: 5, 203: 1000, 204: 5000, 202: 50 };
  const evalOf = (fleet: Fleet) => evaluate(fleet, settings, TRIP);

  it('finds the cheapest fleet reaching the resource cap and the big find', () => {
    const r = optimizeFleet({ available, goal: 'cheapest', cargo: 'Big', probe: true, lead: 207, evaluate: evalOf, rates: DEFAULT_RATES, units: DEFAULT_UNITS });
    const best = r.best!;
    expect(best.fleet[210]).toBe(1);
    expect(best.fleet[207]).toBe(1);
    expect(best.evaluation.points).toBeGreaterThanOrEqual(25000);
    expect(best.evaluation.cargo).toBeGreaterThanOrEqual(5_000_000);
    expect(r.cargoNeeded).toBe(5_000_000);
    // light fighters fill the points cheaper than large cargos
    expect(best.fleet[204]).toBeGreaterThan(0);
    expect(best.fleet[203]).toBeLessThan(250);
  });

  it('settles for less cargo with the medium target', () => {
    const big = optimizeFleet({ available, goal: 'cheapest', cargo: 'Big', probe: true, lead: 207, evaluate: evalOf, rates: DEFAULT_RATES, units: DEFAULT_UNITS });
    const medium = optimizeFleet({ available, goal: 'cheapest', cargo: 'Medium', probe: true, lead: 207, evaluate: evalOf, rates: DEFAULT_RATES, units: DEFAULT_UNITS });
    expect(medium.best!.evaluation.value).toBeLessThan(big.best!.evaluation.value);
  });

  it('ranks by net DSE per hour', () => {
    const r = optimizeFleet({ available, goal: 'perHour', cargo: 'auto', probe: true, lead: 'auto', evaluate: evalOf, rates: DEFAULT_RATES, units: DEFAULT_UNITS });
    expect(r.candidates.length).toBeGreaterThan(5);
    for (let i = 1; i < r.candidates.length; i++) expect(r.candidates[i - 1].evaluation.perHour).toBeGreaterThanOrEqual(r.candidates[i].evaluation.perHour);
  });

  it('uses everything when the ships do not reach the cap', () => {
    const r = optimizeFleet({ available: { 203: 10, 210: 1 }, goal: 'cheapest', cargo: 'Big', probe: true, lead: 'auto', evaluate: evalOf, rates: DEFAULT_RATES, units: DEFAULT_UNITS });
    expect(r.best!.fleet).toEqual({ 203: 10, 210: 1 });
    expect(r.best!.meetsCap).toBe(true);
  });

  it('sends one combat ship at most, however many there are', () => {
    for (const goal of ['perHour', 'cheapest'] as const) {
      const r = optimizeFleet({ available: { 203: 5, 207: 5, 215: 3, 210: 2 }, goal, cargo: 'Big', probe: true, lead: 'auto', evaluate: evalOf, rates: DEFAULT_RATES, units: DEFAULT_UNITS });
      for (const c of r.candidates) expect((c.fleet[207] ?? 0) + (c.fleet[215] ?? 0)).toBeLessThanOrEqual(1);
      expect(r.best!.fleet[203]).toBe(5);
    }
    const none = optimizeFleet({ available: { 207: 5 }, goal: 'perHour', cargo: 'auto', probe: true, lead: 'auto', evaluate: evalOf, rates: DEFAULT_RATES, units: DEFAULT_UNITS });
    expect(none.best!.fleet).toEqual({ 207: 1 });
  });

  it('leaves out excluded ships and fills with included ones', () => {
    const at: Fleet = { 203: 500, 209: 1000, 207: 3, 210: 1 };
    const choice = applyShipChoice(at, { 203: false, 209: true });
    expect(choice.available).toEqual({ 209: 1000, 207: 3, 210: 1 });
    expect(choice.fillers).toEqual([209]);
    expect(applyShipChoice(at).fillers).toEqual([203]);
    const r = optimizeFleet({ ...choice, goal: 'perHour', cargo: 'auto', probe: true, lead: 'auto', evaluate: evalOf, rates: DEFAULT_RATES, units: DEFAULT_UNITS });
    expect(r.best!.fleet[203]).toBeUndefined();
    expect(r.best!.fleet[209]).toBeGreaterThan(0);
    expect(r.best!.fleet[207] ?? 0).toBeLessThanOrEqual(1);
  });

  it('never suggests spy probes alone (the game refuses them)', () => {
    const r = optimizeFleet({ available: { 210: 50 }, goal: 'perHour', cargo: 'auto', probe: true, lead: 'auto', evaluate: evalOf, rates: DEFAULT_RATES, units: DEFAULT_UNITS });
    expect(r.best).toBeNull();
    expect(sendable({ 210: 3 })).toBe(false);
    expect(sendable({ 210: 3, 202: 1 })).toBe(true);
  });

  it('splits the ships over the slots', () => {
    expect(perExpedition({ 203: 10, 204: 3, 210: 1 }, 3)).toEqual({ 203: 3, 204: 1 });
  });
});

describe.skipIf(!hasEngine)('battles', () => {
  it('beats small pirates with little loss and loses more to large aliens', () => {
    const fleet: Fleet = { 210: 1, 207: 1, 203: 200, 204: 635 };
    const research = { 109: 12, 110: 12, 111: 12 };
    const c = combatOutcomes(fight, fleet, research, { runs: 5, random: seeded(7), rates: DEFAULT_RATES, units: DEFAULT_UNITS });
    expect(c['Pirates:Small']!.win).toBe(1);
    const small = c['Pirates:Small']!.lostCost.reduce((a, b) => a + b, 0);
    const big = c['Aliens:Big']!.lostCost.reduce((a, b) => a + b, 0);
    expect(big).toBeGreaterThan(small);
    const e = evaluate(fleet, settings, TRIP, c);
    expect(e.combatKnown).toBe(true);
    expect(e.expected.loss).toBeGreaterThan(evaluate(fleet, settings, TRIP).expected.loss);
  });
});

describe('plan', () => {
  it('draws the next cards from the remaining deck and then from a fresh one', () => {
    const remaining = [
      { type: 'Res' as const, size: 'Big' as const, count: 1 },
      { type: 'Nothing' as const, size: 'None' as const, count: 1 },
    ];
    const share = (deck: { type: string; size: string; count: number }[], type: string, size: string) =>
      deck.filter((c) => c.type === type && c.size === size).reduce((s, c) => s + c.count, 0) / deck.reduce((s, c) => s + c.count, 0);
    expect(share(nextDeck(remaining, 1), 'Res', 'Big')).toBeCloseTo(0.5, 9);
    expect(share(nextDeck(remaining, 2), 'Res', 'Big')).toBeCloseTo(0.5, 9);
    // 4 draws: two from the two cards left, two from a full deck (4 big of 1000)
    expect(share(nextDeck(remaining, 4), 'Res', 'Big')).toBeCloseTo(0.5 * 0.5 + 0.5 * 0.004, 9);
    expect(nextDeck([], 3)).toEqual(DEFAULT_DECK);
  });

  it('averages the depletion over a wave to one system', () => {
    expect(waveDepletion(0, 10)).toBe(0);
    expect(waveDepletion(9, 2)).toBeCloseTo((0 + 25 / 101) / 2, 9);
    const fleet: Fleet = { 210: 1, 207: 1, 203: 200 };
    expect(evaluate(fleet, { ...settings, depleted: 0.5 }, TRIP).depleted).toBe(0.5);
  });

  it('counts the depletion of its own repeated waves', () => {
    // 12 waves a day of one expedition: the 11 earlier ones and this one, 25 % from the 11th
    expect(steadyDepletion(0, 1, 12)).toEqual({ depleted: 25 / 101, traffic: 12 });
    expect(steadyDepletion(0, 1, 10).depleted).toBe(0);
    // 10.5 waves: half the time 10, half the time 11 expeditions
    expect(steadyDepletion(0, 1, 10.5).depleted).toBeCloseTo(0.5 * (25 / 101), 9);
    // fewer than one wave a day: only the wave itself and the others
    expect(steadyDepletion(9, 2, 0.5).depleted).toBeCloseTo(waveDepletion(9, 2), 9);

    const fleet: Fleet = { 210: 1, 207: 1, 203: 200 };
    // about an hour away: well over 10 waves a day
    const trip: Trip = { oneWay: 900, stay: 1800, fuel: 0 };
    const once = evaluate(fleet, settings, trip);
    const fast = evaluate(fleet, { ...settings, repeat: { others: 0, wave: 1 } }, trip);
    expect(once.depleted).toBe(0);
    expect(fast.depleted).toBeGreaterThan(0);
    expect(fast.traffic).toBeGreaterThan(10);
    expect(fast.events.reduce((s, x) => s + x.chance, 0)).toBeCloseTo(1, 9);
    expect(fast.perHour).toBeLessThan(once.perHour);
    // two systems in turn halve the waves per system; one wave a day (night) stays below the limit
    expect(evaluate(fleet, { ...settings, repeat: { others: 0, wave: 1, systems: 3 } }, trip).depleted).toBe(0);
    expect(evaluate(fleet, { ...settings, repeat: { others: 5, wave: 3, wavesPerDay: 1 } }, trip).depleted).toBe(0);
  });
});

describe('wave', () => {
  const universe = { ...UNIVERSE_DEFAULTS, galaxies: 1, systems: 400 };
  const data = (over: Partial<WaveData> = {}): WaveData => ({
    empire: {
      time: 1000,
      planets: [
        { name: 'Home', coords: { g: 1, s: 10, p: 5 }, type: 'planet', values: { 203: 600, 204: 3000, 207: 4, 210: 3 } },
        { name: 'Moon', coords: { g: 1, s: 10, p: 5 }, type: 'moon', values: { 203: 300 } },
      ],
      research: { 124: 9, 115: 10, 117: 8, 118: 6, 109: 12, 110: 12, 111: 12 },
    },
    fleets: [],
    syncedTop: TOP,
    deck: null,
    fullDeck: [],
    expeditions: Array.from({ length: 9 }, () => ({ g: 1, s: 10 })),
    slots: { used: 0, max: 3 },
    universe,
    rates: DEFAULT_RATES,
    units: DEFAULT_UNITS,
    now: 2000,
    ...over,
  });

  it('starts from the moon, splits the ships over the slots and moves out of a crowded system', () => {
    const w = prepareWave(data());
    expect(w.body).toMatchObject({ moon: true, ships: { 203: 900 } });
    expect(w.wave).toBe(3);
    expect(w.choice.available).toMatchObject({ 203: 300, 204: 1000, 207: 1, 210: 1 });
    expect(w.target).toEqual([1, 9]);
    expect(w.job!.settings.depleted).toBe(0);
    const r = runWave(w.job!, DEFAULT_UNITS);
    expect(r.battles).toBe(false);
    expect((r.candidates[0].fleet[207] ?? 0)).toBeLessThanOrEqual(1);
  });

  it('has no job without the points of rank 1 or ships to send', () => {
    expect(prepareWave(data({ syncedTop: null })).job).toBeNull();
    expect(prepareWave(data(), { topPoints: 5_000_000 }).job!.settings.topPoints).toBe(5_000_000);
    expect(prepareWave(data(), { use: { 203: false, 204: false, 207: false } }).job).toBeNull();
  });

  it('counts planned ships on top of the ones at the start', () => {
    const w = prepareWave(data(), { planned: { 203: 300, 202: 30, 206: 0, 212: 50 } });
    expect(w.stock[203]).toBe(900);
    expect(w.ships).toEqual({ 202: 30, 203: 1200, 204: 3000, 207: 4, 210: 3 });
    expect(w.job!.available).toMatchObject({ 202: 10, 203: 400 });
    // also without any ship at hand
    const none = data();
    none.empire!.planets.forEach((p) => (p.values = {}));
    expect(prepareWave(none).job).toBeNull();
    expect(prepareWave(none, { planned: { 203: 30 } }).job!.available).toEqual({ 203: 10 });
  });

  it('finds the best fleet for the cap whatever ships are at hand', () => {
    const w = prepareWave(data(), { pool: 'any', use: { 202: false, 204: false } });
    expect(w.stock[203]).toBe(900);
    expect(w.ships[225]).toBeGreaterThan(0);
    const best = runWave(w.job!, DEFAULT_UNITS).candidates[0];
    expect(best.meetsCap).toBe(true);
    expect(best.fleet[202] ?? best.fleet[204]).toBeUndefined();
    // the same fleet without any ship at hand
    const none = data();
    none.empire!.planets.forEach((p) => (p.values = {}));
    expect(runWave(prepareWave(none, { pool: 'any', use: { 202: false, 204: false } }).job!, DEFAULT_UNITS).candidates[0].fleet).toEqual(best.fleet);
  });

  it('always takes an escort with "best", none without one at hand', () => {
    const r = runWave(prepareWave(data(), { pool: 'any', lead: 'best' }).job!, DEFAULT_UNITS);
    expect(r.candidates.length).toBeGreaterThan(1);
    for (const c of r.candidates) expect(c.fleet[c.lead!]).toBe(1);
    const without = runWave(prepareWave(data(), { lead: 'best', use: { 207: false } }).job!, DEFAULT_UNITS);
    expect(without.candidates[0].lead).toBeNull();
  });

  it('counts found transporters and probes as nothing when told so', () => {
    const ships = (transportFinds: boolean) =>
      runWave(prepareWave(data(), { transportFinds, lead: 207 }).job!, DEFAULT_UNITS).candidates[0].evaluation.events.find((e) => e.type === 'Ships' && e.size === 'Small')!;
    const counted = ships(true);
    const skipped = ships(false);
    expect(skipped.gain).toBeGreaterThan(0);
    expect(skipped.gain).toBeLessThan(counted.gain);
  });

  it('wakes at a time of day in the universe time zone', () => {
    const now = Date.UTC(2026, 11, 1, 22, 0) / 1000; // 23:00 in Berlin (winter)
    expect(new Date(wakeTime('07:00', now, 'Europe/Berlin') * 1000).toISOString()).toBe('2026-12-02T06:00:00.000Z');
    expect(new Date(wakeTime('23:30', now, 'Europe/Berlin') * 1000).toISOString()).toBe('2026-12-01T22:30:00.000Z');
    const summer = Date.UTC(2026, 6, 1, 12, 0) / 1000;
    expect(new Date(wakeTime('07:00', summer, 'Europe/Berlin') * 1000).toISOString()).toBe('2026-07-02T05:00:00.000Z');
  });
});
