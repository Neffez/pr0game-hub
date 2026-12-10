import { describe, expect, it } from 'vitest';
import { distance, fleetConsumption, fleetSaveOptions, fleetSaveReturns, flightDuration, flightTimes, SHIPS, type SaveKind, type Universe } from '../src/index.js';

const uni: Universe = {
  galaxies: 4, systems: 400, circularGalaxies: true, circularSystems: true, galaxyDistanceFactor: 20000, systemDistanceFactor: 95,
  systemDistance: 2700, planetDistanceFactor: 5, planetDistance: 1000, fleetSpeed: 2500,
};
const drives = { combustion: 10, impulse: 8, hyperspace: 6 };
const home = { coords: [1, 100, 8] as [number, number, number], type: 'planet' as const };
const moon = { coords: [1, 100, 8] as [number, number, number], type: 'moon' as const };
const far = { coords: [1, 180, 4] as [number, number, number], type: 'planet' as const };
const fleet = { 203: 50, 204: 100 };
const base = { universe: uni, catalog: SHIPS, drives, from: home, fleet, targets: [home, moon, far] };

describe('fleet save', () => {
  it('lands at the wake-up time or later, departing as late as needed', () => {
    const now = 1_800_000_000;
    const latest = now + 1800;
    const back = now + 8 * 3600;
    const list = fleetSaveOptions({ ...base, now, latest, back });
    expect(list.length).toBeGreaterThan(0);
    for (const o of list) {
      expect(o.rest).toBeGreaterThanOrEqual(back);
      expect(o.departure).toBeGreaterThanOrEqual(now);
      expect(o.departure).toBeLessThanOrEqual(latest);
      expect(o.late).toBe(o.rest - back);
    }
    // never to the start itself, sorted by lateness
    expect(list.some((o) => o.target === home)).toBe(false);
    expect(list.map((o) => o.late)).toEqual([...list.map((o) => o.late)].sort((a, b) => a - b));
    const best = list[0];
    const dist = distance(uni, home.coords, best.target.coords);
    // slowest ship: the large cargo (combustion 7500 × (1 + 0.1 × 10))
    expect(best.duration).toBe(flightDuration(uni, dist, 15000, best.speed));
    expect(best.fuel).toBe(fleetConsumption(uni, fleet, best.duration, dist, drives, 1, SHIPS));
  });

  it('charges a transport the full fuel and gives a deploy half back', () => {
    const now = 1_800_000_000;
    const list = fleetSaveOptions({ ...base, now, latest: now, back: now + 600, speeds: [100] });
    const deploy = list.find((o) => o.kind === 'deploy' && o.target === far)!;
    const transport = list.find((o) => o.kind === 'transport' && o.target === far)!;
    expect(transport.fuel).toBe(deploy.fuel);
    expect(deploy.cost).toBe(deploy.fuel - Math.floor(deploy.fuel / 2));
    expect(transport.cost).toBe(transport.fuel);
    // a transport rests at home: twice the floored one-way time
    expect(transport.rest - transport.departure).toBe(2 * Math.floor(transport.duration));
    expect(deploy.rest - deploy.departure).toBe(Math.floor(deploy.duration));
  });

  it('leaves out options that are back too early', () => {
    const now = 1_800_000_000;
    // a whole week: no flight between the own bodies is that long
    expect(fleetSaveOptions({ ...base, now, latest: now + 60, back: now + 7 * 86400, kinds: ['deploy', 'transport'] })).toEqual([]);
  });

  it('recalls a deploy so that it lands back home right at the wanted time', () => {
    const now = 1_800_000_000;
    const back = now + 3600;
    const list = fleetSaveOptions({ ...base, now, latest: now, back, kinds: ['recall'] });
    expect(list).toHaveLength(1);
    const r = list[0];
    expect(r.target).toBe(far);
    expect(r.departure).toBe(now);
    expect(r.recall).toBe(Math.ceil((back + now) / 2));
    expect(r.rest).toBe(2 * r.recall! - now);
    expect(r.rest).toBeGreaterThanOrEqual(back);
  });
});

