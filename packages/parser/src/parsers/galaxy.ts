import type { Cheerio, CheerioAPI } from 'cheerio';
import type { AnyNode } from 'domhandler';
import type { GalaxyRecord, GalaxyRow, PlayerStatus } from '../types.js';
import { SHORT_AMOUNT, parseNumber } from '../util.js';
import { pageTime } from './empire.js';
import { parseServerClock } from './overview.js';
import { STATUS_LETTERS, statusFromSpans } from './stats.js';

/** Activity mark behind the planet name: "(*)" or "(15 min)". */
const ACTIVITY_RE = /\s*\((\*|\d+\s*min)\)\s*$/;

/** Minutes of the activity mark behind a planet name: 0 for "(*)", null without a mark. */
function activityOf(name: string): number | null {
  const m = name.match(ACTIVITY_RE);
  return m ? (m[1] === '*' ? 0 : parseInt(m[1], 10)) : null;
}

/** Moon diameter from the moon's tooltip (data-tooltip-content, row "Durchmesser"/"Diameter"); null without one. */
function moonDiameterOf(tooltip: string | undefined): number | null {
  const m = tooltip?.replace(/<[^>]*>/g, ' ').match(/(?:Durchmesser|Diameter)\s*:?\s*([\d.,]+)/i);
  return m ? parseNumber(m[1]) || null : null;
}

const LIST_ROWS = '.galaxy-grid-row[data-info^="p_"]';
/**
 * Positions of the solar system view. The game draws it in the browser from the list, the page source has none. The
 * pirate base stands there as well, it is no planet and has no player.
 */
const MAP_BODIES = '#galaxy_orbit .orbit-body[data-planet]:not(.orbit-body-pirate)';

export function isGalaxyHtml($: CheerioAPI): boolean {
  return $(LIST_ROWS).length > 0 || isGalaxyMapHtml($);
}

/** The galaxy copied in the solar system view: the hidden list is not part of the copy. */
function isGalaxyMapHtml($: CheerioAPI): boolean {
  return $(LIST_ROWS).length === 0 && $(MAP_BODIES).length > 0;
}

/**
 * A copied solar system view that does not show everything: narrow screens hide the players, and a selection may hold
 * only some positions. Read anyway, planets would seem to be gone.
 */
export function isGalaxyMapIncomplete($: CheerioAPI): boolean {
  if (!isGalaxyMapHtml($)) return false;
  const bodies = $(MAP_BODIES);
  if (bodies.length < (parseNumber($('#galaxy_orbit').attr('data-max-planets')) ?? 0)) return true;
  return bodies.toArray().some((el) => $(el).find('.orbit-planet').length > 0 && $(el).find('span[playerid]').length === 0);
}

/** `url`, then `system` (user input) are the fallback for galaxy/system when the inputs are not part of the copied HTML. */
export function parseGalaxyHtml($: CheerioAPI, url?: string, system?: { g: number; s: number } | null): GalaxyRecord | null {
  const map = isGalaxyMapHtml($) ? $('#galaxy_orbit').first() : null;
  let g = parseNumber(map?.attr('data-galaxy') ?? $('input[name=galaxy]').attr('value'));
  let s = parseNumber(map?.attr('data-system') ?? $('input[name=system]').attr('value'));
  if (g == null || s == null) {
    const key = $.html().match(/galakey\s*=\s*"(\d+):(\d+)"/);
    if (key) [g, s] = [Number(key[1]), Number(key[2])];
  }
  if ((g == null || s == null) && url) {
    try {
      const q = new URL(url, 'https://pr0game.com/').searchParams;
      g = parseNumber(q.get('galaxy'));
      s = parseNumber(q.get('system'));
    } catch {
      /* invalid url: no fallback */
    }
  }
  if ((g == null || s == null) && system) [g, s] = [system.g, system.s];
  if (g == null || s == null) return null;

  const rows: GalaxyRow[] = [];
  $(map ? MAP_BODIES : LIST_ROWS).each((_, el) => {
    const row = $(el);
    const position = Number(map ? row.attr('data-planet') : (row.attr('data-info') ?? '').slice(2));
    const player = row.find('span[playerid]').first();
    const destroyed = map ? row.find('.orbit-destroyed').length > 0 : row.hasClass('empty') && row.find('.span2').text().trim().length > 0;
    const debris = parseDebris(row.find(map ? '.orbit-debris' : '.galaxy-debris'), map ? row.find('.orbit-debris-text span') : null);
    if (!player.length && !destroyed) {
      if (debris) rows.push(emptyRow(position, debris));
      return;
    }
    const status = statusFromSpans($, row);
    const ally = row.find('a[allyid]').first();
    const planetLink = row.find(map ? '.orbit-planet' : '.galaxy-planet a').first();
    const moonImg = row.find(map ? '.orbit-moon img' : '.galaxy-moon img').first();
    const moonTooltip = map ? row.find('.orbit-moon') : row.find('.galaxy-moon [data-tooltip-content]');
    rows.push({
      position,
      planetName: destroyed ? '' : planetLink.text().replace(ACTIVITY_RE, '').trim(),
      moon: moonImg.length > 0,
      moonName: moonImg.attr('alt')?.trim() || null,
      moonDiameter: moonImg.length > 0 ? moonDiameterOf(moonTooltip.first().attr('data-tooltip-content')) : null,
      destroyed,
      playerId: parseNumber(player.attr('playerid')),
      playerName: player.text().trim() || null,
      status,
      allyId: parseNumber(ally.attr('allyid')),
      allyTag: ally.length ? ally.text().trim().replace(/^\[|\]$/g, '') : null,
      debris,
      activity: destroyed ? null : activityOf(planetLink.text().trim()),
    });
  });
  // a copy to the clipboard has no script, but the header with the server clock
  return { kind: 'galaxy', g, s, rows, pageTime: pageTime($) ?? parseServerClock($.root().text()) };
}

