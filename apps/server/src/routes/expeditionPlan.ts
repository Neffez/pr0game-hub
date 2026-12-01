import type { FastifyInstance } from 'fastify';
import { DEFAULT_RATES, expoCalcLink, fleetPoints, prepareWave, type Candidate, type Fleet, type NightTrip, type WaveSettings } from '@pr0hub/expedition';
import { encodeUnitOverrides } from '@pr0hub/core/universe';
import { HttpError } from '../auth.js';
import { runExpeditionInWorker, throttle } from '../battle.js';
import { config } from '../config.js';
import { catalogOf, universeNow } from '../context.js';
import type { DB } from '../db.js';
import { latestEmpire } from '../repo/empire.js';
import { sharedFleets } from '../repo/fleets.js';
import { latestMarketRate } from '../repo/market.js';
import { memberSlots } from '../repo/slots.js';
import { deckOf } from './deck.js';
import { contextOf } from './util.js';

const bad = (message: string) => new HttpError(400, 'plan_invalid', message);
const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const int = (v: unknown, what: string, min: number, max: number) => {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < min || v > max) throw bad(`${what}: integer ${min}-${max}`);
  return v;
};
const pick = <T extends string>(v: unknown, what: string, values: readonly T[]): T => {
  if (!values.includes(v as T)) throw bad(`${what}: one of ${values.join(', ')}`);
  return v as T;
};

export interface PlanRequest {
  settings: Partial<WaveSettings>;
  /** epoch seconds to be back at (night expedition), instead of a time of day */
  wake: number | null;
  runs: number;
}

/** Checks the body of a plan request: every field optional, the planner's defaults otherwise. */
export function parsePlanRequest(body: unknown): PlanRequest {
  const b = body == null ? {} : body;
  if (!isObject(b)) throw bad('JSON object expected');
  const s: Partial<WaveSettings> = {};
  if (b.start != null) {
    if (typeof b.start !== 'string' || !/^\d+:\d+:\d+$/.test(b.start)) throw bad('start: "g:s:p"');
    s.start = b.start;
  }
  if (b.slots != null) s.slots = int(b.slots, 'slots', 1, 99);
  if (b.flying != null) {
    if (typeof b.flying !== 'boolean') throw bad('flying: boolean');
    s.flying = b.flying;
  }
  if (b.goal != null) s.goal = pick(b.goal, 'goal', ['perHour', 'cheapest'] as const);
  if (b.cargo != null) s.cargo = pick(b.cargo, 'cargo', ['auto', 'Big', 'Medium', 'Small'] as const);
  if (b.probe != null) {
    if (typeof b.probe !== 'boolean') throw bad('probe: boolean');
    s.probe = b.probe;
  }
  if (b.lead != null) s.lead = b.lead === 'auto' || b.lead === 'none' ? b.lead : int(b.lead, 'lead ("auto", "none" or a ship id)', 200, 299);
  if (b.hold != null) s.hold = int(b.hold, 'hold', 1, 99);
  if (b.speed != null) {
    s.speed = int(b.speed, 'speed', 10, 100);
    if (s.speed % 10) throw bad('speed: 10, 20, … 100');
  }
  let wake: number | null = null;
  if (b.night != null) {
    if (typeof b.night === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(b.night)) s.night = b.night;
    else if (typeof b.night === 'number' && Number.isInteger(b.night) && b.night > 0) wake = b.night;
    else throw bad('night: "HH:MM" (universe time zone) or epoch seconds');
  }
  if (b.use != null) {
    if (!isObject(b.use)) throw bad('use: { shipId: boolean }');
    const use: Record<string, boolean> = {};
    for (const [id, v] of Object.entries(b.use)) {
      if (!/^2\d\d$/.test(id) || typeof v !== 'boolean') throw bad('use: { shipId: boolean }');
      use[id] = v;
    }
    s.use = use;
  }
  if (b.deck != null) s.deck = pick(b.deck, 'deck', ['remaining', 'full'] as const);
  if (b.target != null) {
    if (typeof b.target !== 'string' || !/^\d+:\d+$/.test(b.target)) throw bad('target: "g:s"');
    s.target = b.target;
  }
  if (b.topPoints != null) s.topPoints = int(b.topPoints, 'topPoints', 0, Number.MAX_SAFE_INTEGER);
  const runs = b.runs == null ? 20 : int(b.runs, 'runs', 1, 50);
  return { settings: s, wake, runs };
}

/** A suggestion of the answer: the fleet of one expedition and what it brings on average. */
function suggestion(c: Candidate, ships: Fleet, wave: number) {
  const e = c.evaluation;
  const trip = e.trip as Partial<NightTrip> & typeof e.trip;
  const rows = Object.entries(c.fleet).filter(([, n]) => n > 0);
  const sends = Math.min(wave, ...rows.map(([id, n]) => Math.floor((ships[id] ?? 0) / n)));
  return {
    fleet: c.fleet,
    sends,
    meetsCap: c.meetsCap,
    meetsCargo: c.meetsCargo,
    points: e.points,
    cargo: e.cargo,
    value: e.value,
    perHour: e.perHour,
    perHourAll: e.perHour * sends,
    net: e.expected.net,
    gain: e.expected.gain,
    loss: e.expected.loss,
    fuel: e.expected.fuel,
    hours: e.hours,
    combatKnown: e.combatKnown,
    trip: {
      oneWay: Math.round(e.trip.oneWay),
      stay: e.trip.stay,
      fuel: e.trip.fuel,
      hold: trip.hold ?? null,
      speed: trip.speed ?? null,
      back: trip.back ?? null,
      reaches: trip.reaches ?? null,
    },
    events: e.events
      .filter((x) => x.chance > 0)
      .map((x) => ({ type: x.type, size: x.size, depleted: !!x.depleted, chance: x.chance, gain: x.gain, loss: x.loss, win: x.combat?.win ?? null })),
  };
}

