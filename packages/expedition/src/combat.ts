/**
 * Pirates and aliens of an expedition (`MissionCaseExpedition::setupPiratesOrAliens`, `determineEnemyData`): a share of
 * the own fleet plus a few bonus ships, with the own weapons, shields and armour 3 levels lower (pirates) or higher
 * (aliens). The battle runs on the game's engine via `@pr0hub/battle`.
 */
import { DEFAULT_SIM_SETTINGS, runBattle, type Fight } from '@pr0hub/battle';
import { activeUnits, type UnitCatalog } from '@pr0hub/core/units';
import { dse, type Fleet, type Rates, type Size } from './caps.js';
import { randInt } from './random.js';

export type EnemyKind = 'Pirates' | 'Aliens';
export const ENEMY_KINDS: readonly EnemyKind[] = ['Pirates', 'Aliens'];

export interface EncounterRule {
  /** share of the own fleet in percent, ± `spread` */
  percent: number;
  spread: number;
  /** extra ships: id, amount */
  bonus: readonly [number, number];
}

export const ENCOUNTERS: Record<EnemyKind, Record<Size, EncounterRule>> = {
  Pirates: {
    Small: { percent: 30, spread: 3, bonus: [204, 5] },
    Medium: { percent: 50, spread: 5, bonus: [206, 3] },
    Big: { percent: 80, spread: 8, bonus: [207, 2] },
  },
  Aliens: {
    Small: { percent: 40, spread: 4, bonus: [205, 5] },
    Medium: { percent: 60, spread: 6, bonus: [215, 3] },
    Big: { percent: 90, spread: 9, bonus: [213, 2] },
  },
};

/** Research levels of the enemy relative to the own: pirates −3, aliens +3 (at least 0). */
export const TECH_BONUS: Record<EnemyKind, number> = { Pirates: -3, Aliens: 3 };
const COMBAT_TECHS = [109, 110, 111];

/**
 * The enemy fleet for a share `percent` (the rule's percent plus the drawn offset): pirates round each ship type down,
 * aliens up, computed like the game (`amount * ((p + r) / 100)` in floating point).
 */
export function enemyFleet(kind: EnemyKind, size: Size, fleet: Fleet, percent = ENCOUNTERS[kind][size].percent): Fleet {
  const rule = ENCOUNTERS[kind][size];
  const out: Fleet = { [rule.bonus[0]]: rule.bonus[1] };
  const factor = percent / 100;
  for (const [id, amount] of Object.entries(fleet)) {
    if (!(amount > 0)) continue;
    const raw = amount * factor;
    out[id] = (out[id] ?? 0) + (kind === 'Pirates' ? Math.floor(raw) : Math.ceil(raw));
  }
  for (const id of Object.keys(out)) if (!out[id]) delete out[id];
  return out;
}

export function enemyResearch(kind: EnemyKind, research: Record<string, number>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const id of COMBAT_TECHS) out[id] = Math.max((research[id] ?? 0) + TECH_BONUS[kind], 0);
  return out;
}

/** Averages of many battles against one kind and size. */
export interface CombatOutcome {
  kind: EnemyKind;
  size: Size;
  runs: number;
  /** shares of the runs (0-1) */
  win: number;
  /** the whole fleet destroyed */
  wipe: number;
  /** average ships lost per type */
  lost: Fleet;
  /** average costs of the lost ships: metal, crystal, deuterium */
  lostCost: [number, number, number];
  /** least and most DSE lost in a run */
  lostMin: number;
  lostMax: number;
  /** the enemy at the rule's middle share */
  enemy: Fleet;
}

export interface CombatOptions {
  runs?: number;
  random?: () => number;
  units?: UnitCatalog;
  rates: Rates;
  /** shield domes as ship shields (no effect on fleets, kept for the engine input) */
  bigShields?: boolean;
}

/** Battles of the fleet against one kind and size; each run draws its own share like the game. */
export function combatOutcome(fight: Fight, kind: EnemyKind, size: Size, fleet: Fleet, research: Record<string, number>, options: CombatOptions): CombatOutcome {
  const { runs = 20, random = Math.random, units = activeUnits(), rates } = options;
  const rule = ENCOUNTERS[kind][size];
  const settings = { ...DEFAULT_SIM_SETTINGS, bigShields: !!options.bigShields };
  const own = Object.fromEntries(Object.entries(fleet).filter(([, n]) => n > 0));
  const out: CombatOutcome = {
    kind,
    size,
    runs: 0,
    win: 0,
    wipe: 0,
    lost: {},
    lostCost: [0, 0, 0],
    lostMin: Infinity,
    lostMax: 0,
    enemy: enemyFleet(kind, size, own),
  };
  if (!Object.keys(own).length) return { ...out, lostMin: 0 };
  const n = Math.max(1, Math.floor(runs));
  for (let i = 0; i < n; i++) {
    const percent = rule.percent + randInt(random, -rule.spread, rule.spread);
    const setup = {
      attackers: [{ units: own, research }],
      defenders: [{ units: enemyFleet(kind, size, own, percent), research: enemyResearch(kind, research) }],
    };
    const { run } = runBattle(fight, setup, settings, random, units);
    out.runs++;
    if (run.winner === 'attacker') out.win++;
    const fleetOut = run.attackers[0];
    if (!Object.values(fleetOut.remaining).some((v) => v > 0)) out.wipe++;
    for (const [id, v] of Object.entries(fleetOut.lost)) if (v > 0) out.lost[id] = (out.lost[id] ?? 0) + v;
    const lost = run.lostResources.attacker;
    out.lostCost[0] += lost.metal;
    out.lostCost[1] += lost.crystal;
    out.lostCost[2] += lost.deuterium;
    const value = dse([lost.metal, lost.crystal, lost.deuterium], rates);
    out.lostMin = Math.min(out.lostMin, value);
    out.lostMax = Math.max(out.lostMax, value);
  }
  out.win /= n;
  out.wipe /= n;
  for (const id of Object.keys(out.lost)) out.lost[id] /= n;
  out.lostCost = out.lostCost.map((v) => v / n) as [number, number, number];
  return out;
}

export type CombatOutcomes = Partial<Record<string, CombatOutcome>>;

/** Battles against all six encounters, keyed like the deck cards (`Pirates:Small`, …). */
export function combatOutcomes(fight: Fight, fleet: Fleet, research: Record<string, number>, options: CombatOptions): CombatOutcomes {
  const out: CombatOutcomes = {};
  for (const kind of ENEMY_KINDS) {
    for (const size of ['Small', 'Medium', 'Big'] as const) out[`${kind}:${size}`] = combatOutcome(fight, kind, size, fleet, research, options);
  }
  return out;
}
