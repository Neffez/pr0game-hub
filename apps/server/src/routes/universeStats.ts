import type { FastifyInstance } from 'fastify';
import { HttpError } from '../auth.js';
import type { DB } from '../db.js';
import { listUniverseStats, readUniverseStats } from '../universeStats.js';

/**
 * The archived statistics files of the game (universeStats.ts) for the universe statistics tool: public game data,
 * no login. Same origin as the tools; the game's own file has no CORS header for the browser.
 */
export function universeStatsRoutes(app: FastifyInstance, db: DB) {
  app.get('/api/public/universe-stats', async (_req, reply) => {
    reply.header('Cache-Control', 'public, max-age=300');
    return { universes: listUniverseStats(db) };
  });

  app.get<{ Params: { uni: string; takenAt: string } }>('/api/public/universe-stats/:uni/:takenAt', async (req, reply) => {
    const uni = Number(req.params.uni);
    const takenAt = Number(req.params.takenAt);
    if (!Number.isInteger(uni) || !Number.isInteger(takenAt)) throw new HttpError(400, 'invalid', 'Universe and snapshot time must be numbers');
    const players = readUniverseStats(db, uni, takenAt);
    if (!players) throw new HttpError(404, 'not_found', 'No such snapshot');
    // a snapshot never changes
    reply.header('Cache-Control', 'public, max-age=604800, immutable');
    return { uni, takenAt, players };
  });
}
