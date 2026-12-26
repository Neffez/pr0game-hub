/**
 * The next wave of a member's expeditions, shared by the hub's planner (Web Worker) and the plan API (battle worker of
 * the server): start bodies of the newest empire page with the ships on them and on returning expeditions, the group's
 * expeditions per system, the target system, the job of the optimizer (`prepareWave`), its run with the battles
 * (`runWave`) and the link into the expedition calculator.
 */
import { DEFAULT_DECK, type DeckCard } from '@pr0hub/core/deck';
import { TOOL_HASH, toolsHash, UNITS_HASH, type UniverseSettings } from '@pr0hub/core/universe';
import type { UnitCatalog } from '@pr0hub/core/units';
import type { Fight } from '@pr0hub/battle';
import { drivesFromResearch } from '@pr0hub/flight';
import { capTier, DEFAULT_RATES, expoPoints, fleetPoints, type Fleet, type Rates } from './caps.js';
import { combatOutcomes } from './combat.js';
import { evaluate, waveDepletion, type ExpoSettings } from './evaluate.js';
import { applyShipChoice, ESCORT_SHIPS, optimizeFleet, perExpedition, sendable, type Candidate, type CargoTarget, type Goal, type LeadChoice } from './optimize.js';
import { nextDeck } from './plan.js';
import { expeditionTrip, nextTime, nightTrip, type NightOptions, type TripInput } from './trip.js';

export type Coords3 = [number, number, number];

/** Game mission id of an expedition. */
export const EXPEDITION_MISSION = 15;
/** Research the planner uses: battle (weapons, shields, armour), drives, fuel efficiency, astrophysics. */
export const PLAN_TECHS = [109, 110, 111, 115, 117, 118, 134, 124] as const;
const ASTRO = 124;
/** Expeditions to a system within 24 hours before it can be depleted (the 11th draws "nothing" by chance). */
export const FREE_TRAFFIC = 10;

/** A position of the empire to start from: its moon when it has one (no phalanx sees it), else the planet. */
export interface StartBody {
  key: string;
  coords: Coords3;
  moon: boolean;
  name: string;
  /** ships on the planet and its moon */
  ships: Fleet;
  /** ships of own expeditions returning there (flying when the empire page was taken) */
  flying: Fleet;
}

interface PageCoords {
  g: number;
  s: number;
  p: number;
}

/** The parts of a synced empire page the planner reads. */
export interface EmpireInput {
  /** epoch seconds of the page */
  time: number;
  planets: readonly { name: string; coords: PageCoords; type: string; values: Record<string, number> }[];
  research: Record<string, number>;
}

/** A line of a synced fleet list (the game overview's events). */
export interface FleetLine {
  owner: string;
  mission: number | null;
  phase: string;
  from: { coords: PageCoords } | null;
  to: { coords: PageCoords } | null;
  ships: Record<string, number>;
  arrival: number;
}

const shipsOf = (values: Record<string, number>, units: UnitCatalog): Fleet => {
  const out: Fleet = {};
  for (const [id, n] of Object.entries(values)) if (units.drives[id] && n > 0) out[id] = n;
  return out;
};

export const addFleet = (a: Fleet, b: Fleet): Fleet => {
  const out: Fleet = { ...a };
  for (const [id, n] of Object.entries(b)) if (n > 0) out[id] = (out[id] ?? 0) + n;
  return out;
};

/**
 * Start bodies of the newest empire page, most expedition points first. Each position starts from its moon when it
 * has one; the planet's ships count too (moved over to the moon). Own expeditions of the fleet list that were still
 * flying at the empire page's time come back to the position they started from.
 */
