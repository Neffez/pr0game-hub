import type { CheerioAPI } from 'cheerio';
import type { Element } from 'domhandler';
import { CLASS_FLEET, CLASS_RESOURCES, classOf, idByName, isClassHeader } from '../tech.js';
import type {
  BattleRecord,
  ExpeditionRecord,
  ExpoDepletion,
  ExpoEventType,
  ExpoSize,
  HostileSpyRecord,
  HubRecord,
  MessageParty,
  PlanetType,
  PlayerMessageRecord,
  SpyReportRecord,
} from '../types.js';
import {
  COORDS_RE,
  GAME_DATE_RE,
  nodeToText,
  normalizeText,
  parseCoords,
  parseGameDate,
  parseNumber,
  type LocalDateTime,
} from '../util.js';
import { FLEET_RETURN_START_RE, parseFleetReturnText } from './fleetReturn.js';
import {
  MISSILE_START_RE, parseMissileImpactText, parseRecycleReturnText, parseTransportText, RECYCLE_RETURN_START_RE, TRANSPORT_START_RE,
} from './logistics.js';
import { parseRecycleText, RECYCLE_START_RE } from './recycle.js';

// ---------------------------------------------------------------- spy reports

/** sys_mess_spy_report_details_{1,3,4} DE/EN, pirate language (SetSail): "Papageienbericht vom Hafen / von der Insel" */
const SPY_TITLE_RE =
  /(?:(?:Spionagebericht|Papageienbericht) (vom Planeten|vom Mond|vom Hafen|von der Insel|von)|Spy report from (planet|moon)?)\s*(.*?)\s*\(([^()]*)\)\s*\[(\d+):(\d+):(\d+)\]\s*(?:am|on)\s*(\d{1,2}\.?\s*\S{3}\s+\d{4},?\s+\d{1,2}:\d{2}:\d{2})/;

function spyTitle(text: string) {
  const m = text.match(SPY_TITLE_RE);
  if (!m) return null;
  const typeWord = (m[1] ?? m[2] ?? '').toLowerCase();
  return {
    planetType: (/mond|moon|insel/.test(typeWord) ? 'moon' : 'planet') as PlanetType,
    planetName: m[3].trim(),
    playerName: m[4].trim(),
    coords: { g: Number(m[5]), s: Number(m[6]), p: Number(m[7]) },
    reportTime: parseGameDate(m[8]),
    index: m.index ?? 0,
    length: m[0].length,
  };
}

const DESTROY_CHANCE_RE = /(?:Zerstörung der Spionagesonde beträgt|Absturz der Papageien beträgt|discovery chance was)\s*:?\s*(\d+)\s*%/;
const DESTROYED_RE = /(Deine Spionagesonden wurden zerstört|Deine Papageien sind abgestürzt|Your spy probes were destroyed)/;

export function parseSpyHtml($: CheerioAPI, el: Element, msgId: number | null): SpyReportRecord | null {
  const root = $(el);
  const titleText = normalizeText(root.find('.spyRaportHead').first().text());
  const title = spyTitle(titleText);
  if (!title) return null;

  const sections: Record<number, Record<number, number>> = {};
  root.find('.spyRaportContainerHead').each((_, head) => {
    const m = ($(head).attr('class') ?? '').match(/spyRaportContainerHeadClass(\d+)/);
    if (m) sections[Number(m[1])] ??= {};
  });
  root.find('[data-info]').each((_, cell) => {
    const m = ($(cell).attr('data-info') ?? '').match(/^(\d+)_(\d+)$/);
    if (!m) return;
    const cls = Number(m[1]);
    // Value cell may contain "(+ N)" repair info; only take the leading number.
    const value = parseNumber($(cell).clone().children('span').remove().end().text());
    (sections[cls] ??= {})[Number(m[2])] = value ?? 0;
  });

  const footer = normalizeText(root.find('.spyRaportFooter').text());
  const chance = footer.match(DESTROY_CHANCE_RE);
  return {
    kind: 'spy',
    msgId,
    coords: title.coords,
    planetType: title.planetType,
    planetName: title.planetName,
    playerName: title.playerName,
    reportTime: title.reportTime,
    sections,
    destroyChance: chance ? Number(chance[1]) : null,
    probesDestroyed: DESTROYED_RE.test(footer),
  };
}

