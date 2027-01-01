import type { CheerioAPI } from 'cheerio';
import type { MarketOffer, MarketRate, MarketRes, MarketTrade, MarketplaceRecord } from '../types.js';
import { GAME_DATE_RE, nodeToText, normalizeText, parseGameDate, parseNumber } from '../util.js';
import { pageTime } from './empire.js';

/**
 * Resource market (page=marketPlace). Since the game's rework of January 2027 it is an anonymous exchange: the market
 * rate and the universe's last trades, no offers of other players. Before that it listed the open offers next to the
 * reference rate; that page is still read, for stored pages that are parsed again.
 */
export function isMarketplaceHtml($: CheerioAPI): boolean {
  return $('body#marketPlace').length > 0 || $('#tradeList, #marketClassicRatio').length > 0 || /page=marketPlace/.test($('script').text());
}

// "1.000.000  Kristall  ->  650.000  Deuterium  1,07  01h 13m 31s  03:38:42" (the flight time and the buy button follow)
const RES = 'Metall|Metal|Holz|Kristall|Crystal|Gold|Deuterium|Rum';
const OFFER_RE = new RegExp(
  `^([\\d.,]+)\\s+(${RES})\\s+->\\s+([\\d.,]+)\\s+(${RES})\\s+(\\d+[.,]\\d+)\\s+(?:(\\d+)d\\s*)?(?:(\\d+)h\\s*)?(?:(\\d+)m\\s*)?(\\d+)s\\b`,
  'i',
);

// history: "27. Okt 2026, 15:55:11  2.000.000  Kristall  ->  1.300.000  Deuterium"
const TRADE_RE = new RegExp(`^(${GAME_DATE_RE.source})\\s+([\\d.,]+)\\s+(${RES})\\s+->\\s+([\\d.,]+)\\s+(${RES})\\s*$`, 'i');

// exchange: "Marktkurs M : K : D: 2,06 : 0,74 : 1,00" / "Market rate M : C : D: …"
const RATIO_RE = /^\s*(?:Marktkurs M : K : D|Market rate M : C : D)\s*:\s*([\d.,]+)\s*:\s*([\d.,]+)\s*:\s*([\d.,]+)/m;
// exchange, buy box: "aktuell ?  1,356 D/K" / "current ?  1.356 D/C" (what one unit of the sold resource is worth)
const PRICE_RE = /^\s*(?:aktuell|current)\s*\??\s+([\d.,]+) ([MKCD])\/([MKCD])\s*$/m;
// exchange, history: "01. Jan 2027, 12:40:07  Metall  500.000  Deuterium  145.000  3,45 M/D (Bank)"; trades of ships
// have the ship's name first and are not read
const FILL_RE = new RegExp(`^\\s*(${GAME_DATE_RE.source})\\s+(${RES})\\s+([\\d.,]+)\\s+(${RES})\\s+([\\d.,]+)(?=\\s|$)`, 'i');

export function isMarketplaceText(text: string): boolean {
  return /^Reference ratio:/m.test(text) || RATIO_RE.test(text) || text.split('\n').some((l) => OFFER_RE.test(l) || TRADE_RE.test(l) || FILL_RE.test(l));
}

const RES_ID: Record<string, MarketRes> = { 1: 'm', 2: 'k', 3: 'd' };

function resOf(name: string): MarketRes {
  const n = name.toLowerCase();
  return /^(metall?|holz)$/.test(n) ? 'm' : /^(kristall|crystal|gold)$/.test(n) ? 'k' : 'd';
}

/** "1,07" or "1.07" (the decimal separator is a game setting). */
function decimal(raw: string): number | null {
  const m = raw.match(/(\d+)[.,](\d+)/);
  return m ? Number(`${m[1]}.${m[2]}`) : null;
}

/** Unrounded rate of the exchange, only in the page source: `var marketRates = {"md":2.0642,"kd":0.7372,"mk":2.8}`. */
function scriptRate($: CheerioAPI): MarketRate | null {
  const pairs = $('script').text().match(/\bmarketRates\s*=\s*\{([^}]*)\}/)?.[1] ?? '';
  const of = (pair: string) => Number(pairs.match(new RegExp(`"${pair}"\\s*:\\s*([\\d.eE+-]+)`))?.[1]);
  const m = of('md');
  const k = of('kd');
  return m > 0 && k > 0 ? { m, k, exact: true } : null;
}

/**
 * Rate of the exchange as the page shows it: two decimals, in units of the resource last chosen in the form (the page
 * starts with deuterium). The price of the chosen pair in the buy box has three decimals and is preferred for its resource.
 */
function shownRate(text: string): MarketRate | null {
  const num = (raw: string) => Number(raw.replace(',', '.'));
  const r = text.match(RATIO_RE);
  if (!r) return null;
  const [m, k, d] = r.slice(1).map(num);
  if (!(m > 0 && k > 0 && d > 0)) return null;
  const rate = { m: m / d, k: k / d, exact: false };
  const p = text.match(PRICE_RE);
  const price = p ? num(p[1]) : 0;
  if (p && price > 0) {
    const [want, sold] = [p[2], p[3]];
    if (sold === 'D' && want !== 'D') rate[want === 'M' ? 'm' : 'k'] = price;
    if (want === 'D' && sold !== 'D') rate[sold === 'M' ? 'm' : 'k'] = 1 / price;
  }
  return rate;
}

