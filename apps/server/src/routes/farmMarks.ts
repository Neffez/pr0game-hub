import type { FastifyInstance } from 'fastify';
import { HttpError } from '../auth.js';
import type { GroupContext } from '../context.js';
import type { DB } from '../db.js';
import { events } from '../events.js';
import { contextOf } from './util.js';

interface MarkBody {
  g?: number;
  s?: number;
  p?: number;
  type?: string;
  note?: string | null;
}

/**
 * The member's own farm list: planets and moons they keep farming. A mark does not run out and, unlike a claim, does
 * not keep the others away; each member has their own list.
 */
export function farmMarksRoutes(app: FastifyInstance, db: DB) {
  const ctxOf = contextOf(db);
  const changed = (ctx: GroupContext) => events.publish(ctx.groupId, { type: 'data', tables: ['farm_marks'], userId: ctx.user.id });
  const noteOf = (v: unknown) => {
    const note = v == null ? '' : String(v).trim();
    if (note.length > 200) throw new HttpError(400, 'note_too_long', 'Note too long');
    return note || null;
  };

  /** The caller's farm list with the owner (galaxy data), newest first. */
  app.get<{ Params: { uni: string } }>('/api/:uni/farm-marks', async (req) => {
    const ctx = ctxOf(req);
    return db
      .prepare(
        `SELECT m.id, m.g, m.s, m.p, m.planet_type, m.note, m.created_at,
           pl.player_id, pr.name AS player_name, CASE WHEN m.planet_type = 'moon' THEN pl.moon_name ELSE pl.name END AS planet_name
         FROM farm_marks m
         LEFT JOIN planets pl ON pl.group_id = m.group_id AND pl.g = m.g AND pl.s = m.s AND pl.p = m.p
         LEFT JOIN players pr ON pr.id = pl.player_id
         WHERE m.group_id = ? AND m.user_id = ? ORDER BY m.created_at DESC, m.id DESC`,
      )
      .all(ctx.groupId, ctx.user.id);
  });

  /** Puts a planet or moon on the caller's farm list (again: changes the note). */
  app.post<{ Params: { uni: string }; Body: MarkBody }>('/api/:uni/farm-marks', async (req) => {
    const ctx = ctxOf(req);
    const b = req.body ?? {};
    const { galaxies, systems, positions } = ctx.universe.settings;
    const inRange = (v: unknown, max: number) => Number.isInteger(v) && (v as number) >= 1 && (v as number) <= max;
    if (!inRange(b.g, galaxies) || !inRange(b.s, systems) || !inRange(b.p, positions)) throw new HttpError(400, 'coords_invalid', 'Invalid coordinates');
    const type = b.type == null || b.type === 'planet' ? 'planet' : b.type === 'moon' ? 'moon' : null;
    if (!type) throw new HttpError(400, 'type_invalid', 'type: planet or moon');
    const note = noteOf(b.note);
    db.prepare(
      `INSERT INTO farm_marks (group_id, user_id, g, s, p, planet_type, note) VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (group_id, user_id, g, s, p, planet_type) DO UPDATE SET note = excluded.note`,
    ).run(ctx.groupId, ctx.user.id, b.g, b.s, b.p, type, note);
    const id = db
      .prepare('SELECT id FROM farm_marks WHERE group_id = ? AND user_id = ? AND g = ? AND s = ? AND p = ? AND planet_type = ?')
      .pluck()
      .get(ctx.groupId, ctx.user.id, b.g, b.s, b.p, type) as number;
    changed(ctx);
    return { id };
  });

  /** Takes a planet or moon off the caller's farm list. */
  app.delete<{ Params: { uni: string; id: string } }>('/api/:uni/farm-marks/:id', async (req) => {
    const ctx = ctxOf(req);
    const res = db.prepare('DELETE FROM farm_marks WHERE id = ? AND group_id = ? AND user_id = ?').run(Number(req.params.id), ctx.groupId, ctx.user.id);
    if (!res.changes) throw new HttpError(404, 'farm_mark_not_found', 'Not on your farm list');
    changed(ctx);
    return { ok: true };
  });
}