/** Parses the body (text following the title) of a plain-text spy report. */
function parseSpyBody(body: string): Pick<SpyReportRecord, 'sections' | 'destroyChance' | 'probesDestroyed'> {
  const sections: Record<number, Record<number, number>> = {};
  const tokens = body.split(/[\n\t]/).map((t) => t.trim()).filter(Boolean);
  let current: number | null = null;
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (DESTROY_CHANCE_RE.test(tok) || DESTROYED_RE.test(tok)) break;
    const id = idByName(tok);
    if (id == null) continue;
    if (isClassHeader(id)) {
      current = id;
      sections[id] ??= {};
      continue;
    }
    // Responsive layout may render the name twice in a row.
    let j = i + 1;
    while (j < tokens.length && idByName(tokens[j]) === id) j++;
    const value = tokens[j] != null && /^-?[\d.,]+(\s*\(\+\s*[\d.,]+\))?$/.test(tokens[j]) ? parseNumber(tokens[j]) : null;
    if (value == null) continue;
    const cls = current ?? classOf(id);
    (sections[cls] ??= {})[id] = value;
    i = j;
  }
  const chance = body.match(DESTROY_CHANCE_RE);
  return { sections, destroyChance: chance ? Number(chance[1]) : null, probesDestroyed: DESTROYED_RE.test(body) };
}

// --------------------------------------------------------------- battle reports

/** sys_mess_attack_report / sys_debris: DE 'Kampfbericht' / 'Trümmerfeld', EN 'Attack report' / 'Debris field'. */
const BATTLE_TITLE_RE = /(?:Kampfbericht|Attack report|Fight report)\s*\[(\d+):(\d+):(\d+)\]\s*\((P|T|M|D|Pb)\)/;
const BATTLE_LOSSES_RE = /(?:Angreifer|Attacker)\s*:\s*([\d.,]+)\s*(?:Verteidiger|Defender)\s*:\s*([\d.,]+)/;
/** Resource names: metal/crystal/deuterium, in the pirate language wood/gold/rum. */
const BATTLE_LOOT_RE =
  /(?:Gewinn|Profit)\s*(?:Metall|Metal|Holz)\s*:\s*([\d.,]+)\s*(?:Kristall|Crystal|Gold)\s*:\s*([\d.,]+)\s*(?:Deuterium|Rum)\s*:\s*([\d.,]+)/;
const BATTLE_DEBRIS_RE =
  /(?:Trümmerfeld|Treibgut-Feld|Debris field|Rubblefield)\s*(?:Metall|Metal|Holz)\s*:\s*([\d.,]+)\s*(?:Kristall|Crystal|Gold)\s*:\s*([\d.,]+)/;

function parseBattleText(
  text: string,
  msgId: number | null,
  time: LocalDateTime | null,
  extra: Partial<BattleRecord> = {},
): BattleRecord | null {
  const flat = text.replace(/\s+/g, ' ');
  const t = flat.match(BATTLE_TITLE_RE);
  if (!t) return null;
  const losses = flat.match(BATTLE_LOSSES_RE);
  const loot = flat.match(BATTLE_LOOT_RE);
  const debris = flat.match(BATTLE_DEBRIS_RE);
  return {
    kind: 'battle',
    msgId,
    reportId: null,
    time,
    coords: { g: Number(t[1]), s: Number(t[2]), p: Number(t[3]) },
    planetType: t[4] === 'M' ? 'moon' : 'planet',
    outcome: null,
    lostAttacker: parseNumber(losses?.[1]) ?? 0,
    lostDefender: parseNumber(losses?.[2]) ?? 0,
    loot: {
      metal: parseNumber(loot?.[1]) ?? 0,
      crystal: parseNumber(loot?.[2]) ?? 0,
      deuterium: parseNumber(loot?.[3]) ?? 0,
    },
    debris: { metal: parseNumber(debris?.[1]) ?? 0, crystal: parseNumber(debris?.[2]) ?? 0 },
    ...extra,
  };
}

// ------------------------------------------------------------------ expeditions