export function parseMarketplaceHtml($: CheerioAPI): MarketplaceRecord {
  const exact = scriptRate($);
  if (exact || $('#marketClassicRatio').length) {
    // the exchange has no ids or times in attributes: its tables are read like a text copy
    const page = parseMarketplaceText(normalizeText(nodeToText($.root().children().toArray())));
    return { ...page, rate: exact ?? page.rate, pageTime: pageTime($) };
  }
  const base = $('#ratioBaselines');
  const m = Number(base.attr('data-metal'));
  const k = Number(base.attr('data-crystal'));
  const d = Number(base.attr('data-deuterium')) || 1;
  const offers: MarketOffer[] = [];
  $('#tradeList tbody tr').each((_, tr) => {
    const row = $(tr);
    const res = row.find('td[data-resource-id]');
    const give = RES_ID[res.eq(0).attr('data-resource-id') ?? ''];
    const want = RES_ID[res.eq(1).attr('data-resource-id') ?? ''];
    const giveAmount = parseNumber(row.find('.offered-resource-amount').text());
    const wantAmount = parseNumber(row.find('.wanted-resource-amount').text());
    const endsIn = Number(row.find('td[data-time]').attr('data-time'));
    if (!give || !want || !giveAmount || !wantAmount || !Number.isFinite(endsIn)) return;
    // the shown rate is rounded; its cell carries both sides in deuterium
    const cell = row.find('td.ratio');
    const offerDeut = Number(cell.attr('data-offer-deut'));
    const askDeut = Number(cell.attr('data-ask-deut'));
    const ratio = offerDeut > 0 && askDeut > 0 ? offerDeut / askDeut : decimal(cell.text());
    const id = Number(row.find('input[name="fleetID"]').attr('value'));
    offers.push({
      id: Number.isInteger(id) && id > 0 ? id : null,
      give: { res: give, amount: giveAmount },
      want: { res: want, amount: wantAmount },
      ratio,
      endsIn,
      ally: row.hasClass('trade-ally'),
    });
  });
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
  const rate: MarketRate | null = m > 0 && k > 0 ? { m: m / d, k: k / d, exact: true } : estimateMarketRate(offers);
  return { kind: 'marketplace', rate, pageTime: pageTime($), offers, trades };
}

export function parseMarketplaceText(text: string): MarketplaceRecord {
  const offers: MarketOffer[] = [];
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
    const r = line.match(OFFER_RE);
    if (!r) continue;
    const [, giveAmount, give, wantAmount, want, ratio, dd, hh, mm, ss] = r;
    offers.push({
      id: null,
      give: { res: resOf(give), amount: parseNumber(giveAmount) ?? 0 },
      want: { res: resOf(want), amount: parseNumber(wantAmount) ?? 0 },
      ratio: decimal(ratio),
      endsIn: Number(dd ?? 0) * 86400 + Number(hh ?? 0) * 3600 + Number(mm ?? 0) * 60 + Number(ss),
      ally: false,
    });
  }
  return { kind: 'marketplace', rate: shownRate(text) ?? estimateMarketRate(offers), pageTime: null, offers, trades };
}

/**
 * Market rate (metal and crystal per deuterium) estimated from the offers' shown exchange rates: each offer gives
 * `ratio = (give / rate[give]) / (want / rate[want])`, solved by least squares in log space. A resource no offer ties to
 * deuterium (directly or through the other one) stays null; null when nothing can be estimated.
 */
export function estimateMarketRate(offers: MarketOffer[]): MarketRate | null {
  // log rate[want] - log rate[give] = log ratio - log give + log want; unknowns x = (log m, log k), log d = 0
  let amm = 0, amk = 0, akk = 0, bm = 0, bk = 0;
  for (const o of offers) {
    if (!o.ratio || o.ratio <= 0 || o.give.res === o.want.res || o.give.amount <= 0 || o.want.amount <= 0) continue;
    const y = Math.log(o.ratio) - Math.log(o.give.amount) + Math.log(o.want.amount);
    const cm = (o.want.res === 'm' ? 1 : 0) - (o.give.res === 'm' ? 1 : 0);
    const ck = (o.want.res === 'k' ? 1 : 0) - (o.give.res === 'k' ? 1 : 0);
    amm += cm * cm;
    amk += cm * ck;
    akk += ck * ck;
    bm += cm * y;
    bk += ck * y;
  }
  const det = amm * akk - amk * amk;
  if (det > 1e-9) {
    return { m: Math.exp((bm * akk - bk * amk) / det), k: Math.exp((amm * bk - amk * bm) / det), exact: false };
  }
  // only one resource is traded against deuterium
  if (amm > 0 && amk === 0) return { m: Math.exp(bm / amm), k: null, exact: false };
  if (akk > 0 && amk === 0) return { m: null, k: Math.exp(bk / akk), exact: false };
  return null;
}
