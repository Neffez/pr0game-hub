import type { DB } from '../db.js';
import { DISPLAY } from './sql.js';

/** Metal and crystal per 1 deuterium; source 'source' (page source), 'text' (rounded from a copied page) or 'manual'. */
export interface MarketRate {
  m: number;
  k: number;
  source: 'source' | 'text' | 'manual';
  time: number;
  by: string | null;
}

const RATE_SELECT = `SELECT r.metal AS m, r.crystal AS k, r.source, r.time, ${DISPLAY} AS by
  FROM market_rates r LEFT JOIN users u ON u.id = r.user_id
  WHERE r.group_id = ? ORDER BY r.time DESC, r.id DESC`;

/** The group's current market rate: the newest synced or set one. */
export function latestMarketRate(db: DB, groupId: number): MarketRate | null {
  return (db.prepare(`${RATE_SELECT} LIMIT 1`).get(groupId) as MarketRate | undefined) ?? null;
}

export function marketRates(db: DB, groupId: number, limit = 30): MarketRate[] {
  return db.prepare(`${RATE_SELECT} LIMIT ?`).all(groupId, limit) as MarketRate[];
}

/** One point of the rate history: metal and crystal per 1 deuterium at `time` (epoch seconds). */
export interface MarketRatePoint {
  time: number;
  m: number;
  k: number;
}

/**
 * The group's whole rate history for the chart, oldest first. A row's time is the last sync that still saw its rate
 * (an unchanged rate moves the newest row on), so a rate holds from just after the row before up to its own time. Days
 * without a rate of the group get the game's closing rate of the day, at their end; not while a rate set by hand holds.
 */
export function marketRateHistory(db: DB, groupId: number, limit = 5000): MarketRatePoint[] {
  const rows = db
    .prepare('SELECT time, metal AS m, crystal AS k FROM market_rates WHERE group_id = ? ORDER BY time DESC, id DESC LIMIT ?')
    .all(groupId, limit) as MarketRatePoint[];
  if (!rows.length) return [];
  const days = db
    .prepare(
      `SELECT d.day_end AS time, d.metal AS m, d.crystal AS k FROM market_daily_rates d
        WHERE d.group_id = ? AND d.day_end < ?
          AND NOT EXISTS (SELECT 1 FROM market_rates r WHERE r.group_id = d.group_id AND r.time BETWEEN d.day_start AND d.day_end)
          AND COALESCE((SELECT r.source FROM market_rates r WHERE r.group_id = d.group_id AND r.time < d.day_start
                         ORDER BY r.time DESC, r.id DESC LIMIT 1), '') <> 'manual'`,
    )
    .all(groupId, rows[0].time) as MarketRatePoint[];
  return [...rows.reverse(), ...days].sort((a, b) => a.time - b.time);
}

export interface MarketTradeRow {
  time: number;
  give: { res: string; amount: number };
  want: { res: string; amount: number };
  /** `give` went to the game's bank, which pays less than the market rate */
  bank: boolean;
}

/** Synced trades of the market, newest first. */
export function marketTrades(db: DB, groupId: number, limit = 200): MarketTradeRow[] {
  const rows = db
    .prepare('SELECT time, give_res, give_amount, want_res, want_amount, bank FROM market_trades WHERE group_id = ? ORDER BY time DESC, id DESC LIMIT ?')
    .all(groupId, limit) as any[];
  return rows.map((r) => ({
    time: r.time,
    give: { res: r.give_res, amount: r.give_amount },
    want: { res: r.want_res, amount: r.want_amount },
    bank: !!r.bank,
  }));
}

/** The latest marketplace sync: the average rate of 7 days and what players offer (null: fewer than three of them). */
export interface MarketSync {
  syncedAt: number;
  syncedBy: string | null;
  reference: { m: number; k: number } | null;
  available: { m: number | null; k: number | null; d: number | null };
}

export function latestMarket(db: DB, groupId: number): MarketSync | null {
  const row = db
    .prepare(
      `SELECT s.seen_at, s.reference_metal AS m, s.reference_crystal AS k, s.available_metal, s.available_crystal, s.available_deuterium, ${DISPLAY} AS name
         FROM market_syncs s LEFT JOIN users u ON u.id = s.user_id WHERE s.group_id = ?`,
    )
    .get(groupId) as any;
  if (!row) return null;
  return {
    syncedAt: row.seen_at,
    syncedBy: row.name,
    reference: row.m != null && row.k != null ? { m: row.m, k: row.k } : null,
    available: { m: row.available_metal, k: row.available_crystal, d: row.available_deuterium },
  };
}
