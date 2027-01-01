import type { CheerioAPI } from 'cheerio';
import type { MarketDay, MarketRate, MarketRes, MarketTrade, MarketplaceRecord } from '../types.js';
import { GAME_DATE_RE, nodeToText, normalizeText, parseGameDate, parseNumber } from '../util.js';
import { pageTime } from './empire.js';

/**
 * Resource market (page=marketPlace). Since the game's rework of January 2027 it is an anonymous exchange: the market
 * rate with its average and the last days, the amounts on offer and the universe's last trades. Of the page before it,
 * which listed the players' offers, the reference rate and the trades are still read, for stored pages that are parsed again.
 */
export function isMarketplaceHtml($: CheerioAPI): boolean {
  return $('body#marketPlace').length > 0 || $('#tradeList, #marketClassicRatio').length > 0 || /page=marketPlace/.test($('script').text());
}

const RES = 'Metall|Metal|Holz|Kristall|Crystal|Gold|Deuterium|Rum';

// history before the rework: "27. Okt 2026, 15:55:11  2.000.000  Kristall  ->  1.300.000  Deuterium"
const TRADE_RE = new RegExp(`^(${GAME_DATE_RE.source})\\s+([\\d.,]+)\\s+(${RES})\\s+->\\s+([\\d.,]+)\\s+(${RES})\\s*$`, 'i');

// exchange: "Marktkurs M : K : D: 2,06 : 0,74 : 1,00" / "Market rate M : C : D: …"
const RATIO_RE = /^\s*(?:Marktkurs M : K : D|Market rate M : C : D)\s*:\s*([\d.,]+)\s*:\s*([\d.,]+)\s*:\s*([\d.,]+)/m;
// exchange, price table: "Metall  2,06  2,16  1.200.000" (current rate, average of 7 days, on offer)
const PRICES_RE = new RegExp(`^\\s*(${RES})\\s+[\\d.,]+\\s+([\\d.,]+)\\s+([\\d.,]+|\\?)\\s*$`, 'i');
// exchange, buy box: "aktuell ?  1,356 D/K" / "current ?  1.356 D/C" (what one unit of the sold resource is worth)
const CURRENT_RE = /^\s*(?:aktuell|current)\s*\??\s+([\d.,]+) ([MKCD])\/([MKCD])\s*$/m;
const REFERENCE_RE = /^\s*(?:Referenz|reference)\s*\??\s+([\d.,]+) ([MKCD])\/([MKCD])\s*$/m;
// exchange, history: "01. Jan 2027, 12:40:07  Metall  500.000  Deuterium  145.000  3,45 M/D (Bank)"; trades of ships
// have the ship's name first and are not read
const FILL_RE = new RegExp(`^\\s*(${GAME_DATE_RE.source})\\s+(${RES})\\s+([\\d.,]+)\\s+(${RES})\\s+([\\d.,]+)(?=\\s|$)`, 'i');

export function isMarketplaceText(text: string): boolean {
  return /^Reference ratio:/m.test(text) || RATIO_RE.test(text) || text.split('\n').some((l) => TRADE_RE.test(l) || FILL_RE.test(l));
}

const RES_ID: Record<string, MarketRes> = { 1: 'm', 2: 'k', 3: 'd' };

function resOf(name: string): MarketRes {
  const n = name.toLowerCase();
  return /^(metall?|holz)$/.test(n) ? 'm' : /^(kristall|crystal|gold)$/.test(n) ? 'k' : 'd';
}

/** "1,07" or "1.07" (the decimal separator is a game setting). */
const decimal = (raw: unknown) => Number(String(raw ?? '').replace(',', '.'));

/** Unrounded rates of the exchange, only in the page source: `var marketRates = {"md":2.0642,"kd":0.7372,"mk":2.8}`. */
function scriptRate($: CheerioAPI, name: 'marketRates' | 'marketReference'): { m: number; k: number } | null {
  const pairs = $('script').text().match(new RegExp(`\\b${name}\\s*=\\s*\\{([^}]*)\\}`))?.[1] ?? '';
  const of = (pair: string) => Number(pairs.match(new RegExp(`"${pair}"\\s*:\\s*([\\d.eE+-]+)`))?.[1]);
  const m = of('md');
  const k = of('kd');
  return m > 0 && k > 0 ? { m, k } : null;
}

/**
 * Rate from the amounts the exchange shows as worth the same: two decimals, in units of the resource last chosen in the
 * form (the page starts with deuterium). The `price` of the chosen pair in the buy box has three decimals and is
 * preferred for its resource.
 */
function shownRate(m: number, k: number, d: number, price: RegExpMatchArray | null): { m: number; k: number } | null {
  if (!(m > 0 && k > 0 && d > 0)) return null;
  const rate = { m: m / d, k: k / d };
  const p = decimal(price?.[1]);
  if (price && p > 0) {
    const [want, sold] = [price[2], price[3]];
    if (sold === 'D' && want !== 'D') rate[want === 'M' ? 'm' : 'k'] = p;
    if (want === 'D' && sold !== 'D') rate[sold === 'M' ? 'm' : 'k'] = 1 / p;
  }
  return rate;
}

