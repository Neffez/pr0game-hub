/**
 * Expected outcome of one expedition: the chances of the deck cards (`ExpeditionDeckHandler`), the finds of each card
 * (`MissionCaseExpedition`), losses to pirates, aliens and black holes, the changed return of fast/slow cards and the
 * system's depletion. Values in DSE; per hour over the time the fleet is away (the expedition slot is taken).
 */
import { DEFAULT_DECK, type DeckCard } from '@pr0hub/core/deck';
import { activeUnits, type UnitCatalog } from '@pr0hub/core/units';
import {
  capTier,
  DEFAULT_RATES,
  dse,
  findableShips,
  fleetCargo,
  fleetCost,
  fleetPoints,
  leadShip,
  MIN_SHIP_FIND,
  RESOURCE_FACTORS,
  resourcePoints,
  SHIP_FACTORS,
  SIZES,
  type Fleet,
  type Finders,
  type Rates,
  type Size,
} from './caps.js';
import type { CombatOutcome, CombatOutcomes } from './combat.js';
import { randInt, seeded } from './random.js';

export type CardType = DeckCard['type'];

export interface ExpoSettings {
  /** total points of the first player */
  topPoints: number;
  /** the cards to draw from: the full deck (long-run average) or the cards left in a player's deck */
  deck?: readonly DeckCard[];
  /** chances of a resource find in percent (game config expo_ress_met_chance, …_crys_chance); deuterium the rest */
  metalChance?: number;
  crystalChance?: number;
  /** finder ships per findable ship (the game's expedition settings), default `DEFAULT_FINDERS` */
  finders?: Finders;
  /** expeditions to the target position within 24 hours, this one included (depletion) */
  traffic?: number;
  /** chance (0-1) that the system is depleted, instead of the one of `traffic` (e.g. averaged over a wave, see `waveDepletion`) */
  depleted?: number;
  rates?: Rates;
  units?: UnitCatalog;
}

/** Flight of the expedition: one-way seconds, holding seconds and deuterium. */
export interface Trip {
  oneWay: number;
  stay: number;
  fuel: number;
}

export interface EventOutcome {
  type: CardType;
  size: DeckCard['size'];
  /** no card drawn: the system was depleted */
  depleted?: boolean;
  /** chance (0-1) of this outcome */
  chance: number;
  /** expected resources found when it happens: metal, crystal, deuterium */
  resources: [number, number, number];
  /** chance (0-1) that the cargo space limits the find */
  capped: number;
  /** expected ships found when it happens */
  ships: Fleet;
  /** expected ships lost when it happens */
  lost: Fleet;
  /** DSE gained and lost when it happens */
  gain: number;
  loss: number;
  /** seconds the fleet is away when it happens */
  seconds: number;
  combat?: CombatOutcome;
}

export interface Evaluation {
  fleet: Fleet;
  points: number;
  cargo: number;
  caps: { ships: number; resources: number; next: number | null };
  /** the ship deciding the findable ships, and those ships */
  lead: number;
  findable: readonly number[];
  /** largest metal find per size (cargo not counted) */
  maxFind: Record<Size, number>;
  /** fleet value in DSE */
  value: number;
  trip: Trip;
  /** chance (0-1) that the system is depleted and nothing happens */
  depleted: number;
  events: EventOutcome[];
  expected: {
    resources: [number, number, number];
    ships: Fleet;
    lost: Fleet;
    /** DSE */
    gain: number;
    loss: number;
    fuel: number;
    net: number;
  };
  /** expected hours away */
  hours: number;
  /** net DSE per hour away */
  perHour: number;
  /** all pirate and alien cards have a battle result */
  combatKnown: boolean;
}

/** Chance in percent that a depleted system gives nothing (`drawExpeditionEvent`). */
export function depletionPercent(traffic: number): number {
  if (traffic <= 10) return 0;
  if (traffic <= 25) return 25;
  if (traffic <= 50) return 50;
  return 75;
}

/** random_int(0, 100) < percent */
export const depletionChance = (traffic: number) => depletionPercent(traffic) / 101;

/** Return factor of fast and slow cards (`getSizeFactor`). */
export const TIME_FACTORS: Record<Size, number> = { Small: 2, Medium: 3, Big: 5 };