const EXPO_START_RE = /(?:Expeditionsbericht der Flotte von|Expedition report of the fleet of)\s*(.*?)\s*\[\d+:\d+:\d+\]\s*(?:bei|at)\s*\[(\d+):(\d+):(\d+)\]\s*:?/;

/** Advanced_Stats.expo_* labels DE/EN -> card. Longest labels first is not needed: all are distinct. */
const EXPO_LABELS: Array<[RegExp, ExpoEventType, ExpoSize]> = [
  [/Kleine Ressourcenfunde|Small Resource Finds/, 'Res', 'Small'],
  [/Mittlere Ressourcenfunde|Medium Resource Finds/, 'Res', 'Medium'],
  [/Große Ressourcenfunde|Large Resource Finds/, 'Res', 'Big'],
  [/Kleine Schiffsfunde|Small Ship Finds/, 'Ships', 'Small'],
  [/Mittlere Schiffsfunde|Medium Ship Finds/, 'Ships', 'Medium'],
  [/Große Schiffsfunde|Large Ship Finds/, 'Ships', 'Big'],
  [/Kleine Piraten|Small Pirates/, 'Pirates', 'Small'],
  [/Mittlere Piraten|Medium Pirates/, 'Pirates', 'Medium'],
  [/Große Piraten|Large Pirates/, 'Pirates', 'Big'],
  [/Kleine Aliens|Small Aliens/, 'Aliens', 'Small'],
  [/Mittlere Aliens|Medium Aliens/, 'Aliens', 'Medium'],
  [/Große Aliens|Large Aliens/, 'Aliens', 'Big'],
  [/Schwarze Löcher|Black Holes/, 'BlackHole', 'None'],
  [/Schnelle Expeditionen|Fast Expeditions/, 'Fast', 'None'],
  [/Langsame Expeditionen|Slow Expeditions/, 'Slow', 'None'],
  [/Leere Expeditionen|Expeditions with no finds/, 'Nothing', 'None'],
];

const FACTOR_SIZE: Record<number, ExpoSize> = { 2: 'Small', 3: 'Medium', 5: 'Big' };

const DEPLETION: Array<[RegExp, ExpoDepletion]> = [
  [/Mehr als 50 Expeditionen|More than 50 expeditions/, 'many'],
  [/Mehr als 25 Expeditionen|More than 25 expeditions/, 'medium'],
  [/Mehr als 10 Expeditionen|More than 10 expeditions/, 'few'],
];

/**
 * Logbook lines of an officer only appear when a probe flew with the fleet (sys_expe_depleted_*, *_logbook_*; pirate
 * language: the first mate). Story texts mention other logbooks ("Logbucheintrag Captain Janeway").
 */
const PROBE_LOGBOOK_RE = /Logbuch\S*(?: Nach\S+)? des (?:ersten )?\S*(?:offizier|Maat)|officer's logbook|Logbook entry of the \S+ officer/i;

const FOUND_GOODS_RE = /(?:Es wurden\s+([\d.,]+)\s+(\S+)\s+abgebaut|([\d.,]+)\s+(\S+)\s+were mined)/;
const FOUND_SHIPS_HEAD_RE = /(Es wurden folgende Schiffe gefunden:|The following ships were found:)/;

