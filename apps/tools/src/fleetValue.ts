/* Fleet value calculator: the value of fleets in deuterium standard units (DSE) at a market rate, several fleets with
   their losses, share link and the pasted pages (battle report, fleet blocks of a report or simulation, spy reports,
   empire page, marketplace, plain "name amount" lines). */
import { isCombatReportText, parseCombatReportText } from '@pr0hub/core/combat';
import type { FleetPage } from '@pr0hub/core/fleetPages';
import { parseSpyReportsText, spyValues, type SpyReportRecord } from '@pr0hub/core/spy';
import { isMarketplaceText, parseEmpireText, parseMarketplaceText, type EmpireRecord } from '@pr0hub/core/messages';
import { idByName, idByShortName } from '@pr0hub/core/tech';
import { activeUnits, isUnitId, type UnitCatalog } from '@pr0hub/core/units';

/** Metal and crystal worth one deuterium. */
export interface Rate {
  m: number;
  k: number;
}

export type Side = 'attacker' | 'defender';
export type Amounts = Record<number, number>;

export interface Fleet {
  name: string;
  side: Side | null;
  /** unit id -> amount (before the battle) */
  ships: Amounts;
  /** after the battle (repaired defense counted back), null without a battle */
  end: Amounts | null;
}

export interface FleetValueState {
  fleets: Fleet[];
  /** index of the fleet in the editor */
  active: number;
  /** count defense and missiles too */
  defense: boolean;
}

export const MAX_FLEETS = 30;
export const MAX_NAME = 40;
/** Rates of the tools' universe settings (`BATTLE_UNI_DEFAULTS` in ../shared/uni.js). */
export const DEFAULT_RATE: Rate = { m: 2.8, k: 0.8 };

export function emptyFleet(name = ''): Fleet {
  return { name, side: null, ships: {}, end: null };
}

export function emptyState(): FleetValueState {
  return { fleets: [emptyFleet()], active: 0, defense: false };
}

// ---- value ------------------------------------------------------------------------------------------------------

export const isShip = (id: number) => id >= 200 && id < 300;

/** Value of resources in DSE: metal / rate.m + crystal / rate.k + deuterium. */
export function dse(m: number, k: number, d: number, rate: Rate): number {
  return m / rate.m + k / rate.k + d;
}

export interface Cost {
  m: number;
  k: number;
  d: number;
  dse: number;
}

export interface ValueRow extends Cost {
  id: number;
  amount: number;
  /** one unit */
  unit: Cost;
}

export interface FleetValue extends Cost {
  rows: ValueRow[];
  ships: Cost;
  defense: Cost;
  amount: number;
}

const zero = (): Cost => ({ m: 0, k: 0, d: 0, dse: 0 });
const add = (a: Cost, b: Cost) => {
  a.m += b.m;
  a.k += b.k;
  a.d += b.d;
  a.dse += b.dse;
};

/** Value of one unit, undefined for an id the catalog does not know. */
export function unitValue(id: number, rate: Rate, units: UnitCatalog = activeUnits()): Cost | undefined {
  const u = units.units[id];
  if (!u) return undefined;
  const [m, k, d] = u.cost;
  return { m, k, d, dse: dse(m, k, d, rate) };
}

/** Value of amounts per unit; defense and missiles only with `withDefense`. Rows largest value first. */
export function fleetValue(amounts: Amounts, rate: Rate, withDefense: boolean, units: UnitCatalog = activeUnits()): FleetValue {
  const total: FleetValue = { ...zero(), rows: [], ships: zero(), defense: zero(), amount: 0 };
  for (const [key, n] of Object.entries(amounts)) {
    const id = Number(key);
    if (!(n > 0) || (!isShip(id) && !withDefense)) continue;
    const unit = unitValue(id, rate, units);
    if (!unit) continue;
    const row: ValueRow = { id, amount: n, unit, m: unit.m * n, k: unit.k * n, d: unit.d * n, dse: unit.dse * n };
    total.rows.push(row);
    add(total, row);
    add(isShip(id) ? total.ships : total.defense, row);
    total.amount += n;
  }
  total.rows.sort((a, b) => b.dse - a.dse || a.id - b.id);
  return total;
}