export function startBodies(empire: Pick<EmpireInput, 'time' | 'planets'> | null, fleets: readonly FleetLine[], units: UnitCatalog): StartBody[] {
  if (!empire) return [];
  const byPos = new Map<string, StartBody>();
  for (const p of empire.planets) {
    const c: Coords3 = [p.coords.g, p.coords.s, p.coords.p];
    const key = c.join(':');
    const body = byPos.get(key) ?? { key, coords: c, moon: false, name: p.name, ships: {}, flying: {} };
    body.ships = addFleet(body.ships, shipsOf(p.values, units));
    if (p.type === 'moon') {
      body.moon = true;
      body.name = p.name;
    }
    byPos.set(key, body);
  }
  // one flight shows as several lines (out, hold, return): the return line brings the ships home ("to"); out and hold
  // lines ("from" is home) count only for flights whose return the list does not show
  const pos = (b: { coords: PageCoords } | null) => (b ? `${b.coords.g}:${b.coords.s}:${b.coords.p}` : '');
  const expos = fleets.filter((f) => f.owner === 'own' && f.mission === EXPEDITION_MISSION && f.arrival > empire.time);
  const returning = new Set(expos.filter((f) => f.phase === 'return').map((f) => `${pos(f.to)}|${pos(f.from)}`));
  for (const f of expos) {
    const home = f.phase === 'return' ? pos(f.to) : pos(f.from);
    if (f.phase !== 'return' && returning.has(`${home}|${pos(f.to)}`)) continue;
    const body = byPos.get(home);
    if (body) body.flying = addFleet(body.flying, shipsOf(f.ships, units));
  }
  const points = (b: StartBody) => fleetPoints(addFleet(b.ships, b.flying), units);
  return [...byPos.values()].sort((a, b) => points(b) - points(a));
}

/** Expeditions per system ("g:s") of the group's list (the last 24 hours). */
export function groupTraffic(list: readonly { g?: number | null; s?: number | null }[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const e of list) if (e.g != null && e.s != null) out.set(`${e.g}:${e.s}`, (out.get(`${e.g}:${e.s}`) ?? 0) + 1);
  return out;
}

/**
 * Target system of a wave of `wave` expeditions: the start system while the group's expeditions there and the wave
 * stay within the free traffic, else the nearest system of the galaxy that does (searching both directions, wrapping
 * around in circular universes); the start system when none is found.
 */
export function pickTarget(start: Coords3, traffic: Map<string, number>, wave: number, u: Pick<UniverseSettings, 'systems' | 'circularSystems'>): [number, number] {
  const [g, s] = start;
  const fits = (sys: number) => (traffic.get(`${g}:${sys}`) ?? 0) + wave <= FREE_TRAFFIC;
  if (fits(s)) return [g, s];
  for (let d = 1; d < u.systems; d++) {
    for (const sys of [s - d, s + d]) {
      let n = sys;
      if (u.circularSystems) n = ((((n - 1) % u.systems) + u.systems) % u.systems) + 1;
      if (n >= 1 && n <= u.systems && fits(n)) return [g, n];
    }
  }
  return [g, s];
}

/** Expeditions the research allows at once (`getExpeditionLimit`). */
export const expeditionLimit = (research: Record<string, number>) => Math.floor(Math.sqrt(research[ASTRO] ?? 0));

/** Combat ships at hand that can fly as the escort (from the heavy fighter on, in the game's order). */
export const escortShips = (fleet: Fleet) => ESCORT_SHIPS.filter((id) => (fleet[id] ?? 0) > 0);

/** Expedition points of a fleet. */
export const pointsOf = (fleet: Fleet, units: UnitCatalog) => Object.entries(fleet).reduce((s, [id, n]) => s + n * expoPoints(id, units), 0);

/** Deck cards of a deck state in the shape of the expedition package (remaining counts). */
export const remainingCards = (cards: readonly { type: string; size: string; remaining: number }[]): DeckCard[] =>
  cards.map((c) => ({ type: c.type as DeckCard['type'], size: c.size as DeckCard['size'], count: Math.max(0, c.remaining) }));

/** Offset of a time zone from UTC at an instant, in seconds. */
function zoneOffset(epoch: number, timeZone: string): number {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' })
      .formatToParts(new Date(epoch * 1000))
      .map((p) => [p.type, Number(p.value)]),
  );
  return (Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second) / 1000) - epoch;
}

/**
 * Next time of day "HH:MM" after `now` (epoch seconds): in the given time zone (the universe's, on the server), else
 * in the local time of the runtime.
 */
