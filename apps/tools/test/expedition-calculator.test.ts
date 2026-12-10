import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DEFAULT_UNI } from '../src/core';
import { applyEmpire, applyHash, cleanState, emptyState, encodeHash, evaluateState, expeditionSlots, holdBlocks, nextTime, nightOptions, pickPlanet, planetIndex, stateTrip, tripInput, type ToolUni } from '../src/expedition';

const U: ToolUni = { ...DEFAULT_UNI, max_galaxy: 1, uni_type: 1, rate_metal: 2.8, rate_crystal: 0.8, big_shields: 0 };
const empire = () => readFileSync(resolve(import.meta.dirname, '../../../packages/parser/test/fixtures/pirate-empire.txt'), 'utf8');

describe('expedition calculator glue', () => {
  it('round-trips a share link without the pasted planets', () => {
    const s = emptyState();
    Object.assign(s, {
      topPoints: 123_456_789, from: [1, 100, 8], target: [1, 120], hold: 2, speed: 80, traffic: 12, systems: 3, metalChance: 60, crystalChance: 30,
      research: { 109: 12, 110: 11, 111: 13, 115: 16, 117: 12, 118: 9, 124: 16 }, fleet: { 203: 200, 204: 635, 207: 1, 210: 1 },
      available: { 203: 900, 204: 3000 }, goal: 'cheapest', cargo: 'Medium', probe: false, lead: 207, slots: 4, night: '06:45', use: { 209: true, 203: false },
    });
    const back = emptyState();
    back.planets = [{ name: 'x', coords: [1, 1, 1], moon: false, ships: {} }];
    expect(applyHash(back, encodeHash(s, { ehm: 2 }))).toBe(true);
    expect({ ...back, planets: [] }).toEqual(s);
    expect(back.planets).toHaveLength(1);
    expect(applyHash(emptyState(), 'foo=1')).toBe(false);
  });

  it('cleans stored states', () => {
    const s = cleanState({ topPoints: -5, speed: 55, hold: 0, crystalChance: 90, metalChance: 50, fleet: { 203: 'x', 204: 3, 401: 5 }, lead: 'bogus' });
    expect(s).toMatchObject({ topPoints: 0, speed: 60, hold: 1, crystalChance: 50, fleet: { 204: 3 }, lead: 'auto' });
  });

  it('takes research and the ships of the strongest planet from an empire page', () => {
    const s = emptyState();
    const r = applyEmpire(s, empire());
    expect(r).toMatchObject({ ok: true, planets: 16, research: true });
    expect(s.from).not.toBeNull();
    expect(Object.keys(s.available).length).toBeGreaterThan(0);
    expect(planetIndex(s)).toBeGreaterThanOrEqual(0);
    pickPlanet(s, 1);
    expect(s.from).toEqual(s.planets[1].coords);
    expect(applyEmpire(emptyState(), 'nothing here')).toMatchObject({ ok: false });
  });

  it('evaluates the fleet with the tools universe', () => {
    const s = emptyState();
    Object.assign(s, { topPoints: 2e8, from: [1, 100, 8], research: { 115: 10, 117: 8, 118: 6, 124: 9 }, fleet: { 203: 200, 204: 635, 207: 1, 210: 1 } });
    const e = evaluateState(s, U);
    expect(e.caps.resources).toBe(25000);
    expect(e.trip.oneWay).toBeGreaterThan(0);
    expect(e.trip.fuel).toBeGreaterThan(0);
    expect(e.perHour).toBeGreaterThan(0);
    expect(tripInput(s, { ...U, expo_hold_multiplier: 2 }).stayHours).toBe(0.5);
    expect(expeditionSlots(s)).toBe(3);
    expect(holdBlocks(s)).toBe(9);
  });

  it('counts the own repeated waves to the depletion', () => {
    const s = emptyState();
    Object.assign(s, { topPoints: 2e8, research: { 115: 10, 117: 8, 118: 6, 124: 9 }, fleet: { 203: 200, 204: 635, 210: 1 }, slots: 3 });
    // a flight within the system: back within the hour, three expeditions per wave
    const e = evaluateState(s, U);
    expect(e.traffic).toBeGreaterThan(10);
    expect(e.depleted).toBeGreaterThan(0);
    // the waves a day come from the expected hours away, each with three expeditions
    expect(e.wavesPerDay).toBeCloseTo(24 / e.hours, 6);
    expect(e.traffic).toBeCloseTo(e.wavesPerDay! * 3, 6);
    // spread over enough systems the waves stay below the limit
    expect(evaluateState({ ...s, systems: 20 }, U).depleted).toBe(0);
  });

  it('reads the browser copy of the empire page with ships in flight', () => {
    const text = readFileSync(resolve(import.meta.dirname, '../../../packages/parser/test/fixtures/empire-copy.txt'), 'utf8');
    const s = emptyState();
    expect(applyEmpire(s, text)).toMatchObject({ ok: true, planets: 3 });
    expect(s.planets[1]).toMatchObject({ moon: true, ships: { 203: 538 } });
  });

  it('holds a night expedition until the wake-up time', () => {
    const now = Math.floor(new Date(2026, 11, 1, 23, 10).getTime() / 1000);
    expect(new Date(nextTime('07:00', now) * 1000).getDate()).toBe(2);
    expect(nextTime('23:30', now) - now).toBe(20 * 60);
    const s = emptyState();
    Object.assign(s, { from: [1, 100, 8], research: { 115: 10, 117: 8, 118: 6, 124: 16 }, fleet: { 203: 100 }, night: '07:00' });
    const night = nightOptions(s, U, now)!;
    expect(night.maxBlock).toBe(16);
    const tr = stateTrip(s.fleet, s, U);
    expect(tr.back! >= nextTime('07:00', Math.floor(Date.now() / 1000))).toBe(tr.reaches);
    expect(tr.hold).toBeGreaterThanOrEqual(1);
  });
});