function parseExpeditionText(text: string, msgId: number | null, time: LocalDateTime | null): ExpeditionRecord | null {
  const start = text.match(EXPO_START_RE);
  const flat = text.replace(/\s+/g, ' ');

  let event: ExpoEventType | null = null;
  let size: ExpoSize = 'None';
  // The label is the last bold line; search from the end so story texts don't match.
  let best = -1;
  for (const [re, ev, sz] of EXPO_LABELS) {
    const all = [...flat.matchAll(new RegExp(re.source, 'g'))];
    const last = all.at(-1);
    if (last && (last.index ?? -1) > best) {
      best = last.index ?? -1;
      event = ev;
      size = sz;
    }
  }
  if (!event) return null;

  const factorM = flat.match(/(?:Faktor|Factor)\s+(\d+)/);
  const factor = factorM ? Number(factorM[1]) : null;
  if ((event === 'Fast' || event === 'Slow') && factor) size = FACTOR_SIZE[factor] ?? 'None';

  let depletion: ExpoDepletion = null;
  for (const [re, d] of DEPLETION) {
    if (re.test(flat)) {
      depletion = d;
      break;
    }
  }
  if (!depletion && PROBE_LOGBOOK_RE.test(flat)) depletion = 'none';

  const foundResources: Record<number, number> = {};
  const goods = flat.match(FOUND_GOODS_RE);
  if (goods) {
    const id = idByName(goods[2] ?? goods[4]);
    const amount = parseNumber(goods[1] ?? goods[3]);
    if (id != null && amount != null) foundResources[id] = amount;
  }

  const foundShips: Record<number, number> = {};
  const head = text.search(FOUND_SHIPS_HEAD_RE);
  if (head >= 0) {
    for (const line of text.slice(head).split('\n').slice(1)) {
      const m = line.match(/^(.+?):\s*([\d.,]+)$/);
      if (!m) {
        if (Object.keys(foundShips).length) break;
        continue;
      }
      const id = idByName(m[1]);
      if (id == null || classOf(id) !== CLASS_FLEET) break;
      foundShips[id] = parseNumber(m[2]) ?? 0;
    }
  }

  // pirates and aliens: the own fleet is the attacker of the embedded battle summary
  const losses = event === 'Pirates' || event === 'Aliens' ? flat.match(BATTLE_LOSSES_RE) : null;

  return {
    kind: 'expedition',
    msgId,
    time,
    coords: start ? { g: Number(start[2]), s: Number(start[3]), p: Number(start[4]) } : null,
    event,
    size,
    factor,
    depletion,
    foundResources,
    foundShips,
    lostUnits: parseNumber(losses?.[1]) ?? 0,
  };
}

// --------------------------------------------------------------- hostile spying

const HOSTILE_RE =
  /(?:Feindliche (?:Spionagesonden|Papageien) (vom Planeten|vom Mond|vom Hafen|von der Insel)|Enemy spy probes from (planet|moon))\s*(.*?)\s*\(([^()]*)\)\s*\[(\d+):(\d+):(\d+)\]\s*(?:wurde in der Nähe von|have been sighted near)\s*(.*?)\s*\((\w+)\)\s*\[(\d+):(\d+):(\d+)\]/;

function parseHostileText(text: string, msgId: number | null, time: LocalDateTime | null): HostileSpyRecord | null {
  const m = text.replace(/\s+/g, ' ').match(HOSTILE_RE);
  if (!m) return null;
  const fromWord = (m[1] ?? m[2]).toLowerCase();
  return {
    kind: 'hostileSpy',
    msgId,
    time,
    fromType: /mond|moon|insel/.test(fromWord) ? 'moon' : 'planet',
    fromPlanetName: m[3].trim(),
    fromPlayerName: m[4].trim(),
    fromCoords: { g: Number(m[5]), s: Number(m[6]), p: Number(m[7]) },
    targetPlanetName: m[8].trim(),
    targetType: m[9] === 'M' ? 'moon' : 'planet',
    targetCoords: { g: Number(m[10]), s: Number(m[11]), p: Number(m[12]) },
  };
}

// -------------------------------------------------------------- player messages

/** "Name [g:s:p]", or only the name (e.g. ACS invitations). */
function party(raw: string | undefined): MessageParty | null {
  const s = (raw ?? '').replace(/\s+/g, ' ').trim();
  if (!s) return null;
  const m = s.match(/^(.*?)\s*\[(\d+):(\d+):(\d+)\]$/);
  return m ? { name: m[1], coords: { g: Number(m[2]), s: Number(m[3]), p: Number(m[4]) } } : { name: s, coords: null };
}

/** Recipient line of a player message: "An: Name [1:2:3]; Other [4:5:6];" (EN "To:"). */
const RECEIVER_RE = /^\s*(?:An|To)\s*:\s*(.*)$/s;

function parties(raw: string): MessageParty[] {
  return raw.split(';').map(party).filter((p): p is MessageParty => !!p);
}