/** Seconds of the return flight after a fast (shorter) or slow (longer) card. */
export function returnSeconds(type: 'Fast' | 'Slow', size: Size, oneWay: number): number {
  const back = Math.floor(oneWay);
  const f = TIME_FACTORS[size];
  return type === 'Fast' ? Math.max(1, back - (3600 / 3) * f) : back + 3600 * f;
}

/** Expected resources of a resource card of a size with the fleet's points and cargo. */
export function resourceFind(size: Size, points: number, cargo: number, resCap: number, metalChance = 50, crystalChance = 33) {
  const [lo, hi] = RESOURCE_FACTORS[size];
  const p = resourcePoints(points, resCap);
  const kinds: [number, number][] = [
    [metalChance / 100, 1],
    [crystalChance / 100, 2],
    [Math.max(0, 100 - metalChance - crystalChance) / 100, 3],
  ];
  const resources: [number, number, number] = [0, 0, 0];
  let capped = 0;
  const steps = hi - lo + 1;
  for (let f = lo; f <= hi; f++) {
    kinds.forEach(([chance, divisor], r) => {
      if (!chance) return;
      const found = (f / divisor) * p;
      if (found > cargo) capped += chance / steps;
      resources[r] += (chance / steps) * Math.max(0, Math.min(found, cargo));
    });
  }
  return { resources, capped };
}

const SHIP_SAMPLES = 800;
const shipCache = new Map<string, { ships: Fleet; cost: [number, number, number] }>();

/**
 * One ship find (`determineFoundShips`): ships drawn at random from the findable ones, a random number of each up to
 * what the value left buys, until three draws found nothing (and at least one ship was found) or the value is used up.
 */
export function drawShips(value: number, findable: readonly number[], units: UnitCatalog, random: () => number): Fleet {
  const found: Fleet = {};
  let upper = 3;
  let remaining = value;
  let any = false;
  for (let guard = 0; guard < 10000 && ((findable.length && upper > 0) || !any); guard++) {
    const id = findable[randInt(random, 0, findable.length - 1)];
    const cost = units.units[id]?.cost;
    const price = cost ? cost[0] + cost[1] : 0;
    const max = price > 0 ? Math.floor(remaining / price) : 0;
    const count = max > 0 ? randInt(random, 0, max) : 0;
    if (max <= 0 || count <= 0) {
      upper--;
      continue;
    }
    found[id] = (found[id] ?? 0) + count;
    any = true;
    remaining -= count * price;
    if (remaining <= 0) break;
  }
  return found;
}

/**
 * Expected ships of a ship card (sampled with a fixed seed, so a fleet always gets the same answer): the find is
 * worth the size factor times the fleet's points within the ship cap, at least 10,000.
 */
export function shipFind(size: Size, points: number, shipCap: number, findable: readonly number[], units: UnitCatalog = activeUnits()) {
  const capped = Math.min(points, shipCap);
  // below the cap points are rounded to 1 %, so fleets of nearly the same size share the samples
  const step = capped < shipCap ? Math.max(1, Math.round(capped / 100)) : 1;
  const key = `${size}|${Math.round(capped / step) * step}|${findable.join(',')}|${units.key}`;
  const hit = shipCache.get(key);
  if (hit) return hit;
  const random = seeded(0x5eed + capped);
  const [lo, hi] = SHIP_FACTORS[size];
  const ships: Fleet = {};
  for (let i = 0; i < SHIP_SAMPLES; i++) {
    const value = Math.max(Math.round(randInt(random, lo, hi) * capped), MIN_SHIP_FIND);
    for (const [id, n] of Object.entries(drawShips(value, findable, units, random))) ships[id] = (ships[id] ?? 0) + n / SHIP_SAMPLES;
  }
  const result = { ships, cost: fleetCost(ships, units) };
  if (shipCache.size > 5000) shipCache.clear();
  shipCache.set(key, result);
  return result;
}

const isSize = (s: string): s is Size => (SIZES as readonly string[]).includes(s);

