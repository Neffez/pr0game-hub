import type { AnyNode, Element } from 'domhandler';

export type Lang = 'de' | 'en';

export interface Coords {
  g: number;
  s: number;
  p: number;
}

/** "1.234.567", "1,234,567", "-12" -> number. Thousands separator depends on the user's game setting. */
export function parseNumber(raw: string | undefined | null): number | null {
  if (raw == null) return null;
  const m = String(raw).replace(/ /g, ' ').match(/-?\d[\d.,]*/);
  if (!m) return null;
  const n = Number(m[0].replace(/[.,]/g, ''));
  return Number.isFinite(n) ? n : null;
}

export const COORDS_RE = /\[(\d{1,2}):(\d{1,3}):(\d{1,2})\]/;

export function parseCoords(raw: string): Coords | null {
  const m = raw.match(COORDS_RE);
  return m ? { g: Number(m[1]), s: Number(m[2]), p: Number(m[3]) } : null;
}

export function coordsKey(c: Coords): string {
  return `${c.g}:${c.s}:${c.p}`;
}

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, mär: 3, apr: 4, mai: 5, may: 5, jun: 6, jul: 7, aug: 8,
  sep: 9, okt: 10, oct: 10, nov: 11, dez: 12, dec: 12,
};

/** Game date format (php_tdformat): DE `d. M Y, H:i:s`, EN `j M Y, H:i:s` (no dot after the day). */
export const GAME_DATE_RE = /\b(\d{1,2})\.?\s*([A-Za-zäÄ]{3})\s+(\d{4}),?\s+(\d{1,2}):(\d{2}):(\d{2})/;

/** Wall-clock time as shown in game: `YYYY-MM-DD HH:MM:SS` (no timezone). */
export type LocalDateTime = string;

export function parseGameDate(raw: string): LocalDateTime | null {
  const m = raw.match(GAME_DATE_RE);
  if (!m) return null;
  const month = MONTHS[m[2].toLowerCase()];
  if (!month) return null;
  const pad = (n: number | string) => String(n).padStart(2, '0');
  return `${m[3]}-${pad(month)}-${pad(m[1])} ${pad(m[4])}:${m[5]}:${m[6]}`;
}

/**
 * Converts a wall-clock time in the given IANA timezone to unix seconds. In the hour repeated when daylight saving ends
 * the time stands for two instants: with `near` (unix seconds, e.g. now for a freshly copied page) the latest one not
 * after it, else the later one; a time skipped in spring counts in the offset before the switch.
 */
export function localToEpoch(local: LocalDateTime, timeZone = 'Europe/Berlin', near?: number): number {
  const [d, t] = local.split(' ');
  const [y, mo, da] = d.split('-').map(Number);
  const [h, mi, s] = t.split(':').map(Number);
  const asUtc = Date.UTC(y, mo - 1, da, h, mi, s);
  const found = wallInstants(asUtc, timeZone);
  if (found.length > 1 && near != null) {
    const before = found.filter((x) => x <= (near + NEAR_SLACK) * 1000);
    return Math.round((before.length ? Math.max(...before) : Math.min(...found)) / 1000);
  }
  if (found.length) return Math.round(Math.max(...found) / 1000);
  // skipped in spring: offset before the switch
  return Math.round((asUtc - zoneOffsetMs(asUtc - 12 * 3600_000, timeZone)) / 1000);
}

/** Seconds a page time may lie after `near` (clocks of game and hub server differ a little). */
const NEAR_SLACK = 120;

/** Instants (ms) whose wall clock in the zone is `asUtc` read as UTC: one, two in the repeated hour, none in a gap. */
function wallInstants(asUtc: number, timeZone: string): number[] {
  const out: number[] = [];
  for (const probe of [asUtc - 12 * 3600_000, asUtc + 12 * 3600_000]) {
    const at = asUtc - zoneOffsetMs(probe, timeZone);
    if (zoneOffsetMs(at, timeZone) === asUtc - at && !out.includes(at)) out.push(at);
  }
  return out;
}

/**
 * Instant closest to `approx` (unix seconds) whose wall-clock time in the zone is `clock` ("HH:MM:SS"),
 * e.g. the arrival clock of a fleet next to its rounded or delayed remaining time. Across a daylight saving switch the
 * clock is taken in either offset, so a clock of the repeated hour lands on the right one of its two instants.
 */
export function nearestClock(approx: number, clock: string, timeZone = 'Europe/Berlin'): number {
  const time = clock.match(/^(?:\d+T\s*)?(\d{1,2}:\d{2}:\d{2})$/i)?.[1] ?? clock;
  const [h, m, s] = time.split(':').map(Number);
  const local = new Date(approx * 1000 + zoneOffsetMs(approx * 1000, timeZone));
  let best = approx;
  let bestDiff = Infinity;
  for (const day of [-1, 0, 1]) {
    const asUtc = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() + day, h, m, s);
    const found = wallInstants(asUtc, timeZone);
    if (!found.length) found.push(localToEpoch(new Date(asUtc).toISOString().slice(0, 19).replace('T', ' '), timeZone) * 1000);
    for (const x of found) {
      const diff = Math.abs(x / 1000 - approx);
      if (diff < bestDiff) [best, bestDiff] = [Math.round(x / 1000), diff];
    }
  }
  return best;
}

