import * as cheerio from 'cheerio/slim';
import type { CheerioAPI } from 'cheerio';
import type { EmpireRecord, MarketplaceRecord } from '../types.js';
import { nodeToText, normalizeText } from '../util.js';
import { isEmpireHtml, parseEmpireHtml } from './empire.js';
import { isMarketplaceHtml, parseMarketplaceHtml } from './marketplace.js';

/**
 * Pasted page source for the fleet value tool: the empire page (units per planet and moon, ships in flight), the
 * marketplace (the exact reference rate) or, for any other page such as a battle report, the page as text the way a
 * browser copy shows it. A small entry point on `cheerio/slim` so the tools load the page parser only when a page
 * source is pasted, without the whole `parsePage`.
 */
export type FleetPage =
  | { kind: 'empire'; empire: EmpireRecord }
  | { kind: 'marketplace'; market: MarketplaceRecord }
  | { kind: 'text'; text: string };

/** Page source rather than copied text. */
export function looksLikePageSource(s: string): boolean {
  return /<(html|body|div|table|tr)[\s>]/i.test(s.slice(0, 20000));
}

/** The page in `html` (its source), null when it is no page source. */
export function parseFleetPage(html: string): FleetPage | null {
  if (!looksLikePageSource(html)) return null;
  const $ = cheerio.load(html, { xml: { xmlMode: false, decodeEntities: true } }) as unknown as CheerioAPI;
  if (isEmpireHtml($)) {
    const empire = parseEmpireHtml($);
    if (empire) return { kind: 'empire', empire };
  }
  if (isMarketplaceHtml($)) return { kind: 'marketplace', market: parseMarketplaceHtml($) };
  return { kind: 'text', text: normalizeText(nodeToText($.root().children().toArray())) };
}