/** Message text: lines trimmed, runs of empty lines collapsed to one. */
function messageBody(text: string): string {
  return text
    .replace(/\r\n?/g, '\n')
    .replace(/\u00a0/g, ' ')
    .split('\n')
    .map((l) => l.replace(/[ \t]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Only player messages have a reply link (`Dialog.PM`) and list their recipients (`.message-receiver`). The game hides
 * the recipient line when the viewer is the only recipient, so a received message may have no recipients (`to` empty).
 */
function parsePlayerMessageHtml($: CheerioAPI, item: Element, msgId: number | null, time: LocalDateTime | null): PlayerMessageRecord | null {
  const root = $(item);
  const receiver = root.find('.message-receiver').first();
  const from = party(root.find('.message-from').first().text());
  // reply link: Dialog.PM([partner id], Message.CreateAnswer('Re: …'), '', 'u_<thread>')
  const reply = root.find('.message-actions a[onclick*="Dialog.PM"]').first().attr('onclick') ?? '';
  if ((!receiver.length && !reply) || !from) return null;
  const group = root.closest('.message-group').attr('id')?.match(/^group_(u_\d+)_\d+$/)?.[1];
  return {
    kind: 'playerMessage',
    msgId,
    time,
    from,
    to: receiver.length ? parties(normalizeText(receiver.text()).replace(RECEIVER_RE, '$1')) : [],
    subject: normalizeText(root.find('.message-subject').first().text()),
    body: messageBody(nodeToText(root.find('.message-content').first().toArray())),
    thread: reply.match(/'(u_\d+)'\s*\)/)?.[1] ?? group ?? null,
    partnerId: Number(reply.match(/Dialog\.PM\(\s*\[\s*(\d+)/)?.[1]) || null,
  };
}

/** A line holding only a message date; in a plain text copy each message starts with category, sender, subject, date. */
const DATE_LINE_RE = /^\d{1,2}\.?\s*[A-Za-zäÄ]{3}\s+\d{4},?\s+\d{1,2}:\d{2}:\d{2}$/;
/** Page parts after the last message: buttons like "[Nur Favoriten anzeigen]" and the page links. */
const FOOTER_RE = /^(\[[^\]\d:]{6,}\]|(Seite|Page)\s*:)/;
/** Category of a player message ("Spieler Nachrichten"). */
const PLAYER_CATEGORY_RE = /^(Spieler Nachrichten|Player messages)$/i;
/** Alt texts of the action icons around the category, copied by some browsers. */
const ICON_RE = /^(Favorite|Reply|Forward|Delete|Toggle)$/;

/**
 * Player messages in a plain text copy: a date line followed by the recipient line or, since the game hides the
 * recipient line when the viewer is the only recipient, a head with the player message category (`to` empty). Also
 * returns the text range of each message, so the report parsers skip it (players paste reports into their messages).
 */
function parsePlayerMessagesText(text: string): { records: PlayerMessageRecord[]; ranges: [number, number][] } {
  const lines = text.split('\n');
  const starts: number[] = [];
  let pos = 0;
  for (const l of lines) {
    starts.push(pos);
    pos += l.length + 1;
  }
  const dates = lines.flatMap((l, i) => (DATE_LINE_RE.test(l) ? [i] : []));
  /** Head of the message dated in line d: icons, the player message category and icons before sender and subject. */
  const head = (d: number) => {
    let start = d - 2;
    const icons = () => {
      while (start > 0 && ICON_RE.test(lines[start - 1].trim())) start--;
    };
    icons();
    const player = start > 0 && PLAYER_CATEGORY_RE.test(lines[start - 1].trim());
    if (player) {
      start--;
      icons();
    }
    return { start, player };
  };
  const records: PlayerMessageRecord[] = [];
  const ranges: [number, number][] = [];
  dates.forEach((d, k) => {
    if (d < 2) return;
    const to = lines[d + 1]?.match(RECEIVER_RE);
    const from = party(lines[d - 2]);
    const h = head(d);
    if ((!to && !h.player) || !from) return;
    let first = to ? d + 2 : d + 1;
    let receivers = to?.[1] ?? '';
    if (to && !receivers.trim() && first < lines.length) receivers = lines[first++];
    // the next message's head (category, sender, subject) precedes its date
    const last = k + 1 === dates.length;
    let end = Math.max(first, last ? lines.length : dates[k + 1] - 3);
    if (!last && head(dates[k + 1]).player) end = Math.max(first, head(dates[k + 1]).start);
    if (last) {
      const footer = lines.slice(first, end).findIndex((l) => FOOTER_RE.test(l));
      if (footer >= 0) end = first + footer;
    }
    records.push({
      kind: 'playerMessage',
      msgId: null,
      time: parseGameDate(lines[d]),
      from,
      to: parties(receivers),
      subject: lines[d - 1],
      body: messageBody(lines.slice(first, end).join('\n')),
      thread: null,
      partnerId: null,
    });
    ranges.push([starts[h.start], end < lines.length ? starts[end] : text.length]);
  });
  return { records, ranges };
}

// ---------------------------------------------------------------- page entries

export function isMessagesHtml($: CheerioAPI): boolean {
  return $('.message-item[id^="message_"]').length > 0 || $('.spyRaport').length > 0 || $('.raportMessage').length > 0;
}

export function parseMessagesHtml($: CheerioAPI): HubRecord[] {
  const records: HubRecord[] = [];
  const items = $('.message-item[id^="message_"]');

  if (!items.length) {
    // Fragment without message wrapper (e.g. a single report copied).
    $('.spyRaport').each((_, el) => {
      const r = parseSpyHtml($, el, null);
      if (r) records.push(r);
    });
    $('.raportMessage').each((_, el) => {
      const r = parseBattleHtml($, el, null, null);
      if (r) records.push(r);
    });
    return records;
  }

  items.each((_, item) => {
    const msgId = Number(($(item).attr('id') ?? '').replace('message_', '')) || null;
    const time = parseGameDate($(item).find('.message-date').first().text());
    const content = $(item).find('.message-content').first();

    // before the reports: players paste reports into their messages
    const pm = parsePlayerMessageHtml($, item, msgId, time);
    if (pm) {
      records.push(pm);
      return;
    }

    const text = normalizeText(nodeToText(content.toArray()));
    // Expedition fights embed a battle summary, so check expeditions first.
    const expo = parseExpeditionIfReport(text, msgId, time);
    if (expo) {
      records.push(expo);
      return;
    }

    const spy = content.find('.spyRaport').first();
    if (spy.length) {
      const r = parseSpyHtml($, spy[0], msgId);
      if (r) records.push(r);
      return;
    }
    const battle = content.find('.raportMessage').first();
    if (battle.length) {
      const r = parseBattleHtml($, battle[0], msgId, time);
      if (r) records.push(r);
      return;
    }
    const r =
      parseHostileText(text, msgId, time) ?? parseRecycleText(text, msgId, time) ?? parseFleetReturnText(text, msgId, time) ??
      parseTransportText(text, msgId, time) ?? parseMissileImpactText(text, msgId, time) ?? parseRecycleReturnText(text, msgId, time);
    if (r) records.push(r);
  });
  return records;
}

function parseExpeditionIfReport(text: string, msgId: number | null, time: LocalDateTime | null) {
  return EXPO_START_RE.test(text) ? parseExpeditionText(text, msgId, time) : null;
}

function parseBattleHtml($: CheerioAPI, el: Element, msgId: number | null, time: LocalDateTime | null): BattleRecord | null {
  const root = $(el);
  const link = root.find('a[href*="raport="]').first();
  const reportId = link.attr('href')?.match(/raport=([a-f0-9]+)/)?.[1] ?? null;
  const cls = link.find('span').first().attr('class') ?? '';
  const outcome = cls.includes('raportWin') ? 'win' : cls.includes('raportLose') ? 'lose' : cls.includes('raportDraw') ? 'draw' : null;
  const text = normalizeText(nodeToText(el));
  return parseBattleText(text, msgId, time, { reportId, outcome });
}

type Anchor = { index: number; kind: 'spy' | 'battle' | 'expedition' | 'hostile' | 'recycle' | 'fleetReturn' | 'transport' | 'missileImpact' | 'recycleReturn' };

/**
 * Plain text copy of the messages page (or of single messages). Messages are
 * found by their content anchors; the message date preceding an anchor is used as time.
 */
export function parseMessagesText(text: string): HubRecord[] {
  const pms = parsePlayerMessagesText(text);
  const inMessage = (i: number) => pms.ranges.some(([a, b]) => i >= a && i < b);
  const anchors: Anchor[] = [];
  const scan = (re: RegExp, kind: Anchor['kind']) => {
    for (const m of text.matchAll(new RegExp(re.source, 'g'))) if (!inMessage(m.index ?? 0)) anchors.push({ index: m.index ?? 0, kind });
  };
  scan(SPY_TITLE_RE, 'spy');
  scan(BATTLE_TITLE_RE, 'battle');
  scan(EXPO_START_RE, 'expedition');
  scan(/(?:Feindliche Spionagesonden|Enemy spy probes)/, 'hostile');
  scan(RECYCLE_START_RE, 'recycle');
  scan(FLEET_RETURN_START_RE, 'fleetReturn');
  scan(TRANSPORT_START_RE, 'transport');
  scan(MISSILE_START_RE, 'missileImpact');
  scan(RECYCLE_RETURN_START_RE, 'recycleReturn');
  anchors.sort((a, b) => a.index - b.index);
  // A battle summary directly following an expedition start belongs to that expedition (pirates/aliens).
  for (let i = anchors.length - 1; i > 0; i--) {
    if (anchors[i].kind === 'battle' && anchors[i - 1].kind === 'expedition') anchors.splice(i, 1);
  }

  // Collapsed spy reports show the title twice (collapsed title + hidden content) - dedupe below by key.
  const records: HubRecord[] = [...pms.records];
  const seenSpy = new Set<string>();
  anchors.forEach((a, i) => {
    const end = anchors[i + 1]?.index ?? text.length;
    const block = text.slice(a.index, end);
    const time = lastDateBefore(text, a.index);
    if (a.kind === 'spy') {
      const t = spyTitle(block);
      if (!t) return;
      const body = parseSpyBody(block.slice(t.index + t.length));
      const key = `${t.coords.g}:${t.coords.s}:${t.coords.p}|${t.reportTime}`;
      if (seenSpy.has(key)) {
        // Prefer the occurrence with data.
        const prev = records.find((r) => r.kind === 'spy' && `${r.coords.g}:${r.coords.s}:${r.coords.p}|${r.reportTime}` === key) as SpyReportRecord;
        if (prev && !Object.keys(prev.sections).length) Object.assign(prev, body);
        return;
      }
      seenSpy.add(key);
      records.push({
        kind: 'spy', msgId: null, coords: t.coords, planetType: t.planetType, planetName: t.planetName,
        playerName: t.playerName, reportTime: t.reportTime, ...body,
      });
    } else if (a.kind === 'battle') {
      const r = parseBattleText(block, null, time);
      if (r) records.push(r);
    } else if (a.kind === 'expedition') {
      const r = parseExpeditionText(block, null, time);
      if (r) records.push(r);
    } else if (a.kind === 'recycle') {
      const r = parseRecycleText(block, null, time);
      if (r) records.push(r);
    } else if (a.kind === 'fleetReturn') {
      const r = parseFleetReturnText(block, null, time);
      if (r) records.push(r);
    } else if (a.kind === 'transport') {
      const r = parseTransportText(block, null, time);
      if (r) records.push(r);
    } else if (a.kind === 'missileImpact') {
      const r = parseMissileImpactText(block, null, time);
      if (r) records.push(r);
    } else if (a.kind === 'recycleReturn') {
      const r = parseRecycleReturnText(block, null, time);
      if (r) records.push(r);
    } else {
      const r = parseHostileText(block, null, time);
      if (r) records.push(r);
    }
  });
  return records;
}

function lastDateBefore(text: string, index: number): LocalDateTime | null {
  const window = text.slice(Math.max(0, index - 300), index);
  const all = [...window.matchAll(new RegExp(GAME_DATE_RE.source, 'g'))];
  const last = all.at(-1);
  return last ? parseGameDate(last[0]) : null;
}

export const _internal = { parseSpyBody, parseExpeditionText, parseBattleText, parseHostileText, spyTitle, COORDS_RE, CLASS_RESOURCES, parseCoords };