/** Copied galaxy view: the column header "Spieler (Status) [Allianz]" is part of the text (some themes show capitals). */
export function isGalaxyText(text: string): boolean {
  return /^(?:Spieler|Player) \((?:Status|State)\) \[(?:Allianz|Alliance)\]$/im.test(text);
}

/**
 * Text copied in the solar system view: the buttons "List" and "Solar system", but no table. A table without its header
 * starts with the number of the first position there, the map with the name of a planet.
 */
export function isGalaxyMapText(text: string): boolean {
  return !isGalaxyText(text) && /^(?:Liste\s+Sonnensystem|List\s+Solar system)$(?!(?:\s+System \d+:\d+)?\s+1$)/im.test(text);
}

/**
 * The system in the copied header above the table: the heading "System 1:50" (for screen readers), or the values of the
 * two fields, which only some browsers copy ("Galaxy", "1", "System", "50"). Null when it is not there.
 */
export function galaxySystemOfText(text: string): { g: number; s: number } | null {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const head = lines.slice(0, Math.max(0, lines.findIndex((l) => isGalaxyText(l)))).join('\n');
  const m = head.match(/^System (\d{1,2}):(\d{1,3})$/im) ?? head.match(/^(?:Galaxy|Galaxie)\n(\d{1,2})\nSystem\n(\d{1,3})$/im);
  return m ? { g: Number(m[1]), s: Number(m[2]) } : null;
}

/** "g:s" (or "g:s:p") typed by the user. */
export function parseSystem(raw: string | null | undefined): { g: number; s: number } | null {
  const m = raw?.trim().match(/^\[?(\d{1,2})\s*:\s*(\d{1,3})(?::\d{1,2})?\]?$/);
  return m ? { g: Number(m[1]), s: Number(m[2]) } : null;
}

const AMOUNT_RE = new RegExp(`^${SHORT_AMOUNT}$`, 'i');
const DEBRIS_RE = new RegExp(`^(${SHORT_AMOUNT})\\s*/\\s*(${SHORT_AMOUNT})$`, 'i');
const DESTROYED_RE = /^(?:Zerstörter Planet|Planet zerstört|Planet destroyed)$/i;
/** Expedition (16) and trade zone (17) rows below the planets. */
const SPECIAL_RE = /unendlichen Weiten|Handelszone|infinite|endless|trad(?:e|ing) zone/i;
/** The pirate base (18), the only one of these rows with a debris field; it has no player. */
const PIRATE_BASE_RE = /^(?:Piratenbasis|Pirate base)$/i;
const STATUS_RE = /^\(([A-Za-z ]+)\)$/;

/**
 * Plain-text galaxy view. `system` is read from the header (galaxySystemOfText) or comes from the user.
 * One line per cell, a row starts with its position: planet name (with activity), moon name, debris,
 * player, "(status)", "[ally]". The player has no id, the hub matches the name.
 */