export function wakeTime(hhmm: string, now: number, timeZone?: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  if (!timeZone) return nextTime(hhmm, now);
  const local = new Date((now + zoneOffset(now, timeZone)) * 1000);
  for (let day = 0; day <= 2; day++) {
    const wall = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() + day, h, m) / 1000;
    let t = wall - zoneOffset(wall, timeZone);
    t = wall - zoneOffset(t, timeZone);
    if (t > now) return t;
  }
  return now + 86400;
}

/** Settings of a wave the member chooses (the planner stores them per browser, the API takes them in its body). */
export interface WaveSettings {
  /** start position "g:s:p"; null: the one with most expedition points */
  start: string | null;
  /** expeditions of the wave; null: all expedition slots (with returning expeditions) or the free ones */
  slots: number | null;
  /** count the ships of own expeditions still flying */
  flying: boolean;
  /** ships not built yet, by id: counted on top of the ones at the start */
  planned: Fleet;
  /** the ships at hand (and the planned ones), or as many as needed of every ship: the best fleet for the cap and deck */
  pool: 'own' | 'any';
  goal: Goal;
  cargo: CargoTarget;
  probe: boolean;
  /** the one escort ship */
  lead: LeadChoice;
  /** found transporters and probes count with their build costs; false: they are worth nothing */
  transportFinds: boolean;
  /** holding block (1 … astrophysics) */
  hold: number;
  speed: number;
  /** night expedition: back no earlier than this time of day ("HH:MM"); hold and speed are chosen for it */
  night: string | null;
  /** ships the optimizer may use or not, by id (unset: transporters, light fighters, probe and escorts yes) */
  use: Record<string, boolean>;
  /** the cards left in the own deck, or the full deck (long-run average) */
  deck: 'remaining' | 'full';
  /** target "g:s"; null: picked by the group's traffic */
  target: string | null;
  /** points of the first player; null: from the synced statistics */
  topPoints: number | null;
}

export const DEFAULT_WAVE: WaveSettings = {
  start: null,
  slots: null,
  flying: true,
  planned: {},
  pool: 'own',
  goal: 'perHour',
  cargo: 'auto',
  probe: true,
  lead: 'auto',
  transportFinds: true,
  hold: 1,
  speed: 100,
  night: null,
  use: {},
  deck: 'remaining',
  target: null,
  topPoints: null,
};

/** Finds that count nothing without `transportFinds`: light and heavy cargo, spy probes. */
export const TRANSPORT_FINDS: readonly number[] = [202, 203, 210];

/** Ships of a kind per expedition with `pool: 'any'`: more than any cap or cargo target needs. */
export const ANY_AMOUNT = 100_000;

/** Everything the hub knows for a wave. */
export interface WaveData {
  empire: EmpireInput | null;
  fleets: readonly FleetLine[];
  /** first player's total points of the synced statistics */
  syncedTop: number | null;
  /** the member's deck state */
  deck: { cards: readonly { type: string; size: string; remaining: number }[]; remainingTotal: number } | null;
  /** the universe's deck (empty: the game's default) */
  fullDeck: readonly DeckCard[];
  /** the group's expeditions of the last 24 hours */
  expeditions: readonly { g?: number | null; s?: number | null }[];
  /** expedition slots taken and allowed (null: by the research) */
  slots: { used: number; max: number | null } | null;
  universe: UniverseSettings;
  rates: Rates;
  units: UnitCatalog;
  now: number;
  /** time zone of the night expedition's time of day; unset: the runtime's local time */
  timeZone?: string;
  /** battles per encounter for the best fleets */
  runs?: number;
}

/** Job of the optimizer: the ships of one expedition and everything to evaluate a fleet (plain data, can be posted). */
export interface WaveJob {
  available: Fleet;
  goal: Goal;
  cargo: CargoTarget;
  probe: boolean;
  lead: LeadChoice;
  fillers: number[];
  settings: Omit<ExpoSettings, 'units'>;
  trip: Omit<TripInput, 'units'>;
  night: NightOptions | null;
  research: Record<string, number>;
  bigShields: boolean;
  runs: number;
  /** fleets refined with battles */
  keep: number;
}

