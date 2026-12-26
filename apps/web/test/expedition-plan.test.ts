import { describe, expect, it } from 'vitest';
import { DEFAULT_UNITS } from '@pr0hub/core/units';
import { UNIVERSE_DEFAULTS } from '@pr0hub/core/universe';
import { DEFAULT_RATES, fleetValue, type Candidate } from '@pr0hub/expedition';
import { expeditionLimit, expoCalcLink, groupTraffic, pickTarget, plannedGain, startBodies, waveData } from '../src/expeditionPlan';
import type { Imperium } from '../src/apiTypes';

const body = (g: number, s: number, p: number, type: 'planet' | 'moon') => ({ g, s, p, type });
const planet = (c: ReturnType<typeof body>, name: string, values: Record<string, number>) => ({
  name,
  coords: { g: c.g, s: c.s, p: c.p },
  type: c.type,
  values,
});
const at = (c: [number, number, number], type: 'planet' | 'moon' | null) => ({ coords: { g: c[0], s: c[1], p: c[2] }, type, name: null });
const fleet = (
  home: [number, number, number],
  ships: Record<string, number>,
  arrival: number,
  { mission = 15, phase = 'return' as 'out' | 'hold' | 'return', target = [home[0], home[1], 16] as [number, number, number] } = {},
) => ({
  owner: 'own' as const,
  player: null,
  mission,
  missionName: 'Expedition',
  phase,
  from: phase === 'return' ? at(target, null) : at(home, 'moon'),
  to: phase === 'return' ? at(home, 'moon') : at(target, null),
  ships,
  resources: null,
  arrival,
});

describe('start bodies', () => {
  const imperium = {
    empire: {
      time: 1000,
      data: {
        kind: 'empire',
        research: {},
        planets: [
          planet(body(1, 10, 5, 'planet'), 'Home', { 203: 100, 1: 20 }),
          planet(body(1, 10, 5, 'moon'), 'Moon', { 204: 50, 212: 10 }),
          planet(body(2, 20, 7, 'planet'), 'Colony', { 203: 10 }),
        ],
      },
    },
    fleets: {
      time: 900,
      private: false,
      data: [
        // one expedition: out, hold and return lines; the ships count once
        fleet([1, 10, 5], { 203: 40 }, 1500, { phase: 'out' }),
        fleet([1, 10, 5], { 203: 40 }, 1800, { phase: 'hold' }),
        fleet([1, 10, 5], { 203: 40 }, 2000),
        // an expedition whose return line is missing
        fleet([1, 10, 5], { 202: 5 }, 1600, { phase: 'out', target: [1, 11, 16] }),
        // landed before the empire page: already counted there
        fleet([1, 10, 5], { 203: 999 }, 950),
        // no expedition
        fleet([1, 10, 5], { 203: 999 }, 2000, { mission: 3 }),
      ],
    },
  } as unknown as Pick<Imperium, 'empire' | 'fleets'>;

  it('starts from the moon with the planet ships and the returning expeditions', () => {
    const data = waveData({
      imperium: imperium as Imperium, stats: null, deck: null, expeditions: null, slots: null, universe: UNIVERSE_DEFAULTS, fullDeck: [], rate: null, units: DEFAULT_UNITS, now: 0,
    });
    const [home, colony] = startBodies(data.empire, data.fleets, DEFAULT_UNITS);
    expect(home).toMatchObject({ key: '1:10:5', moon: true, name: 'Moon', ships: { 203: 100, 204: 50 }, flying: { 203: 40, 202: 5 } });
    // solar satellites have no drive
    expect(home.ships[212]).toBeUndefined();
    expect(colony).toMatchObject({ moon: false, ships: { 203: 10 }, flying: {} });
  });
});

