/**
 * Glue of the expedition calculator on top of @pr0hub/expedition: state, share link, pasted empire page, the trip of
 * the tools' universe settings and the evaluation.
 */
import {
  capTier,
  evaluate,
  expeditionTrip,
  expoPoints,
  nextTime,
  nightTrip,
  stayHours,
  type CargoTarget,
  type CombatOutcomes,
  type Evaluation,
  type ExpoSettings,
  type Fleet,
  type Goal,
  type NightOptions,
  type TripDetails,
  type TripInput,
} from '@pr0hub/expedition';
import { parseEmpireText } from '@pr0hub/core/messages';
import { activeUnits, type UnitCatalog } from '@pr0hub/core/units';
import { drivesFromResearch } from '@pr0hub/flight';
import { universe, type UniSettings } from './core';

export { capTier, expoPoints, nextTime };
export { elementName } from './missile';

export type Coords3 = [number, number, number];

/** Research the calculator uses: battle (weapons, shields, armour), drives, fuel efficiency, astrophysics. */
export const COMBAT_TECHS = [109, 110, 111] as const;
export const DRIVE_TECHS = [115, 117, 118, 134] as const;
export const ASTRO = 124;
const TECHS = [...COMBAT_TECHS, ...DRIVE_TECHS, ASTRO];

export const GOALS: readonly Goal[] = ['perHour', 'cheapest'];
export const CARGO_TARGETS: readonly CargoTarget[] = ['Big', 'Medium', 'Small', 'auto'];

/** A planet or moon of a pasted empire page with its ships. */
export interface PastedPlanet {
  name: string;
  coords: Coords3;
  moon: boolean;
  ships: Fleet;
}

export interface ExpoState {
  /** total points of the first player */
  topPoints: number;
  /** start planet */
  from: Coords3 | null;
  /** target galaxy and system; null: the start system */
  target: [number, number] | null;
  /** holding block of the game's selection (1 … astrophysics) */
  hold: number;
  /** speed step 10-100 */
  speed: number;
  /** night expedition: back no earlier than this local time ("HH:MM"); hold and speed are chosen for it */
  night: string | null;
  /** expeditions of other players to the target position within the last 24 hours */
  traffic: number;
  /** target systems flown to in turn (the own repeated waves deplete each of them) */
  systems: number;
  /** resource find chances in percent (game config), deuterium the rest */
  metalChance: number;
  crystalChance: number;
  research: Record<string, number>;
  /** the fleet to send */
  fleet: Fleet;
  /** ships at hand for the optimizer */
  available: Fleet;
  goal: Goal;
  cargo: CargoTarget;
  probe: boolean;
  /** escort raising the findable ships: auto, none or a ship id */
  lead: 'auto' | 'none' | number;
  /** ships the optimizer may use or not, by id (unset: transporters, light fighters, probe and escorts yes) */
  use: Record<string, boolean>;
  /** expeditions sent at once (the ships at hand are split) */
  slots: number;
  /** planets of the last pasted empire page (kept locally, not in links) */
  planets: PastedPlanet[];
}

export const DEFAULT_TOP_POINTS = 10_000_000;

export const emptyState = (): ExpoState => ({
  topPoints: DEFAULT_TOP_POINTS,
  from: null,
  target: null,
  hold: 1,
  speed: 100,
  night: null,
  traffic: 0,
  systems: 1,
  metalChance: 50,
  crystalChance: 33,
  research: {},
  fleet: {},
  available: {},
  goal: 'perHour',
  cargo: 'Big',
  probe: true,
  lead: 'auto',
  use: {},
  slots: 1,
  planets: [],
});

const int = (v: unknown, min = 0, max = Number.MAX_SAFE_INTEGER) => {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : min;
};

function cleanCoords(v: unknown): Coords3 | null {
  return Array.isArray(v) && v.length === 3 && v.every((n) => Number.isInteger(n) && n > 0) ? [v[0], v[1], v[2]] : null;
}