/** Expected outcome of sending `fleet` (combat losses from `combat`, keyed `Pirates:Small` …; unknown ones count 0). */
export function evaluate(fleet: Fleet, settings: ExpoSettings, trip: Trip, combat: CombatOutcomes = {}): Evaluation {
  const units = settings.units ?? activeUnits();
  const rates = settings.rates ?? DEFAULT_RATES;
  const clean: Fleet = Object.fromEntries(Object.entries(fleet).filter(([, n]) => n > 0));
  const points = fleetPoints(clean, units);
  const cargo = fleetCargo(clean, units);
  const caps = capTier(settings.topPoints);
  const findable = findableShips(clean, settings.finders);
  const value = dse(fleetCost(clean, units), rates);
  const deck = (settings.deck ?? DEFAULT_DECK).filter((c) => c.count > 0);
  const total = deck.reduce((s, c) => s + c.count, 0);
  const depleted = settings.depleted ?? depletionChance(settings.traffic ?? 0);
  const back = Math.floor(trip.oneWay);
  const out = Math.floor(trip.oneWay) + trip.stay;
  const home = out + back;
  let combatKnown = true;

  const events: EventOutcome[] = [];
  const blank = (type: CardType, size: DeckCard['size'], chance: number): EventOutcome => ({
    type,
    size,
    chance,
    resources: [0, 0, 0],
    capped: 0,
    ships: {},
    lost: {},
    gain: 0,
    loss: 0,
    seconds: home,
  });
  if (depleted > 0) events.push({ ...blank('Nothing', 'None', depleted), depleted: true });
  for (const card of deck) {
    const e = blank(card.type, card.size, total ? (card.count / total) * (1 - depleted) : 0);
    const size = isSize(card.size) ? card.size : null;
    if (card.type === 'Res' && size) {
      const find = resourceFind(size, points, cargo, caps.resources, settings.metalChance, settings.crystalChance);
      e.resources = find.resources;
      e.capped = find.capped;
      e.gain = dse(find.resources, rates);
    } else if (card.type === 'Ships' && size) {
      const find = shipFind(size, points, caps.ships, findable, units);
      e.ships = find.ships;
      e.gain = dse(find.cost, rates);
    } else if ((card.type === 'Pirates' || card.type === 'Aliens') && size) {
      const c = combat[`${card.type}:${size}`];
      if (c) {
        e.combat = c;
        e.lost = c.lost;
        e.loss = dse(c.lostCost, rates);
        e.seconds = home - c.wipe * back;
      } else combatKnown = false;
    } else if ((card.type === 'Fast' || card.type === 'Slow') && size) {
      e.seconds = out + returnSeconds(card.type, size, trip.oneWay);
    } else if (card.type === 'BlackHole') {
      e.lost = { ...clean };
      e.loss = value;
      e.seconds = out;
    }
    events.push(e);
  }

  const expected: Evaluation['expected'] = { resources: [0, 0, 0], ships: {}, lost: {}, gain: 0, loss: 0, fuel: trip.fuel, net: 0 };
  let seconds = 0;
  for (const e of events) {
    for (let r = 0; r < 3; r++) expected.resources[r] += e.chance * e.resources[r];
    for (const [id, n] of Object.entries(e.ships)) expected.ships[id] = (expected.ships[id] ?? 0) + e.chance * n;
    for (const [id, n] of Object.entries(e.lost)) expected.lost[id] = (expected.lost[id] ?? 0) + e.chance * n;
    expected.gain += e.chance * e.gain;
    expected.loss += e.chance * e.loss;
    seconds += e.chance * e.seconds;
  }
  expected.net = expected.gain - expected.loss - trip.fuel;
  const hours = seconds / 3600;
  return {
    fleet: clean,
    points,
    cargo,
    caps,
    lead: leadShip(clean, settings.finders),
    findable,
    maxFind: {
      Small: RESOURCE_FACTORS.Small[1] * resourcePoints(points, caps.resources),
      Medium: RESOURCE_FACTORS.Medium[1] * resourcePoints(points, caps.resources),
      Big: RESOURCE_FACTORS.Big[1] * resourcePoints(points, caps.resources),
    },
    value,
    trip,
    depleted,
    events,
    expected,
    hours,
    perHour: hours > 0 ? expected.net / hours : 0,
    combatKnown,
  };
}