export function parseGalaxyText(text: string, system: { g: number; s: number }): GalaxyRecord | null {
  const lines = joinDebrisLines(text.split('\n').map((l) => l.trim()).filter(Boolean));
  const start = lines.findIndex((l) => isGalaxyText(l));
  if (start < 0) return null;

  // Cells of each position; a line equal to the next position number starts the next row
  // (planet or player names like "4" are fine as long as they are not the next position).
  const cells: string[][] = [];
  let complete = false;
  for (const line of lines.slice(start + 1)) {
    if (/Planeten besiedelt|planets colonized|populated planets|^Legende$|^Legend$/i.test(line)) {
      complete = true;
      break;
    }
    if (line === String(cells.length + 1)) cells.push([]);
    else cells[cells.length - 1]?.push(line);
  }

  const rows: GalaxyRow[] = [];
  cells.forEach((row, i) => {
    const position = i + 1;
    let rest = row.filter((l) => l !== '-');
    if (!rest.length || SPECIAL_RE.test(rest[0])) return;
    let allyTag: string | null = null;
    let status: PlayerStatus[] = [];
    const last = () => rest[rest.length - 1] ?? '';
    if (/^\[.+\]$/.test(last())) allyTag = rest.pop()!.slice(1, -1);
    const st = last().match(STATUS_RE);
    if (st) {
      rest.pop();
      status = st[1].split(/\s+/).map((s) => STATUS_LETTERS[s]).filter((s): s is PlayerStatus => !!s);
    }
    const debrisIdx = rest.findIndex((l) => DEBRIS_RE.test(l));
    const dm = debrisIdx >= 0 ? rest[debrisIdx].match(DEBRIS_RE) : null;
    const debris = dm ? { metal: dm[1].replace(/\s/g, ''), crystal: dm[2].replace(/\s/g, '') } : null;
    if (debrisIdx >= 0) rest = rest.filter((_, j) => j !== debrisIdx);
    if (rest.length === 1 && PIRATE_BASE_RE.test(rest[0])) return;

    if (rest.length && DESTROYED_RE.test(rest[0])) {
      rows.push({ ...emptyRow(position, debris), destroyed: true, moon: false, moonName: null });
      return;
    }
    // planet, [moon], player
    if (rest.length < 2) {
      if (debris) rows.push(emptyRow(position, debris));
      return;
    }
    const moonName = rest.length >= 3 ? rest[1] : null;
    rows.push({
      position,
      planetName: rest[0].replace(ACTIVITY_RE, '').trim(),
      moon: moonName != null,
      moonName,
      destroyed: false,
      playerId: null,
      playerName: rest[rest.length - 1],
      status,
      allyId: null,
      allyTag,
      debris,
      activity: activityOf(rest[0]),
    });
  });
  const base = { kind: 'galaxy' as const, g: system.g, s: system.s, pageTime: parseServerClock(text) };
  if (complete) return { ...base, rows };
  // without the footer the copy ends early: its last row may be cut off as well
  const lastPosition = Math.max(0, cells.length - 1);
  return { ...base, rows: rows.filter((r) => r.position <= lastPosition), lastPosition };
}

/**
 * Narrow layouts put a debris field on lines of its own ("999", "/", "0"): joined again to "999 / 0". Before the rows
 * are split, because an amount may look like the number of the next position.
 */
function joinDebrisLines(lines: string[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    if (lines[i + 1] === '/' && AMOUNT_RE.test(lines[i]) && AMOUNT_RE.test(lines[i + 2] ?? '')) {
      out.push(`${lines[i]} / ${lines[i + 2]}`);
      i += 2;
    } else out.push(lines[i]);
  }
  return out;
}

function emptyRow(position: number, debris: GalaxyRow['debris']): GalaxyRow {
  return {
    position, planetName: '', moon: false, destroyed: false, playerId: null, playerName: null,
    status: [], allyId: null, allyTag: null, debris,
  };
}

/**
 * Debris of a galaxy row: exact amounts from the tooltip ("Metall: 0 / Kristall: 3.000"),
 * otherwise the abbreviated cell text ("0 / 3 k"). `amounts`: the two texts of the solar system view, where the cell
 * is the link itself.
 */
function parseDebris(cell: Cheerio<AnyNode>, amounts: Cheerio<AnyNode> | null): GalaxyRow['debris'] {
  const tooltip = (amounts ? cell : cell.find('[data-tooltip-content]')).first().attr('data-tooltip-content') ?? '';
  const metal = tooltip.match(/(?:Metall|Metal):\s*<\/td>\s*<td>\s*([\d.,]+)/i);
  const crystal = tooltip.match(/(?:Kristall|Crystal):\s*<\/td>\s*<td>\s*([\d.,]+)/i);
  if (metal && crystal) return { metal: metal[1], crystal: crystal[1] };
  const text = amounts ? `${amounts.eq(0).text()} / ${amounts.eq(1).text()}` : cell.text();
  const m = text.match(new RegExp(`(${SHORT_AMOUNT})\\s*/\\s*(${SHORT_AMOUNT})`, 'i'));
  return m ? { metal: m[1].replace(/\s/g, ''), crystal: m[2].replace(/\s/g, '') } : null;
}