/** A prepared wave: what the planner shows around the search, and the job (null when nothing can be searched). */
export interface Wave {
  research: Record<string, number>;
  bodies: StartBody[];
  body: StartBody | null;
  /** ships at the start (with returning expeditions when counted) */
  stock: Fleet;
  /** `stock` and the planned ships, or `ANY_AMOUNT` of every ship per expedition: what the wave is searched from */
  ships: Fleet;
  /** expeditions of the wave, the slots by the research and the free ones */
  wave: number;
  slotMax: number;
  slotsFree: number;
  traffic: Map<string, number>;
  target: [number, number] | null;
  /** the group's expeditions of the last 24 hours in the target and in the start system */
  known: number;
  startKnown: number;
  topPoints: number;
  caps: ReturnType<typeof capTier>;
  /** the cards left in the deck count (else the full deck) */
  useRemaining: boolean;
  deckLeft: number;
  /** ships of one expedition after the member's choice, and the ones that fill up */
  choice: { available: Fleet; fillers: number[] };
  holdBlocks: number;
  job: WaveJob | null;
}

/** Puts a wave together from the hub's data and the member's settings. */
export function prepareWave(data: WaveData, settings: Partial<WaveSettings> = {}): Wave {
  const p: WaveSettings = { ...DEFAULT_WAVE, ...settings };
  const units = data.units;
  const research = data.empire?.research ?? {};
  const bodies = startBodies(data.empire, data.fleets, units);
  const body = bodies.find((b) => b.key === p.start) ?? bodies[0] ?? null;
  const stock = body ? (p.flying ? addFleet(body.ships, body.flying) : body.ships) : {};
  const slotMax = data.slots?.max ?? expeditionLimit(research);
  const slotsFree = Math.max(0, slotMax - (data.slots?.used ?? 0));
  const wave = Math.max(1, p.slots ?? (p.flying ? slotMax : slotsFree) ?? 1);
  const ships: Fleet = !body
    ? {}
    : p.pool === 'any'
      ? Object.fromEntries(Object.keys(units.drives).map((id) => [id, ANY_AMOUNT * wave]))
      : addFleet(stock, shipsOf(p.planned, units));
  const traffic = groupTraffic(data.expeditions);
  const manual = p.target?.match(/^(\d+):(\d+)$/);
  const target: [number, number] | null = !body ? null : manual ? [Number(manual[1]), Number(manual[2])] : pickTarget(body.coords, traffic, wave, data.universe);
  const known = target ? (traffic.get(target.join(':')) ?? 0) : 0;
  const startKnown = body ? (traffic.get(`${body.coords[0]}:${body.coords[1]}`) ?? 0) : 0;
  const topPoints = p.topPoints ?? data.syncedTop ?? 0;
  const fullDeck = data.fullDeck.length ? data.fullDeck : DEFAULT_DECK;
  const deckLeft = data.deck?.remainingTotal ?? 0;
  const useRemaining = p.deck === 'remaining' && !!data.deck && deckLeft > 0;
  const choice = applyShipChoice(perExpedition(ships, wave), p.use, units);
  const holdBlocks = Math.max(1, research[ASTRO] ?? 1);
  const base = { research, bodies, body, stock, ships, wave, slotMax, slotsFree, traffic, target, known, startKnown, topPoints, caps: capTier(topPoints), useRemaining, deckLeft, choice, holdBlocks };
  if (!body || !target || !topPoints || !sendable(choice.available)) return { ...base, job: null };
  const job: WaveJob = {
    available: choice.available,
    goal: p.goal,
    cargo: p.goal === 'cheapest' && p.cargo === 'auto' ? 'Big' : p.cargo,
    probe: p.probe,
    lead: p.lead,
    fillers: choice.fillers,
    settings: {
      topPoints,
      deck: useRemaining ? nextDeck(remainingCards(data.deck!.cards), wave, fullDeck) : [...fullDeck],
      depleted: waveDepletion(known, wave),
      rates: data.rates ?? DEFAULT_RATES,
      ...(p.transportFinds ? {} : { worthless: TRANSPORT_FINDS }),
    },
    // expedition hold multiplier 1: the hub has no setting for it
    trip: { universe: data.universe, positions: data.universe.positions, from: body.coords, target, drives: drivesFromResearch(research), speed: p.speed, stayHours: p.hold },
    night: p.night ? { start: data.now, wake: wakeTime(p.night, data.now, data.timeZone), maxBlock: holdBlocks } : null,
    research,
    bigShields: !!data.universe.bigShields,
    runs: data.runs ?? 20,
    // of every ship many fleets are close before the battles: more of them fight
    keep: p.pool === 'any' ? 16 : 6,
  };
  return { ...base, job };
}