/** The last days' closing rates from the points of the exchange's chart, rounded to two decimals. */
function chartDays($: CheerioAPI): MarketDay[] {
  let points: unknown;
  try {
    points = JSON.parse($('svg.marketChart').attr('data-points') ?? '[]');
  } catch {
    return [];
  }
  if (!Array.isArray(points)) return [];
  return points.flatMap((p) => {
    const day = String(p?.day).match(/^(\d{2})\.(\d{2})\.$/);
    const m = decimal(p?.md?.rate);
    const k = decimal(p?.kd?.rate);
    return day && m > 0 && k > 0 ? [{ day: `${day[2]}-${day[1]}`, m, k }] : [];
  });
}

export function parseMarketplaceHtml($: CheerioAPI): MarketplaceRecord {
  const exact = scriptRate($, 'marketRates');
  if (exact || $('#marketClassicRatio').length) {
    // the exchange has no ids or times in attributes: its tables are read like a text copy
    const page = parseMarketplaceText(normalizeText(nodeToText($.root().children().toArray())));
    return {
      ...page,
      rate: exact ? { ...exact, exact: true } : page.rate,
      reference: scriptRate($, 'marketReference') ?? page.reference,
      days: chartDays($),
      pageTime: pageTime($),
    };
  }
  const base = $('#ratioBaselines');
  const m = Number(base.attr('data-metal'));
  const k = Number(base.attr('data-crystal'));
  const d = Number(base.attr('data-deuterium')) || 1;
  const trades: MarketTrade[] = [];
  $('#resourceHistoryList tbody tr').each((_, tr) => {
    const row = $(tr);
    const res = row.find('td[data-resource-id]');
    const give = RES_ID[res.eq(0).attr('data-resource-id') ?? ''];
    const want = RES_ID[res.eq(1).attr('data-resource-id') ?? ''];
    const cells = row.children('td');
    const when = cells.eq(0);
    const epoch = Number(when.attr('data-seconds'));
    const giveAmount = parseNumber(cells.eq(1).text());
    const wantAmount = parseNumber(cells.eq(4).text());
    if (!give || !want || !giveAmount || !wantAmount) return;
    trades.push({
      epoch: Number.isInteger(epoch) && epoch > 0 ? epoch : null,
      time: parseGameDate(when.text()),
      give: { res: give, amount: giveAmount },
      want: { res: want, amount: wantAmount },
      bank: false,
    });
  });
  const rate: MarketRate | null = m > 0 && k > 0 ? { m: m / d, k: k / d, exact: true } : null;
  return { kind: 'marketplace', rate, reference: null, available: { m: null, k: null, d: null }, days: [], pageTime: pageTime($), trades };
}

export function parseMarketplaceText(text: string): MarketplaceRecord {
  const average: Partial<Record<MarketRes, number>> = {};
  const available: MarketplaceRecord['available'] = { m: null, k: null, d: null };
  const trades: MarketTrade[] = [];
  for (const line of text.split('\n')) {
    const f = line.match(FILL_RE);
    if (f) {
      const [give, giveAmount, want, wantAmount] = f.slice(-4);
      trades.push({
        epoch: null,
        time: parseGameDate(f[1]),
        give: { res: resOf(give), amount: parseNumber(giveAmount) ?? 0 },
        want: { res: resOf(want), amount: parseNumber(wantAmount) ?? 0 },
        bank: /\(Bank\)\s*$/i.test(line),
      });
      continue;
    }
    const h = line.match(TRADE_RE);
    if (h) {
      const [, date, giveAmount, give, wantAmount, want] = [h[0], h[1], ...h.slice(-4)];
      trades.push({
        epoch: null,
        time: parseGameDate(date),
        give: { res: resOf(give), amount: parseNumber(giveAmount) ?? 0 },
        want: { res: resOf(want), amount: parseNumber(wantAmount) ?? 0 },
        bank: false,
      });
      continue;
    }
    const p = line.match(PRICES_RE);
    if (p) {
      average[resOf(p[1])] = decimal(p[2]);
      // the game shows 0 as long as fewer than three players offer the resource
      available[resOf(p[1])] = parseNumber(p[3]) || null;
    }
  }
  const [, m, k, d] = text.match(RATIO_RE) ?? [];
  const rate = shownRate(decimal(m), decimal(k), decimal(d), text.match(CURRENT_RE));
  const reference = shownRate(average.m ?? 0, average.k ?? 0, average.d ?? 0, text.match(REFERENCE_RE));
  return { kind: 'marketplace', rate: rate && { ...rate, exact: false }, reference, available, days: [], pageTime: null, trades };
}
