import type { FastifyInstance } from 'fastify';
import { HttpError } from '../auth.js';
import { catalogOf, getUniverse } from '../context.js';
import type { DB } from '../db.js';
import { battleChart, CHART_KINDS, CHART_PERIODS, chartUnitNames, type ChartKind, type ChartPeriod } from '../repo/publicBattleHall.js';
import { clampInt, type Q } from './util.js';

/** Most places a chart lists. */
export const MAX_CHART_TOP = 10;
/** The answers change with the hall poller (hours apart): browsers and proxies may keep them a few minutes. */
const CACHE = 'public, max-age=300';

/**
 * Public battle report charts (no login): the biggest battles of a universe's public battle hall for the tools, as
 * singles (one player won alone) or albums (the winning side had several players). Only what the game shows anyone
 * without login, without coordinates and research.
 */
export function publicChartsRoutes(app: FastifyInstance, db: DB) {
  app.get('/api/public/battle-charts', async (_req, reply) => {
    const universes = db
      .prepare(
        `SELECT u.slug, u.name, u.ended_at AS endedAt, COUNT(*) AS battles, MAX(p.last_seen) AS updatedAt
         FROM universes u JOIN public_battle_hall p ON p.universe_id = u.id AND p.memorial = 0
         GROUP BY u.id ORDER BY u.ended_at IS NOT NULL, u.is_default DESC, u.name`,
      )
      .all() as { slug: string; name: string; endedAt: number | null; battles: number; updatedAt: number }[];
    reply.header('Cache-Control', CACHE);
    return { universes };
  });

  app.get<{ Params: { uni: string }; Querystring: Q }>('/api/public/battle-charts/:uni', async (req, reply) => {
    const universe = getUniverse(db, req.params.uni);
    const kind = (req.query.kind || 'single') as ChartKind;
    if (!CHART_KINDS.includes(kind)) throw new HttpError(400, 'invalid_kind', 'kind must be single or album');
    const period = (req.query.period || 'all') as ChartPeriod;
    if (!Object.hasOwn(CHART_PERIODS, period)) throw new HttpError(400, 'invalid_period', 'period must be all, week or month');
    const top = clampInt(req.query.top, 3, 1, MAX_CHART_TOP);
    const draws = req.query.draws === 'true' || req.query.draws === '1';
    const chart = battleChart(db, universe.id, universe.settings.gameUrl, kind, period, top, draws);
    reply.header('Cache-Control', CACHE);
    return {
      universe: { slug: universe.slug, name: universe.name, endedAt: universe.endedAt },
      kind,
      period,
      top,
      draws,
      updatedAt: chart.updatedAt,
      entries: chart.entries,
      unitNames: chartUnitNames(chart.entries, catalogOf(universe)),
    };
  });
}