/** Units lost in the battle (before minus after), {} without a battle. */
export function lostAmounts(f: Fleet): Amounts {
  if (!f.end) return {};
  const out: Amounts = {};
  for (const [key, n] of Object.entries(f.ships)) {
    const lost = n - (f.end[Number(key)] ?? 0);
    if (lost > 0) out[Number(key)] = lost;
  }
  return out;
}

// ---- pasted pages -----------------------------------------------------------------------------------------------

export interface PastedPlanet {
  name: string;
  coords: [number, number, number];
  moon: boolean;
  ships: Amounts;
}

export type PasteResult =
  | { kind: 'report'; fleets: Fleet[]; simulation: boolean }
  | { kind: 'fleets'; fleets: Fleet[] }
  /** fleets: one per spy report that shows ships or defense; seen: reports that show either section at all */
  | { kind: 'spy'; fleets: Fleet[]; reports: number; seen: number }
  | { kind: 'empire'; planets: PastedPlanet[]; flying: Amounts }
  /** exact: the marketplace's reference rate (page source), else estimated from the offers */
  | { kind: 'market'; rate: Partial<Rate>; exact: boolean }
  | { kind: 'none' };

const units200to599 = (values: Record<number, number>, units: UnitCatalog): Amounts => {
  const out: Amounts = {};
  for (const [key, n] of Object.entries(values)) {
    const id = Number(key);
    if (isUnitId(id) && units.units[id] && n > 0) out[id] = n;
  }
  return out;
};

const num = (raw: string | undefined): number | null => {
  const s = (raw ?? '').trim();
  if (!/^[\d.,]+$/.test(s)) return null;
  return Number(s.replace(/[.,]/g, ''));
};

// "Angreifer Rudolf ([3:200:1] (M))", "Verteidiger Nr.1 ([1:33:7] (P))"
const HEADER_RE = /^(Angreifer|Verteidiger|Attacker|Defender)\s+(.+?)\s*\((?:\[[^\]]*\]|[^)]*)\)/;
const SIM_NAME_RE = /^(?:Nr\.|No\.)\s*\d+$/;

/**
 * Fleet blocks of a battle report or the battle simulator without the report's start and end lines:
 * "Angreifer NAME (…)", then "Typ" + names and "Anzahl" + amounts. Only the first round (a new round starts when an
 * attacker follows a defender). Without a header a single "Typ … Anzahl …" block is one unnamed fleet.
 */
export function parseFleetBlocks(text: string, units: UnitCatalog = activeUnits()): Fleet[] {
  const tokens = text
    .split(/[\n\t]+/)
    .map((t) => t.trim())
    .filter(Boolean);
  const fleets: Fleet[] = [];
  let cur: Fleet | null = null;
  for (let i = 0; i < tokens.length; i++) {
    const h = tokens[i].match(HEADER_RE);
    if (h) {
      const side: Side = /^(Angreifer|Attacker)$/.test(h[1]) ? 'attacker' : 'defender';
      if (side === 'attacker' && fleets.some((f) => f.side === 'defender')) break;
      cur = { name: h[2].trim(), side, ships: {}, end: null };
      fleets.push(cur);
      continue;
    }
    if (!/^(Typ|Type)$/.test(tokens[i])) continue;
    const names: string[] = [];
    let j = i + 1;
    for (; j < tokens.length && !/^(Anzahl|Amount)$/.test(tokens[j]); j++) names.push(tokens[j]);
    if (j >= tokens.length) break;
    const amounts: number[] = [];
    for (j++; j < tokens.length && amounts.length < names.length; j++) {
      if (/^\(.*\)$/.test(tokens[j])) continue;
      const n = num(tokens[j]);
      if (n == null) break;
      amounts.push(n);
    }
    if (!cur) {
      cur = emptyFleet();
      fleets.push(cur);
    }
    names.forEach((name, k) => {
      const id = idByShortName(name, units);
      if (id != null && units.units[id] && amounts[k] != null) cur!.ships[id] = (cur!.ships[id] ?? 0) + amounts[k];
    });
    cur = null;
    i = j - 1;
  }
  return fleets.filter((f) => Object.keys(f.ships).length);
}