function cleanFleet(v: unknown): Fleet {
  const out: Fleet = {};
  if (!v || typeof v !== 'object') return out;
  for (const [id, n] of Object.entries(v as Record<string, unknown>)) {
    const amount = int(n);
    if (/^\d+$/.test(id) && Number(id) >= 200 && Number(id) < 300 && amount > 0) out[id] = amount;
  }
  return out;
}

/** A stored or linked state with every field valid. */
export function cleanState(raw: unknown): ExpoState {
  const s = emptyState();
  if (!raw || typeof raw !== 'object') return s;
  const r = raw as Partial<Record<keyof ExpoState, unknown>>;
  if (r.topPoints !== undefined) s.topPoints = int(r.topPoints);
  s.from = cleanCoords(r.from);
  s.target = Array.isArray(r.target) && r.target.length === 2 && r.target.every((n) => Number.isInteger(n) && n > 0) ? [r.target[0], r.target[1]] : null;
  if (r.hold !== undefined) s.hold = int(r.hold, 1, 99);
  if (r.speed !== undefined) s.speed = Math.round(int(r.speed, 10, 100) / 10) * 10;
  s.night = typeof r.night === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(r.night) ? r.night : null;
  s.traffic = int(r.traffic, 0, 999);
  if (r.systems !== undefined) s.systems = int(r.systems, 1, 99);
  if (r.metalChance !== undefined) s.metalChance = int(r.metalChance, 0, 100);
  if (r.crystalChance !== undefined) s.crystalChance = int(r.crystalChance, 0, 100 - s.metalChance);
  if (r.research && typeof r.research === 'object') {
    for (const id of TECHS) {
      const v = (r.research as Record<string, unknown>)[id];
      if (v !== undefined) s.research[id] = int(v, 0, 99);
    }
  }
  s.fleet = cleanFleet(r.fleet);
  s.available = cleanFleet(r.available);
  if (GOALS.includes(r.goal as Goal)) s.goal = r.goal as Goal;
  if (CARGO_TARGETS.includes(r.cargo as CargoTarget)) s.cargo = r.cargo as CargoTarget;
  if (r.probe !== undefined) s.probe = !!r.probe;
  if (r.lead === 'none' || r.lead === 'auto') s.lead = r.lead;
  else if (Number.isInteger(r.lead) && (r.lead as number) >= 200 && (r.lead as number) < 300) s.lead = r.lead as number;
  if (r.slots !== undefined) s.slots = int(r.slots, 1, 99);
  if (r.use && typeof r.use === 'object') {
    for (const [id, v] of Object.entries(r.use as Record<string, unknown>)) if (/^2\d\d$/.test(id) && typeof v === 'boolean') s.use[id] = v;
  }
  if (Array.isArray(r.planets)) {
    s.planets = r.planets
      .map((p) => {
        const c = cleanCoords(p?.coords);
        return c ? { name: String(p.name ?? '').slice(0, 60), coords: c, moon: !!p.moon, ships: cleanFleet(p.ships) } : null;
      })
      .filter((p): p is PastedPlanet => !!p)
      .slice(0, 40);
  }
  return s;
}

// ---- share link -------------------------------------------------------------------------------------------------

const fleetText = (f: Fleet) =>
  Object.entries(f)
    .filter(([, n]) => n > 0)
    .map(([id, n]) => `${id}.${n}`)
    .join('-');

function parseFleetText(text: string | null): Fleet {
  const out: Fleet = {};
  for (const part of String(text ?? '').split('-')) {
    const m = part.match(/^(\d+)\.(\d+)$/);
    if (m) out[m[1]] = Number(m[2]);
  }
  return cleanFleet(out);
}