export interface WaveResult {
  /** ranked, best first (the best `keep` refined with battles when they ran) */
  candidates: Candidate[];
  cargoNeeded: number;
  battles: boolean;
}

/** Runs the optimizer of a wave's job; with `fight` (the Battlerust engine) the best fleets are refined with battles. */
export function runWave(job: WaveJob, units: UnitCatalog, fight?: Fight | null): WaveResult {
  const settings = { ...job.settings, units };
  const trip = (fleet: Fleet) => (job.night ? nightTrip(fleet, { ...job.trip, units }, job.night) : expeditionTrip(fleet, { ...job.trip, units }));
  const rates = job.settings.rates ?? DEFAULT_RATES;
  const result = optimizeFleet({
    available: job.available,
    goal: job.goal,
    cargo: job.cargo,
    probe: job.probe,
    lead: job.lead,
    fillers: job.fillers,
    rates,
    units,
    keep: job.keep,
    evaluate: (fleet) => evaluate(fleet, settings, trip(fleet)),
    refine: fight
      ? (fleet) => evaluate(fleet, settings, trip(fleet), combatOutcomes(fight, fleet, job.research, { runs: job.runs, rates, units, bigShields: job.bigShields }))
      : undefined,
  });
  return { candidates: result.candidates.slice(0, 6), cargoNeeded: result.cargoNeeded, battles: !!fight };
}

const fleetText = (f: Fleet) =>
  Object.entries(f)
    .filter(([, n]) => n > 0)
    .map(([id, n]) => `${id}.${n}`)
    .join('-');

export interface CalcLinkInput {
  topPoints: number;
  from: Coords3;
  target: [number, number];
  hold: number;
  speed: number;
  night: string | null;
  /** other expeditions to the target within 24 hours */
  traffic: number;
  research: Record<string, number>;
  fleet: Fleet;
  available: Fleet;
  goal: Goal;
  cargo: CargoTarget;
  probe: boolean;
  lead: LeadChoice;
  use: Record<string, boolean>;
  slots: number;
  rate: { m: number; k: number } | null;
  /** the universe's own unit values (`uo` of the tools' links), '' without */
  units: string;
}

/** Link into the expedition calculator (its share link, see `encodeHash` of the tool). */
export function expoCalcLink(base: string, u: UniverseSettings, v: CalcLinkInput): string {
  const p = new URLSearchParams();
  p.set('tp', String(Math.round(v.topPoints)));
  p.set('f', v.from.join(':'));
  if (v.target[0] !== v.from[0] || v.target[1] !== v.from[1]) p.set('ts', v.target.join(':'));
  if (v.hold !== 1) p.set('h', String(v.hold));
  if (v.speed !== 100) p.set('sp', String(v.speed));
  if (v.night) p.set('n', v.night.replace(':', ''));
  if (v.traffic) p.set('tr', String(v.traffic));
  const research = fleetText(Object.fromEntries(PLAN_TECHS.filter((id) => v.research[id] != null).map((id) => [id, v.research[id]])));
  if (research) p.set('r', research);
  if (fleetText(v.fleet)) p.set('fl', fleetText(v.fleet));
  if (fleetText(v.available)) p.set('av', fleetText(v.available));
  const use = Object.entries(v.use).map(([id, on]) => `${id}.${on ? 1 : 0}`).join('-');
  if (use) p.set('u', use);
  p.set('o', [v.goal === 'cheapest' ? 'c' : 'h', v.cargo, v.probe ? 1 : 0, v.lead, v.slots].join('.'));
  for (const [key, value] of Object.entries(toolsHash(u))) p.set(key, String(value));
  if (v.rate) {
    p.set(TOOL_HASH.rate_metal, String(v.rate.m));
    p.set(TOOL_HASH.rate_crystal, String(v.rate.k));
  }
  if (v.units) p.set(UNITS_HASH, v.units);
  return `${base}#${p.toString()}`;
}