/** Formatters per time zone; creating one is expensive and this runs per message. */
const zoneFormats = new Map<string, Intl.DateTimeFormat>();

function zoneOffsetMs(utcMs: number, timeZone: string): number {
  let format = zoneFormats.get(timeZone);
  if (!format) {
    format = new Intl.DateTimeFormat('en-US', {
      timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
    });
    zoneFormats.set(timeZone, format);
  }
  const parts = format.formatToParts(new Date(utcMs));
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const zoned = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
  return zoned - utcMs;
}

const BLOCK_TAGS = new Set([
  'address', 'article', 'aside', 'blockquote', 'br', 'dd', 'div', 'dl', 'dt', 'fieldset', 'figure',
  'footer', 'form', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'header', 'hr', 'li', 'main', 'nav', 'ol',
  'p', 'pre', 'section', 'table', 'tbody', 'thead', 'tfoot', 'tr', 'ul', 'option',
]);
const SKIP_TAGS = new Set(['script', 'style', 'noscript', 'template', 'head', 'select']);

/**
 * Renders a DOM subtree to text roughly the way a browser copy does:
 * block elements become line breaks, table cells become tabs.
 */
export function nodeToText(nodes: AnyNode | AnyNode[]): string {
  let out = '';
  const walk = (node: AnyNode) => {
    if (node.type === 'text') {
      out += (node as unknown as { data: string }).data.replace(/[ \t\r\n]+/g, ' ');
      return;
    }
    if (node.type !== 'tag') return;
    const el = node as Element;
    const tag = el.name.toLowerCase();
    if (SKIP_TAGS.has(tag)) return;
    if (tag === 'td' || tag === 'th') out += '\t';
    if (BLOCK_TAGS.has(tag)) out += '\n';
    for (const child of el.children) walk(child);
    if (BLOCK_TAGS.has(tag) && tag !== 'br') out += '\n';
  };
  for (const n of Array.isArray(nodes) ? nodes : [nodes]) walk(n);
  return out;
}

/** Normalizes line endings and nbsp, trims each line, drops empty lines. */
export function normalizeText(text: string): string {
  return text
    .replace(/\r\n?/g, '\n')
    .replace(/ /g, ' ')
    .split('\n')
    .map((l) => l.replace(/ +/g, ' ').replace(/ *\t */g, '\t').replace(/^\t+|\t+$/g, '').trim())
    .filter((l) => l.length > 0)
    .join('\n');
}

export function detectLang(text: string): Lang {
  // German incl. the German based pirate language of the SetSail theme ("Papageienbericht", "Treibgut-Feld", …)
  const de = /(Spionagebericht|Papageienbericht|Statistiken|Aktualisiert am|Kampfbericht|Expeditionsbericht|Imperiumsübersicht|Sonnensystem|Spieler|Heimatplanet|Treibgut-Feld|Wahrscheinlichkeit)/;
  const en = /(Intelligence report|Spy report|Statistics|Updated|Fight report|Expedition report|Empire|Solar system|Player|Home planet)/;
  const d = (text.match(new RegExp(de, 'g')) ?? []).length;
  const e = (text.match(new RegExp(en, 'g')) ?? []).length;
  return e > d ? 'en' : 'de';
}

export function fnv1a(str: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

/** Units of the game's short amounts: English (K, M, B, T) and German (k, Mio, Mrd, Bio, Brd), always steps of 1000. */
const AMOUNT_UNITS: Record<string, number> = { k: 1e3, m: 1e6, mio: 1e6, b: 1e9, mrd: 1e9, t: 1e12, bio: 1e12, brd: 1e15 };
/** Regular expression source of a short amount ("1.2 K", "99,9 Mio", "300"), without groups; use it with the flag `i`. */
export const SHORT_AMOUNT = '[\\d.,]+(?:\\s*(?:Mio|Mrd|Bio|Brd|[KMBT])(?![a-z]))?';

/** Debris amount as shown in the galaxy view: "1.2K", "3,5 Mio", "300" or "1.234" (thousands separator). */
export function debrisAmount(raw: string | null | undefined): number {
  if (!raw) return 0;
  const m = String(raw).trim().match(/^([\d.,]+)\s*(Mio|Mrd|Bio|Brd|[KMBT])?$/i);
  if (!m) return parseNumber(raw) ?? 0;
  if (!m[2]) return parseNumber(m[1]) ?? 0;
  // the game shows at most one decimal here: three digits after a separator are thousands ("1.000 k", "133.504 M")
  const n = /^\d{1,3}(?:[.,]\d{3})+$/.test(m[1]) ? Number(m[1].replace(/[.,]/g, '')) : Number(m[1].replace(',', '.'));
  return Math.round(n * AMOUNT_UNITS[m[2].toLowerCase()]);
}