/** Lines "Schlachtkreuzer 130", "L. Jäger: 47" or "Leichter Jäger<tab>47 …" as one fleet. */
export function parseFleetLines(text: string, units: UnitCatalog = activeUnits()): Amounts {
  const out: Amounts = {};
  for (const line of text.replace(/\r/g, '').split('\n')) {
    const m = line.trim().match(/^(.+?)\s*(?:\t|:|\s)\s*([\d.,]+)(?:\s|$)/);
    if (!m) continue;
    const name = m[1].trim();
    const id = idByName(name, units) ?? idByShortName(name, units);
    const n = num(m[2]);
    if (id != null && isUnitId(id) && units.units[id] && n) out[id] = (out[id] ?? 0) + n;
  }
  return out;
}

/**
 * Empire page (copied text): units per planet and moon (`parseEmpireText`) and the ships in flight, which the copy
 * shows as "✈ 214" after the total (Σ) of a ship's row.
 */
export function parseEmpireFleets(text: string, units: UnitCatalog = activeUnits()): { planets: PastedPlanet[]; flying: Amounts } | null {
  const empire = parseEmpireText(text);
  if (!empire || !empire.planets.length) return null;
  const planets = empirePlanets(empire, units);
  const flying: Amounts = {};
  const rows: string[] = [];
  for (const line of text.replace(/\r/g, '').split('\n')) {
    if (rows.length && /^\s*[✈⬆]/.test(line)) rows[rows.length - 1] += ` ${line}`;
    else rows.push(line);
  }
  for (const row of rows) {
    const cells = row.split('\t');
    const id = idByName((cells[0] ?? '').trim(), units);
    if (id == null || !isShip(id) || !units.units[id]) continue;
    const n = num((cells[1] ?? '').match(/✈\s*([\d.,]+)/)?.[1]);
    if (n) flying[id] = n;
  }
  return { planets, flying };
}

function empirePlanets(empire: EmpireRecord, units: UnitCatalog): PastedPlanet[] {
  return empire.planets.map((p) => ({
    name: p.name,
    coords: [p.coords.g, p.coords.s, p.coords.p] as [number, number, number],
    moon: p.type === 'moon',
    ships: units200to599(p.values, units),
  }));
}

/**
 * Spy reports of a pasted text (one report or the messages page): one fleet per target with its ships and defense,
 * named "player [g:s:p]" ("(M)" for a moon, as the battle report writes it). The newest report of a target wins;
 * reports without a visible fleet or defense section are left out. Null without any spy report.
 */
export function parseSpyFleets(text: string, units: UnitCatalog = activeUnits()): { fleets: Fleet[]; reports: number; seen: number } | null {
  const reports = parseSpyReportsText(text);
  if (!reports.length) return null;
  const done = new Set<string>();
  const fleets: Fleet[] = [];
  let seen = 0;
  for (const r of reports) {
    if (r.sections[200] == null && r.sections[400] == null) continue;
    seen++;
    const key = `${r.coords.g}:${r.coords.s}:${r.coords.p}:${r.planetType}`;
    if (done.has(key)) continue;
    done.add(key);
    const ships = units200to599(spyValues({ sections: { 200: r.sections[200] ?? {}, 400: r.sections[400] ?? {} } }), units);
    if (Object.keys(ships).length) fleets.push({ ...emptyFleet(spyFleetName(r)), ships });
  }
  return { fleets: fleets.slice(0, MAX_FLEETS), reports: reports.length, seen };
}

function spyFleetName(r: SpyReportRecord): string {
  const where = `[${r.coords.g}:${r.coords.s}:${r.coords.p}]${r.planetType === 'moon' ? ' (M)' : ''}`;
  const who = (r.playerName || r.planetName).slice(0, MAX_NAME - where.length - 1);
  return who ? `${who} ${where}` : where;
}

/** Page source rather than copied text (read by `@pr0hub/core/fleetPages`, loaded on demand). */
export function isPageSource(text: string): boolean {
  return /<(html|body|div|table|tr)[\s>]/i.test(text.slice(0, 20000));
}

/**
 * A pasted page source read by `parseFleetPage` of `@pr0hub/core/fleetPages`: the empire page with its ships in
 * flight, the marketplace's exact reference rate, any other page (battle report, simulation) as its text.
 */