describe('fleet save by recycling', () => {
  const field = { coords: [1, 112, 3] as [number, number, number], type: 'debris' as const };
  it('recycles at a debris field and back home only with a recycler in the fleet', () => {
    const now = 1_800_000_000;
    const input = { ...base, targets: [home, moon, far, field], now, latest: now, back: now + 600, speeds: [100], kinds: ['deploy', 'transport', 'harvest'] as ('deploy' | 'transport' | 'harvest')[] };
    expect(fleetSaveOptions(input).some((o) => o.kind === 'harvest' || o.target === field)).toBe(false);
    const list = fleetSaveOptions({ ...input, fleet: { ...fleet, 209: 10 } });
    const harvest = list.filter((o) => o.kind === 'harvest');
    expect(harvest.map((o) => o.target)).toEqual([field]);
    expect(harvest[0].rest - harvest[0].departure).toBe(2 * Math.floor(harvest[0].duration));
    expect(harvest[0].cost).toBe(harvest[0].fuel);
    // the optimized recycler (227) makes recycling available too
    expect(fleetSaveOptions({ ...input, fleet: { ...fleet, 227: 3 } }).some((o) => o.kind === 'harvest')).toBe(true);
    // no deploy or transport to a debris field
    expect(list.some((o) => o.kind !== 'harvest' && o.target === field)).toBe(false);
  });
});

describe('fleet save by colonization', () => {
  const spot = { coords: [1, 104, 11] as [number, number, number], type: 'free' as const };
  it('colonizes a free position and back home only with a colony ship in the fleet', () => {
    const now = 1_800_000_000;
    const kinds: SaveKind[] = ['deploy', 'transport', 'colonize', 'recall'];
    const input = { ...base, targets: [home, moon, far, spot], now, latest: now, back: now + 600, speeds: [100], kinds };
    expect(fleetSaveOptions(input).some((o) => o.kind === 'colonize' || o.target === spot)).toBe(false);
    const list = fleetSaveOptions({ ...input, fleet: { ...fleet, 208: 1 } });
    const colonize = list.filter((o) => o.kind === 'colonize');
    expect(colonize.map((o) => o.target)).toEqual([spot]);
    const c = colonize[0];
    // the colony ship is the slowest (impulse 2500 × (1 + 0.2 × 8)); there and back like a transport, the fuel charged in full
    expect(c.duration).toBe(flightDuration(uni, distance(uni, home.coords, spot.coords), 6500, 100));
    expect(c.rest - c.departure).toBe(2 * Math.floor(c.duration));
    expect(c.cost).toBe(c.fuel);
    // no deploy, transport or recall to a free position
    expect(list.some((o) => o.kind !== 'colonize' && o.target === spot)).toBe(false);
  });
});

describe('fleet save return', () => {
  const departure = { from: 1_800_000_000, to: 1_800_000_090 };
  const debris = { coords: [1, 100, 8] as [number, number, number], type: 'debris' as const };

  it('gives arrival and landing home per target and speed for both ends of the departure window', () => {
    const list = fleetSaveReturns({ universe: uni, from: home.coords, departure, speed: 15000, targets: [moon, far], speeds: [100, 50] });
    expect(list.map((r) => [r.target.type, r.speed])).toEqual([['moon', 100], ['moon', 50], ['planet', 100], ['planet', 50]]);
    for (const r of list) {
      const duration = flightDuration(uni, distance(uni, home.coords, r.target.coords), 15000, r.speed);
      expect(r.duration).toBe(duration);
      const early = flightTimes(departure.from, duration);
      const late = flightTimes(departure.to, duration);
      expect(r.arrival).toEqual({ from: early.arrival, to: late.arrival });
      expect(r.home).toEqual({ from: early.home, to: late.home });
    }
  });

  it('flies to the debris field of the own position (distance 5) and needs a speed', () => {
    const [r] = fleetSaveReturns({ universe: uni, from: home.coords, departure, speed: 4000, targets: [debris], speeds: [10] });
    expect(r.duration).toBe(flightDuration(uni, 5, 4000, 10));
    expect(fleetSaveReturns({ universe: uni, from: home.coords, departure, speed: 0, targets: [debris] })).toEqual([]);
  });
});
