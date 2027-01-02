import { readFileSync } from 'node:fs';
import { parseCombatReportText } from '@pr0hub/core/combat';
import { describe, expect, it } from 'vitest';
import { battleFromReport, dropUnused, emptyState, localEpoch, lootShares, reportSide, type LootState } from '../src/index.js';

const text = readFileSync(new URL('../../parser/test/fixtures/combat-report-de.txt', import.meta.url), 'utf8');

describe('battle report into a settlement', () => {
  it('takes the participants and sums up the fleets of each player', () => {
    const state = emptyState();
    state.participants.push({ id: 'u7', name: 'rudolf', flightDeut: 0, recDeut: 0, missiles: 0 });
    const { battle, added, skipped } = battleFromReport(state, parseCombatReportText(text, null)!, () => 1, 'g');
    expect(state.participants.map((p) => [p.id, p.name])).toEqual([['u7', 'rudolf'], ['g2', 'CVXII']]);
    expect(added).toEqual(['CVXII']);
    expect(skipped).toEqual([]);
    expect(battle.time).toBe(1);
    expect(battle.loot).toEqual({ m: 0, k: 1343846, d: 690373 });
    expect(battle.debris).toEqual({ m: 142823000, k: 68450500 });
    expect(battle.fleets).toEqual([
      { participant: 'g2', start: { 206: 347, 207: 11799, 215: 4406, 222: 3544 }, end: { 206: 323, 207: 11794, 215: 4406, 222: 3521 } },
      { participant: 'u7', start: { 207: 2178, 215: 4348, 225: 4821 }, end: { 207: 2178, 215: 4348, 225: 3901 } },
    ]);
    // loot by the cargo space of the surviving ships, adding up to the report's loot
    const shares = lootShares(battle);
    expect(shares.get('g2')!.k + shares.get('u7')!.k).toBe(1343846);
    expect(shares.get('g2')!.d + shares.get('u7')!.d).toBe(690373);
    expect(shares.get('u7')!.k).toBe(603270); // 1,343,846 * 20,181,500 / 44,956,400 cargo space
  });

  it('reads game times as local time', () => {
    expect(localEpoch('2026-10-24 13:04:03')).toBe(new Date(2026, 9, 24, 13, 4, 3).getTime() / 1000);
    expect(localEpoch(null)).toBeNull();
  });

  it('takes the defenders of a hold: ships only, no loot', () => {
    const state = emptyState();
    const { battle } = battleFromReport(state, parseCombatReportText(text, null)!, () => 1, 'g', 'defender');
    expect(state.participants.map((p) => p.name)).toEqual(['Hustensaftdealer']);
    expect(battle.loot).toEqual({ m: 0, k: 0, d: 0 });
    expect(battle.fleets[0].start).toMatchObject({ 202: 136, 207: 1061, 227: 303 });
    expect(battle.fleets[0].end).toMatchObject({ 202: 0, 207: 0 });
    expect(Object.keys(battle.fleets[0].start).every((id) => Number(id) < 300)).toBe(true);
  });
});

describe('hold with defence', () => {
  const hold = readFileSync(new URL('../../parser/test/fixtures/combat-report-hold-de.txt', import.meta.url), 'utf8');

  it('counts the attacked planet\'s defence lost as far as it was not repaired', () => {
    const state = emptyState();
    const { battle } = battleFromReport(state, parseCombatReportText(hold, null)!, () => 1, 'g', 'defender');
    expect(state.participants.map((p) => p.name)).toEqual(['Holder', 'Owner']);
    const owner = battle.fleets.find((f) => f.participant === state.participants[1].id)!;
    // 12 light lasers destroyed, 9 repaired: 3 lost; the bunker repaired
    expect(owner.start).toEqual({ 212: 12, 401: 1, 402: 74, 404: 4, 412: 8 });
    expect(owner.end).toEqual({ 212: 12, 401: 1, 402: 71, 404: 4, 412: 8 });
  });
});

describe('side of a pasted report', () => {
  const report = parseCombatReportText(text, null)!; // rudolf and CVXII attack Hustensaftdealer

  it('is the side the known people fought on, whatever the plan was', () => {
    expect(reportSide(report, new Map([['rudolf', 'u1']]), 'defender')).toBe('attacker');
    expect(reportSide(report, new Map([['hustensaftdealer', 'u1']]), 'attacker')).toBe('defender');
  });

  it('falls back when nobody or both sides are known', () => {
    const both = new Map([['rudolf', 'u1'], ['hustensaftdealer', 'u2']]);
    for (const side of ['attacker', 'defender'] as const) {
      expect(reportSide(report, new Map(), side)).toBe(side);
      expect(reportSide(report, both, side)).toBe(side);
    }
  });

  it('replaces an attack once taken as a hold: loot, the member by in-game name, the enemy gone', () => {
    const state: LootState = emptyState();
    state.participants.push({ id: 'u1', name: 'Ares' }, { id: 'g1', name: 'Thorv' });
    state.battles.push({ key: 'hold', time: 1, loot: { m: 0, k: 0, d: 0 }, fleets: [{ participant: 'u1', start: { 207: 1 }, end: {} }] });
    state.battles.push(battleFromReport(state, report, () => 2, 'g', 'defender').battle);
    expect(state.participants.map((p) => p.name)).toEqual(['Ares', 'Thorv', 'Hustensaftdealer']);

    const names = new Map([['ares', 'u1'], ['rudolf', 'u1'], ['thorv', 'g1']]);
    const was = state.battles[1];
    state.battles[1] = battleFromReport(state, report, () => 2, 'g', reportSide(report, names, 'defender'), names).battle;
    dropUnused(state, was, new Set(['u1', 'g1']));
    expect(state.participants.map((p) => p.name)).toEqual(['Ares', 'Thorv', 'CVXII']);
    expect(state.battles[1].loot).toEqual({ m: 0, k: 1343846, d: 690373 });
    expect(state.battles[1].fleets.map((f) => f.participant)).toContain('u1');
  });

  it('ignores names of people who are not in the settlement', () => {
    const state = emptyState();
    battleFromReport(state, report, () => 1, 'g', 'attacker', new Map([['rudolf', 'u9']]));
    expect(state.participants.map((p) => p.name)).toEqual(['CVXII', 'Rudolf']);
  });
});