/** Hash of the state (without the pasted planets); `uni`: the universe values by hash key. */
export function encodeHash(s: ExpoState, uni: Record<string, number> = {}): string {
  const p = new URLSearchParams();
  p.set('tp', String(s.topPoints));
  if (s.from) p.set('f', s.from.join(':'));
  if (s.target) p.set('ts', s.target.join(':'));
  if (s.hold !== 1) p.set('h', String(s.hold));
  if (s.speed !== 100) p.set('sp', String(s.speed));
  if (s.night) p.set('n', s.night.replace(':', ''));
  if (s.traffic) p.set('tr', String(s.traffic));
  if (s.systems !== 1) p.set('sy', String(s.systems));
  if (s.metalChance !== 50 || s.crystalChance !== 33) p.set('rc', `${s.metalChance}.${s.crystalChance}`);
  const research = fleetText(s.research);
  if (research) p.set('r', research);
  if (fleetText(s.fleet)) p.set('fl', fleetText(s.fleet));
  if (fleetText(s.available)) p.set('av', fleetText(s.available));
  const use = Object.entries(s.use).map(([id, v]) => `${id}.${v ? 1 : 0}`).join('-');
  if (use) p.set('u', use);
  p.set('o', [s.goal === 'cheapest' ? 'c' : 'h', s.cargo, s.probe ? 1 : 0, s.lead, s.slots].join('.'));
  for (const [k, v] of Object.entries(uni)) p.set(k, String(v));
  return p.toString();
}

/** Applies a share link to `s`; false when the hash is not one of the calculator's. */
export function applyHash(s: ExpoState, hash: string): boolean {
  const p = new URLSearchParams(hash);
  if (!p.has('tp')) return false;
  const coords = (text: string | null) => (text ? text.split(':').map(Number) : null);
  const research: Record<string, number> = {};
  for (const part of String(p.get('r') ?? '').split('-')) {
    const m = part.match(/^(\d+)\.(\d+)$/);
    if (m) research[m[1]] = Number(m[2]);
  }
  const [goal, cargo, probe, lead, slots] = String(p.get('o') ?? '').split('.');
  const [mc, cc] = String(p.get('rc') ?? '50.33').split('.');
  const next = cleanState({
    ...s,
    topPoints: p.get('tp'),
    from: coords(p.get('f')),
    target: coords(p.get('ts')),
    hold: p.get('h') ?? 1,
    speed: p.get('sp') ?? 100,
    night: p.get('n') ? `${p.get('n')!.slice(0, 2)}:${p.get('n')!.slice(2, 4)}` : null,
    traffic: p.get('tr') ?? 0,
    systems: p.get('sy') ?? 1,
    metalChance: mc,
    crystalChance: cc,
    research,
    fleet: parseFleetText(p.get('fl')),
    available: parseFleetText(p.get('av')),
    use: Object.fromEntries(String(p.get('u') ?? '').split('-').map((x) => x.split('.')).filter((x) => x.length === 2).map(([id, v]) => [id, v === '1'])),
    goal: goal === 'c' ? 'cheapest' : 'perHour',
    cargo,
    probe: probe !== '0',
    lead: lead === 'auto' || lead === 'none' ? lead : Number(lead),
    slots: slots ?? 1,
  });
  Object.assign(s, next, { planets: s.planets });
  return true;
}

// ---- pasted empire page -----------------------------------------------------------------------------------------

export interface PasteResult {
  ok: boolean;
  planets: number;
  research: boolean;
}

/**
 * An empire page (copied text) fills the research and the planets with their ships; the planet with the most
 * expedition points becomes the start and its ships the ships at hand.
 */
export function applyEmpire(s: ExpoState, text: string, units: UnitCatalog = activeUnits()): PasteResult {
  const empire = parseEmpireText(text);
  if (!empire || !empire.planets.length) return { ok: false, planets: 0, research: false };
  const planets: PastedPlanet[] = empire.planets.map((p) => {
    const ships: Fleet = {};
    for (const [id, n] of Object.entries(p.values)) if (Number(id) >= 200 && Number(id) < 300 && n > 0 && units.drives[id]) ships[id] = n;
    return { name: p.name, coords: [p.coords.g, p.coords.s, p.coords.p], moon: p.type === 'moon', ships };
  });
  s.planets = planets;
  const hasResearch = Object.keys(empire.research).length > 0;
  for (const id of TECHS) if (empire.research[id] !== undefined) s.research[id] = empire.research[id];
  const points = (f: Fleet) => Object.entries(f).reduce((sum, [id, n]) => sum + n * expoPoints(id, units), 0);
  const best = planets.reduce((a, b) => (points(b.ships) > points(a.ships) ? b : a));
  pickPlanet(s, planets.indexOf(best));
  return { ok: true, planets: planets.length, research: hasResearch };
}