export function fromFleetPage(page: FleetPage | null, units: UnitCatalog = activeUnits()): PasteResult {
  if (!page) return { kind: 'none' };
  if (page.kind === 'empire') {
    if (!page.empire.planets.length) return { kind: 'none' };
    const flying: Amounts = {};
    for (const [id, n] of Object.entries(page.empire.flyingShips ?? {})) if (isShip(Number(id)) && units.units[Number(id)] && n > 0) flying[Number(id)] = n;
    return { kind: 'empire', planets: empirePlanets(page.empire, units), flying };
  }
  if (page.kind === 'marketplace') {
    const rate = page.market.rate;
    if (!rate || (!rate.m && !rate.k)) return { kind: 'none' };
    const out: Partial<Rate> = {};
    if (rate.m) out.m = round2(rate.m);
    if (rate.k) out.k = round2(rate.k);
    return { kind: 'market', rate: out, exact: rate.exact };
  }
  return parsePaste(page.text, units);
}

/** What a pasted text holds, tried from the most specific page to plain lines. */
export function parsePaste(text: string, units: UnitCatalog = activeUnits()): PasteResult {
  if (!text.trim()) return { kind: 'none' };
  if (isCombatReportText(text)) {
    const report = parseCombatReportText(text, null);
    if (report && report.fleets.length) {
      const fleets = report.fleets.map((f): Fleet => {
        const end: Amounts = { ...units200to599(f.end, units) };
        for (const [id, n] of Object.entries(f.repaired ?? {})) end[Number(id)] = (end[Number(id)] ?? 0) + n;
        return { name: f.name.slice(0, MAX_NAME), side: f.side, ships: units200to599(f.start, units), end };
      });
      return { kind: 'report', fleets, simulation: fleets.every((f) => SIM_NAME_RE.test(f.name)) };
    }
  }
  const spy = parseSpyFleets(text, units);
  if (spy) return { kind: 'spy', ...spy };
  const empire = parseEmpireFleets(text, units);
  if (empire) return { kind: 'empire', ...empire };
  if (isMarketplaceText(text)) {
    const rate = parseMarketplaceText(text).rate;
    if (rate && (rate.m || rate.k)) {
      const out: Partial<Rate> = {};
      if (rate.m) out.m = round2(rate.m);
      if (rate.k) out.k = round2(rate.k);
      return { kind: 'market', rate: out, exact: false };
    }
  }
  const blocks = parseFleetBlocks(text, units);
  if (blocks.length) return { kind: 'fleets', fleets: blocks.map((f) => ({ ...f, name: f.name.slice(0, MAX_NAME) })) };
  const lines = parseFleetLines(text, units);
  if (Object.keys(lines).length) return { kind: 'fleets', fleets: [{ ...emptyFleet(), ships: lines }] };
  return { kind: 'none' };
}

const round2 = (x: number) => Math.round(x * 100) / 100;

/** Fleets of a pasted empire page: one per planet or moon with units, the ships in flight as a last one. */
export function empireFleets(planets: PastedPlanet[], flying: Amounts, labels: { moon: string; flying: string }): Fleet[] {
  const fleets: Fleet[] = planets
    .filter((p) => Object.keys(p.ships).length)
    .map((p) => ({
      ...emptyFleet(`${p.name}${p.moon ? ` (${labels.moon})` : ''} [${p.coords.join(':')}]`.slice(0, MAX_NAME)),
      ships: p.ships,
    }));
  if (Object.keys(flying).length) fleets.push({ ...emptyFleet(labels.flying), ships: flying });
  return fleets.slice(0, MAX_FLEETS);
}

/**
 * Names `empireFleets` gave in another language, in the language of `labels`: the fleet in flight and the moon tag
 * of "Name (Moon) [1:2:3]". Other names stay as they are.
 */
export function relabelEmpireFleets(fleets: Fleet[], others: { moon: string; flying: string }[], labels: { moon: string; flying: string }): void {
  for (const f of fleets) {
    for (const o of others) {
      if (f.name === o.flying) f.name = labels.flying;
      else if (f.name.includes(` (${o.moon}) [`)) f.name = f.name.replace(` (${o.moon}) [`, ` (${labels.moon}) [`).slice(0, MAX_NAME);
    }
  }
}

// ---- rate input -------------------------------------------------------------------------------------------------

/** "2,48", "2.48" or "2" as a rate; NaN when it is none. */
export function parseRate(raw: unknown): number {
  const s = String(raw ?? '').trim().replace(',', '.');
  if (!/^\d+(?:\.\d+)?$/.test(s)) return NaN;
  const n = Number(s);
  return n > 0 ? n : NaN;
}