describe('target', () => {
  const traffic = groupTraffic([
    ...Array.from({ length: 9 }, () => ({ g: 1, s: 10 })),
    ...Array.from({ length: 10 }, () => ({ g: 1, s: 9 })),
    { g: null, s: null },
  ]);

  it('counts the group expeditions per system', () => {
    expect(traffic.get('1:10')).toBe(9);
    expect(traffic.size).toBe(2);
  });

  it('stays home while the wave fits and moves to the nearest free system', () => {
    const u = { systems: 400, circularSystems: true };
    expect(pickTarget([1, 10, 5], traffic, 1, u)).toEqual([1, 10]);
    expect(pickTarget([1, 10, 5], traffic, 3, u)).toEqual([1, 11]);
    expect(pickTarget([1, 400, 5], new Map([['1:400', 10]]), 1, u)).toEqual([1, 399]);
    expect(pickTarget([1, 1, 5], new Map([['1:1', 10], ['1:2', 10]]), 1, u)).toEqual([1, 400]);
  });

  it('allows ⌊√astrophysics⌋ expeditions', () => {
    expect(expeditionLimit({ 124: 15 })).toBe(3);
    expect(expeditionLimit({})).toBe(0);
  });
});

describe('planned ships', () => {
  const candidate = (fleet: Record<string, number>, perHour: number) => ({ fleet, evaluation: { perHour, hours: 2 } }) as unknown as Candidate;
  const base = { stock: { 203: 100, 210: 5 }, ships: { 203: 400, 210: 5 }, wave: 2, rates: DEFAULT_RATES, units: DEFAULT_UNITS };

  it('charges only the ships the wave needs and says when they pay off', () => {
    const g = plannedGain({ ...base, best: candidate({ 203: 150, 210: 1 }, 5000), baseline: candidate({ 203: 50, 210: 1 }, 3000) });
    expect(g.build).toEqual({ 203: 200 });
    expect(g.cost).toBeCloseTo(fleetValue({ 203: 200 }, DEFAULT_RATES, DEFAULT_UNITS), 6);
    expect(g.perHour).toBe(4000);
    expect(g.hours).toBeCloseTo(g.cost / 4000, 9);
    // two expeditions every two hours
    expect(g.expeditions).toBe(Math.ceil(g.hours!));
  });

  it('never pays off without a gain, and counts from zero when nothing could fly before', () => {
    expect(plannedGain({ ...base, best: candidate({ 203: 150 }, 3000), baseline: candidate({ 203: 50 }, 3000) })).toMatchObject({ perHour: 0, hours: null, expeditions: null });
    expect(plannedGain({ ...base, best: candidate({ 203: 150 }, 3000), baseline: null }).perHour).toBe(6000);
  });
});

describe('calculator link', () => {
  it('carries the planner values in the tool hash', () => {
    const link = expoCalcLink('https://tools/expedition-calculator/', UNIVERSE_DEFAULTS, {
      topPoints: 12_345_678.4,
      from: [1, 10, 5],
      target: [1, 11],
      hold: 1,
      speed: 100,
      traffic: 9,
      research: { 109: 10, 124: 9, 1: 5 },
      fleet: { 203: 100, 210: 1 },
      available: { 203: 300, 210: 3 },
      goal: 'perHour',
      cargo: 'auto',
      probe: true,
      lead: 'auto',
      use: { 209: true },
      slots: 3,
      rate: { m: 2.5, k: 1.5 },
      units: '',
    });
    const [base, hash] = link.split('#');
    expect(base).toBe('https://tools/expedition-calculator/');
    const p = new URLSearchParams(hash);
    expect(p.get('tp')).toBe('12345678');
    expect(p.get('f')).toBe('1:10:5');
    expect(p.get('ts')).toBe('1:11');
    expect(p.get('tr')).toBe('9');
    expect(p.get('r')).toBe('109.10-124.9');
    expect(p.get('fl')).toBe('203.100-210.1');
    expect(p.get('o')).toBe('h.auto.1.auto.3');
    expect(p.get('rm')).toBe('2.5');
    expect(p.get('mp')).toBe('15');
    expect(p.get('u')).toBe('209.1');
  });
});