/**
 * Expedition plan for scripts and AI agents: the best fleet for the caller's next wave of expeditions, computed like the
 * hub's planner (`prepareWave` / `runWave` of `@pr0hub/expedition`) from their newest empire page, fleet list, deck,
 * the statistics and the group's expeditions; the search and the battles run in the battle worker. It writes nothing,
 * so read-only API tokens may call it (`allowToken`); it shares the simulator's limits.
 */
export function expeditionPlanRoutes(app: FastifyInstance, db: DB) {
  const ctxOf = contextOf(db);

  app.post<{ Params: { uni: string } }>('/api/:uni/expeditions/plan', { config: { allowToken: true } }, async (req) => {
    const ctx = ctxOf(req);
    const { settings: wanted, wake, runs } = parsePlanRequest(req.body);
    const me = ctx.user.id;
    const units = catalogOf(ctx.universe);
    const u = ctx.universe.settings;
    const t = universeNow(ctx.universe);
    const empire = latestEmpire(db, ctx, me);
    const fleets = sharedFleets(db, ctx.groupId, me, me);
    const top = db
      .prepare(
        `SELECT ps.points, p.name FROM player_scores ps JOIN players p ON p.id = ps.player_id
         WHERE ps.snapshot_id = (SELECT id FROM stat_snapshots WHERE group_id = ? AND who = 'player' AND type = 1 ORDER BY stat_time DESC LIMIT 1)
         ORDER BY ps.rank LIMIT 1`,
      )
      .get(ctx.groupId) as { points: number; name: string } | undefined;
    const deck = deckOf(db, ctx, me).state;
    const expeditions = db
      .prepare('SELECT g, s FROM expeditions WHERE group_id = ? AND COALESCE(time, created_at) >= ? AND COALESCE(time, created_at) <= ?')
      .all(ctx.groupId, t - 86400, t) as { g: number | null; s: number | null }[];
    const slots = memberSlots(db, ctx, me, fleets);
    const rate = latestMarketRate(db, ctx.groupId);
    const w = prepareWave(
      {
        empire: empire ? { time: empire.time, planets: empire.rec.planets, research: empire.rec.research } : null,
        fleets: fleets?.data ?? [],
        syncedTop: top?.points ?? null,
        deck: { cards: deck.cards, remainingTotal: deck.remainingTotal },
        fullDeck: ctx.universe.deck,
        expeditions,
        slots: slots ? { used: slots.expeditions.used, max: slots.expeditions.max } : null,
        universe: u,
        rates: rate ? { metal: rate.m, crystal: rate.k } : DEFAULT_RATES,
        units,
        now: t,
        timeZone: u.timezone,
        runs,
      },
      wanted,
    );
    if (w.job && wake != null) w.job.night = { start: t, wake, maxBlock: w.holdBlocks };
    const reason = !empire ? 'no_empire' : !w.topPoints ? 'no_top_points' : !w.job ? 'no_ships' : null;

    let result: Awaited<ReturnType<typeof runExpeditionInWorker>> | null = null;
    if (w.job) {
      throttle(me);
      result = await runExpeditionInWorker(w.job, ctx.universe.units);
    }
    const best = result?.candidates[0] ?? null;
    const home: Fleet = {};
    if (best) {
      for (const [id, n] of Object.entries(w.ships)) {
        const left = n - (best.fleet[id] ?? 0) * w.wave;
        if (left > 0) home[id] = left;
      }
    }
    const base = u.flightCalculatorUrl ? new URL('../expedition-calculator/', u.flightCalculatorUrl.split('#')[0]).href : `${config.toolsUrl}expedition-calculator/`;
    const night = w.job?.night ?? null;
    return {
      reason,
      start: w.body ? { coords: w.body.coords, moon: w.body.moon, name: w.body.name } : null,
      bodies: w.bodies.map((b) => ({ coords: b.coords, moon: b.moon, name: b.name, points: fleetPoints({ ...b.ships }, units) })),
      ships: w.ships,
      flying: w.body?.flying ?? {},
      wave: w.wave,
      slots: { max: w.slotMax, free: w.slotsFree },
      target: w.target,
      traffic: { target: w.known, start: w.startKnown },
      topPoints: w.topPoints,
      topPlayer: wanted.topPoints == null ? (top?.name ?? null) : null,
      caps: { ships: w.caps.ships, resources: w.caps.resources },
      deck: { remaining: w.useRemaining, left: w.deckLeft },
      night: night ? { wake: night.wake } : null,
      battles: result?.battles ?? false,
      suggestions: (result?.candidates ?? []).map((c) => suggestion(c, w.ships, w.wave)),
      home,
      link:
        best && w.body && w.target
          ? expoCalcLink(base, u, {
              topPoints: w.topPoints,
              from: w.body.coords,
              target: w.target,
              hold: wanted.hold ?? 1,
              speed: wanted.speed ?? 100,
              night: wanted.night ?? null,
              traffic: w.known,
              research: w.research,
              fleet: best.fleet,
              available: w.ships,
              goal: wanted.goal ?? 'perHour',
              cargo: wanted.cargo ?? 'auto',
              probe: wanted.probe ?? true,
              lead: wanted.lead ?? 'auto',
              use: wanted.use ?? {},
              slots: w.wave,
              rate: rate ? { m: rate.m, k: rate.k } : null,
              units: encodeUnitOverrides(ctx.universe.units),
            })
          : null,
    };
  });
}