export function cleanRate(raw: unknown): Rate {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const pick = (v: unknown, fallback: number) => {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 && n < 1000 ? n : fallback;
  };
  return { m: pick(o.m, DEFAULT_RATE.m), k: pick(o.k, DEFAULT_RATE.k) };
}

// ---- state and share link ---------------------------------------------------------------------------------------

function cleanAmounts(raw: unknown): Amounts {
  const out: Amounts = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [key, v] of Object.entries(raw as Record<string, unknown>)) {
    const id = Number(key);
    const n = Math.floor(Number(v));
    if (isUnitId(id) && Number.isFinite(n) && n > 0) out[id] = Math.min(n, 1e12);
  }
  return out;
}

function cleanFleet(raw: unknown): Fleet {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    name: typeof o.name === 'string' ? o.name.slice(0, MAX_NAME) : '',
    side: o.side === 'attacker' || o.side === 'defender' ? o.side : null,
    ships: cleanAmounts(o.ships),
    end: o.end && typeof o.end === 'object' ? cleanAmounts(o.end) : null,
  };
}

export function cleanState(saved: unknown): FleetValueState {
  const s = emptyState();
  if (!saved || typeof saved !== 'object') return s;
  const o = saved as Partial<FleetValueState>;
  if (Array.isArray(o.fleets) && o.fleets.length) s.fleets = o.fleets.slice(0, MAX_FLEETS).map(cleanFleet);
  const a = Math.floor(Number(o.active));
  s.active = Number.isFinite(a) && a >= 0 && a < s.fleets.length ? a : 0;
  s.defense = o.defense === true;
  return s;
}

const amountsText = (a: Amounts) =>
  Object.entries(a)
    .map(([id, n]) => `${id}:${n}`)
    .join(',');

const amountsOf = (text: string): Amounts => {
  const out: Record<string, number> = {};
  for (const part of text.split(',')) {
    const [id, n] = part.split(':');
    if (id && n) out[id] = Number(n);
  }
  return cleanAmounts(out);
};

/**
 * Hash of a share link: rm/rk (rate, the tools' universe keys), fv (fleets: name ~ side a/d/- ~ ships ~ after the
 * battle, separated by "|"), fa (active fleet), fd=1 (with defense).
 */
export function encodeHash(s: FleetValueState, rate: Rate): string {
  const p = new URLSearchParams();
  p.set('rm', String(rate.m));
  p.set('rk', String(rate.k));
  const clean = (name: string) => name.replace(/[~|]/g, ' ');
  p.set(
    'fv',
    s.fleets
      .map((f) => [clean(f.name), f.side === 'attacker' ? 'a' : f.side === 'defender' ? 'd' : '-', amountsText(f.ships), f.end ? amountsText(f.end) || '0' : ''].join('~'))
      .join('|'),
  );
  if (s.active) p.set('fa', String(s.active));
  if (s.defense) p.set('fd', '1');
  return p.toString();
}

/** Applies a share link hash; null when it holds nothing of this calculator, else the rate it carries (if any). */
export function applyHash(s: FleetValueState, hash: string): { rate: Partial<Rate> } | null {
  const p = new URLSearchParams(hash.replace(/^#/, ''));
  if (!p.has('fv')) return null;
  s.fleets = (p.get('fv') ?? '')
    .split('|')
    .slice(0, MAX_FLEETS)
    .map((part) => {
      const [name = '', side = '-', ships = '', end] = part.split('~');
      return {
        name: name.slice(0, MAX_NAME),
        side: side === 'a' ? 'attacker' : side === 'd' ? 'defender' : null,
        ships: amountsOf(ships),
        end: end ? amountsOf(end) : null,
      } satisfies Fleet;
    });
  if (!s.fleets.length) s.fleets = [emptyFleet()];
  const a = Number(p.get('fa') ?? 0);
  s.active = Number.isInteger(a) && a >= 0 && a < s.fleets.length ? a : 0;
  s.defense = p.get('fd') === '1';
  const rate: Partial<Rate> = {};
  const m = parseRate(p.get('rm'));
  const k = parseRate(p.get('rk'));
  if (m) rate.m = m;
  if (k) rate.k = k;
  return { rate };
}