/** Takes a pasted planet as start and its ships as the ships at hand. */
export function pickPlanet(s: ExpoState, index: number): void {
  const p = s.planets[index];
  if (!p) return;
  s.from = [...p.coords];
  s.available = { ...p.ships };
}

/** Index of the pasted planet the state starts from, -1 when none. */
export function planetIndex(s: ExpoState): number {
  return s.planets.findIndex((p) => s.from && p.coords.every((v, i) => v === s.from![i]) && JSON.stringify(p.ships) === JSON.stringify(s.available));
}

// ---- evaluation -------------------------------------------------------------------------------------------------

export interface ToolUni extends UniSettings {
  rate_metal: number;
  rate_crystal: number;
  big_shields: number;
}

/**
 * Expedition settings of the state (the full deck: the long-run average). The fleet flies again whenever it is back
 * (a night expedition once a day), `slots` expeditions at once, so its own earlier waves count to the depletion.
 */
export function expoSettings(s: ExpoState, u: ToolUni, units: UnitCatalog = activeUnits()): ExpoSettings {
  return {
    topPoints: s.topPoints,
    metalChance: s.metalChance,
    crystalChance: s.crystalChance,
    traffic: s.traffic + 1,
    repeat: { others: s.traffic, wave: s.slots, systems: s.systems, ...(s.night ? { wavesPerDay: 1 } : {}) },
    rates: { metal: Number(u.rate_metal) || 1, crystal: Number(u.rate_crystal) || 1 },
    units,
  };
}

/** Flight of the state's expedition; without a start planet a flight within the system from position 1. */
export function tripInput(s: ExpoState, u: ToolUni, units: UnitCatalog = activeUnits()): TripInput {
  return {
    universe: universe(u),
    positions: Number(u.max_planets) || 15,
    from: s.from ?? [1, 1, 1],
    target: s.target,
    drives: drivesFromResearch(s.research),
    speed: s.speed,
    stayHours: stayHours(s.hold, Number(u.expo_hold_multiplier) || 1),
    honorBoost: Number(u.honor_boost) || 1,
    units,
  };
}

/** Night expedition of the state sent now, null without one. */
export function nightOptions(s: ExpoState, u: ToolUni, now = Math.floor(Date.now() / 1000)): NightOptions | null {
  if (!s.night) return null;
  return { start: now, wake: nextTime(s.night, now), maxBlock: holdBlocks(s), holdMultiplier: Number(u.expo_hold_multiplier) || 1 };
}

/** Flight of a fleet: the chosen hold and speed, or for a night expedition the ones that return after waking up. */
export function stateTrip(fleet: Fleet, s: ExpoState, u: ToolUni, units: UnitCatalog = activeUnits()): TripDetails & Partial<{ hold: number; speed: number; back: number; reaches: boolean }> {
  const input = tripInput(s, u, units);
  const night = nightOptions(s, u);
  return night ? nightTrip(fleet, input, night) : expeditionTrip(fleet, input);
}

/** Expected outcome of the state's fleet (battles from `combat` when they ran). */
export function evaluateState(s: ExpoState, u: ToolUni, combat: CombatOutcomes = {}, fleet: Fleet = s.fleet): Evaluation {
  const units = activeUnits();
  return evaluate(fleet, expoSettings(s, u, units), stateTrip(fleet, s, u, units), combat);
}

/** Holding blocks the game offers (1 … astrophysics level, at least 1). */
export const holdBlocks = (s: ExpoState) => Math.max(1, s.research[ASTRO] ?? 0, s.hold);

/** Expedition slots of the astrophysics level (`getExpeditionLimit`). */
export const expeditionSlots = (s: ExpoState) => Math.floor(Math.sqrt(s.research[ASTRO] ?? 0));
