import { explainNoData, localToEpoch, parsePage, withUnits, type HubRecord, type ParseInput, type ParseResult, type SpyReportRecord, type Explanation, type UnitCatalog } from '@pr0hub/core';
import { gunzipSync, gzipSync } from 'node:zlib';
import { HttpError } from './auth.js';
import { config } from './config.js';
import { catalogOf, catalogOfGroup, isRunning, type GroupContext } from './context.js';
import { now, type DB } from './db.js';
import { events } from './events.js';
import { foreignRecords } from './plausibility.js';
import { galaxyMark } from './repo/activity.js';
import { messageShare } from './repo/messages.js';
import { catchUpBuildState } from './repo/buildOrders.js';
import { recordOnboarding } from './repo/onboarding.js';
import { catchUpPlans } from './repo/plans.js';
import { Players } from './repo/players.js';
import { shareSyncsEnabled } from './repo/presence.js';
import { Store } from './store.js';
import { probeImpact, type SyncImpact } from './syncImpact.js';
import { addCredits, dayOf, FRESH_SCORE, type Credit } from './repo/achievements.js';
import { countSync } from './repo/syncCount.js';
import { freshnessOf } from './repo/freshness.js';

export interface IngestTarget {
  groupId: number;
  /** member the data counts for */
  userId: number;
  timezone: string;
  /** member who pasted it, when syncing for another member */
  syncedBy?: number;
}

export interface IngestSummary {
  pageType: ParseResult['pageType'];
  source: ParseResult['source'];
  lang: ParseResult['lang'];
  /** stable codes, translated by the web app */
  warnings: string[];
  counts: Record<string, { new: number; duplicate: number }>;
  /** short description for the preview, per record (formatted by the web app) */
  preview: PreviewItem[];
  /** loot settlements (raid plans) the messages count for: battles, fleet returns, recycling and missiles at their target */
  settlements?: SettlementHit[];
  /** why nothing was found (no records), see `explainNoData` */
  explain?: Explanation;
  /** what the saved sync changed (not with `dryRun`), see `probeImpact` */
  impact?: SyncImpact;
}

export interface SettlementHit {
  id: number;
  mission: string;
  g: number;
  s: number;
  p: number;
  planet_type: string;
  target_time: number;
  /** record kinds that count for it */
  kinds: string[];
}

/** How long after its time a plan still takes messages (recycling, returns) and how long before (missiles). */
const SETTLEMENT_BEFORE = 86400;
const SETTLEMENT_AFTER = 3 * 86400;

/**
 * Launched or done raid plans whose settlement takes the records: battle, fleet return, recycling and missile
 * messages at the plan's target around its time.
 */
export function settlementsFor(db: DB, target: IngestTarget, records: HubRecord[]): SettlementHit[] {
  const find = db.prepare(
    `SELECT id, mission, g, s, p, planet_type, target_time FROM attack_plans
     WHERE group_id = ? AND g = ? AND s = ? AND p = ? AND (? IS NULL OR planet_type = ?) AND status IN ('launched', 'done')
       AND target_time BETWEEN ? AND ?
     ORDER BY ABS(target_time - ?) LIMIT 1`,
  );
  const hits = new Map<number, SettlementHit>();
  for (const r of records) {
    const at =
      r.kind === 'battle' ? { c: r.coords, time: r.time, type: r.planetType }
      : r.kind === 'recycle' ? { c: r.coords, time: r.time }
      : r.kind === 'fleetReturn' ? { c: r.target, time: r.time }
      : r.kind === 'missileImpact' ? { c: r.target, time: r.time }
      : null;
    if (!at) continue;
    const time = at.time ? localToEpoch(at.time, target.timezone) : null;
    if (time == null) continue;
    const type = 'type' in at ? at.type : null;
    const plan = find.get(target.groupId, at.c.g, at.c.s, at.c.p, type, type, time - SETTLEMENT_AFTER, time + SETTLEMENT_BEFORE, time) as
      | Omit<SettlementHit, 'kinds'>
      | undefined;
    if (!plan) continue;
    const hit = hits.get(plan.id) ?? { ...plan, kinds: [] };
    if (!hit.kinds.includes(r.kind)) hit.kinds.push(r.kind);
    hits.set(plan.id, hit);
  }
  return [...hits.values()];
}

export type PreviewItem = { kind: HubRecord['kind'] } & Record<string, string | number | boolean | null>;

/** Pages that change a member's buildings, research, queues or fleets: build order and alerts are caught up after them. */
const BUILD_PAGES = new Set<ParseResult['pageType']>(['empire', 'overview', 'buildings', 'research', 'shipyard', 'fleets', 'messages']);

/** Pages another member may paste for you: reports they sent, not your empire, overview or fleets. */
export const FOR_USER_PAGES = new Set<ParseResult['pageType']>(['messages', 'combatReport']);

export type IngestLog = { info: (obj: object, msg: string) => void; warn: (obj: object, msg: string) => void };

type IngestOptions = { dryRun?: boolean; ctx?: GroupContext; log?: IngestLog };

/** Rough text of a page for the explanation of a page without data. */
const stripTags = (html: string) => html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, '\n').replace(/\n\s*\n+/g, '\n');

/** Parses and stores a page with the unit catalog of the group's universe (names, costs, points). */
export function ingest(db: DB, target: IngestTarget, input: ParseInput & { source: 'paste' | 'upload' }, opts: IngestOptions = {}): IngestSummary {
  const units = opts.ctx?.groupId === target.groupId ? catalogOf(opts.ctx.universe) : catalogOfGroup(db, target.groupId);
  return withUnits(units, () => ingestWith(db, target, { ...input, units }, opts));
}

function ingestWith(db: DB, target: IngestTarget, input: ParseInput & { source: 'paste' | 'upload' }, opts: IngestOptions): IngestSummary {
  const parsed = parsePage(input);
  if (foreignRecords(db, target, parsed.records)) {
    throw new HttpError(400, 'wrong_universe', 'The pasted page does not match the data of this universe');
  }
  if (target.syncedBy != null && !FOR_USER_PAGES.has(parsed.pageType)) {
    throw new HttpError(400, 'ingest_for_user_page', 'Only messages and reports can be synced for another member');
  }
  const summary: IngestSummary = {
    pageType: parsed.pageType,
    source: parsed.source,
    lang: parsed.lang,
    warnings: [...parsed.warnings],
    counts: {},
    // universe.json yields thousands of systems: the preview only needs a sample
    preview: parsed.records.slice(0, 100).map(describe),
    settlements: settlementsFor(db, target, parsed.records),
  };
  if (!parsed.records.length && parsed.pageType === 'unknown') summary.explain = explainNoData({ html: input.html, text: input.text || stripTags(input.html ?? ''), url: input.url });
  const started = Date.now();
  const logDone = () =>
    opts.log?.info(
      {
        groupId: target.groupId,
        userId: target.userId,
        syncedBy: target.syncedBy,
        pageType: parsed.pageType,
        source: parsed.source,
        dryRun: !!opts.dryRun,
        counts: summary.counts,
        warnings: summary.warnings,
        ms: Date.now() - started,
      },
      'ingest',
    );
  if (opts.dryRun) {
    logDone();
    return summary;
  }

  const store = new Store(db, target, summary, opts.log);
  // the feedback is optional: it never fails a sync
  let impact: (() => { impact: SyncImpact; credits: Credit[] }) | null = null;
  try {
    impact = probeImpact(db, target, parsed, store, opts.ctx);
  } catch (err) {
    opts.log?.warn({ err, groupId: target.groupId }, 'sync_impact');
  }
  // universe.json (several MB) isn't kept: a download builds it again from the hub's data
  const keep = parsed.source !== 'json';
  db.transaction(() => {
    for (const rec of parsed.records) store.record(rec);
    // onboarding: the member who synced it did this kind of page
    if (parsed.records.length) {
      recordOnboarding(db, target.groupId, target.syncedBy ?? target.userId, parsed.pageType, now());
    }
    // the recap's number of syncs: those that brought something new, for the member who pasted them, within the page
    // type's rule (repo/syncCount.ts); a galaxy page only when a system was new or changed
    const news = parsed.pageType === 'galaxy' ? store.galaxyNews : Object.values(summary.counts).some((c) => c.new > 0);
    if (news) {
      const card = parsed.records.find((r) => r.kind === 'playerCard');
      const unit = card ? String(card.ingameId ?? card.name) : null;
      const day = dayOf(now(), target.timezone);
      const by = target.syncedBy ?? target.userId;
      countSync(db, target.groupId, by, day, parsed.pageType, now(), unit);
      // a player card with something new (home planet, changed fight statistics) earns a ranking point, once a day per
      // player (the credit's key)
      if (parsed.pageType === 'playerCard' && unit) addCredits(db, target.groupId, by, day, [{ kind: 'playerCard', key: unit }]);
    }
    db.prepare('DELETE FROM raw_ingests WHERE group_id = ? AND created_at < ?').run(target.groupId, now() - config.rawRetentionDays * 86400);
    const rawId = db
      .prepare(
        `INSERT INTO raw_ingests (group_id, user_id, synced_by, source, page_type, url, summary)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        target.groupId,
        target.userId,
        target.syncedBy ?? null,
        input.source,
        parsed.pageType,
        input.url ?? null,
        JSON.stringify({ counts: summary.counts, warnings: summary.warnings, about: aboutRecords(parsed.records), news: store.news }),
      ).lastInsertRowid;
    const html = keep && input.html ? gzipSync(input.html) : null;
    const text = keep && input.text ? gzipSync(input.text) : null;
    if (html || text) db.prepare('INSERT INTO raw_ingest_pages (id, html_gz, text_gz) VALUES (?, ?, ?)').run(rawId, html, text);
  })();
  try {
    if (impact) {
      const res = impact();
      summary.impact = res.impact;
      const day = dayOf(now(), target.timezone);
      const credits = [...res.credits];
      // a "fresh" day for the member whose own pages are fresh enough after this sync (a universe.json has none of them)
      if (opts.ctx && target.syncedBy == null && parsed.source !== 'json' && (freshnessOf(db, { ...opts.ctx }, [target.userId]).get(target.userId)?.score ?? 0) >= FRESH_SCORE) {
        credits.push({ kind: 'fresh' });
      }
      if (credits.length) addCredits(db, target.groupId, target.userId, day, credits);
    }
  } catch (err) {
    opts.log?.warn({ err, groupId: target.groupId }, 'sync_impact');
  }
  if (opts.ctx && isRunning(opts.ctx.universe)) {
    // as the member the data counts for
    const syncCtx = opts.ctx.user.id === target.userId ? opts.ctx : { ...opts.ctx, user: { ...opts.ctx.user, id: target.userId } };
    if (parsed.pageType === 'overview' || parsed.pageType === 'fleets') {
      const synced = catchUpPlans(db, syncCtx, 32);
      if (synced.length) events.publish(target.groupId, { type: 'data', tables: ['attack_plans', 'target_claims'], userId: target.userId });
    }
    if (BUILD_PAGES.has(parsed.pageType)) catchUpBuildState(db, syncCtx);
  }
  const systems = parsed.records.flatMap((r) => (r.kind === 'galaxy' ? [`${r.g}:${r.s}`] : []));
  // without the member's consent the others' views still reload, but no hint names who synced
  const by = shareSyncsEnabled(db, target.userId) ? target.userId : undefined;
  events.publishIngest(target.groupId, by, publicCounts(db, target.userId, summary.counts), systems);
  logDone();
  return summary;
}

/**
 * Whether pasted HTML visibly comes from another universe than the one it is saved to: browsers copy game links as
 * absolute URLs ("https://pr0game.com/uni7/game.php?page=…"), page sources carry "Universe 7" in their title. Without
 * a game URL in the universe settings or any such marker in the paste, nothing can be told (null).
 */
export function foreignUniverse(html: string | null | undefined, gameUrl: string): string | null {
  if (!html || !gameUrl) return null;
  const strip = (url: string) => url.toLowerCase().replace(/^https?:\/\//, '').replace(/\/?$/, '/');
  const base = strip(gameUrl);
  const bases = new Set([...html.matchAll(/https?:\/\/[^\s"'<>]+?\/game\.php/gi)].map((m) => strip(m[0].slice(0, -'game.php'.length))));
  if (bases.size && !bases.has(base)) return [...bases][0];
  const title = /<title>[^<]*Univers(?:e|um)\s+(\d+)/i.exec(html)?.[1];
  const own = /\/uni(\d+)\/$/.exec(base)?.[1];
  if (title && own && title !== own) return `Universe ${title}`;
  return null;
}

/**
 * A raw sync with its stored page (null when the page was not kept): `SELECT r.*, ${RAW_PAGE_COLUMNS} FROM ${RAW_WITH_PAGE}`.
 * The pages live in `raw_ingest_pages`, apart from the sync list (migration 120).
 */
export const RAW_WITH_PAGE = 'raw_ingests r LEFT JOIN raw_ingest_pages rp ON rp.id = r.id';
export const RAW_PAGE_COLUMNS = 'rp.html_gz, rp.text_gz';

export interface RawIngest {
  group_id: number;
  user_id: number | null;
  url: string | null;
  html_gz: Buffer | null;
  text_gz: Buffer | null;
  created_at: number;
}

/** Parses a stored sync again, with the unit catalog of its universe. */
export function parseRaw(row: RawIngest, units: UnitCatalog): ParseResult {
  return parsePage({
    html: row.html_gz ? gunzipSync(row.html_gz).toString('utf8') : null,
    text: row.text_gz ? gunzipSync(row.text_gz).toString('utf8') : null,
    url: row.url,
    units,
  });
}

/** Re-runs the parser over a stored raw ingest (after parser fixes). Idempotent like a normal ingest. */
export function reparse(db: DB, rawId: number, timezone: string): IngestSummary {
  const row = db.prepare(`SELECT r.*, ${RAW_PAGE_COLUMNS} FROM ${RAW_WITH_PAGE} WHERE r.id = ?`).get(rawId) as RawIngest | undefined;
  if (!row) throw new Error('raw ingest not found');
  const units = catalogOfGroup(db, row.group_id);
  return withUnits(units, () => reparseWith(db, row, units, timezone));
}

function reparseWith(db: DB, row: RawIngest, units: UnitCatalog, timezone: string): IngestSummary {
  const parsed = parseRaw(row, units);
  const summary: IngestSummary = {
    pageType: parsed.pageType, source: parsed.source, lang: parsed.lang, warnings: parsed.warnings, counts: {}, preview: [],
  };
  // the uploader may be deleted meanwhile: attribute to a remaining member of the group
  const userId =
    row.user_id ??
    (db.prepare("SELECT user_id FROM group_members WHERE group_id = ? ORDER BY role = 'admin' DESC, joined_at LIMIT 1").pluck().get(row.group_id) as number | undefined);
  if (!userId) throw new Error('group has no members');
  const store = new Store(db, { groupId: row.group_id, userId, timezone }, summary);
  // player messages are private: never attributed to someone else; a galaxy view or marketplace was seen when it was synced
  const records = parsed.records
    .filter((r) => r.kind !== 'playerMessage' || row.user_id)
    .map((r) => (r.kind === 'galaxy' || r.kind === 'marketplace' ? { ...r, seenAt: r.seenAt ?? row.created_at } : r));
  db.transaction(() => records.forEach((r) => store.record(r)))();
  events.publishIngest(row.group_id, undefined, publicCounts(db, userId, summary.counts), null);
  return summary;
}

/** Counts for the live event: the other members only learn of new player messages when the member shares them. */
function publicCounts(db: DB, userId: number, counts: IngestSummary['counts']): IngestSummary['counts'] {
  if (!counts.player_messages || messageShare(db, userId)) return counts;
  const { player_messages: _, ...rest } = counts;
  return rest;
}

/**
 * Fills the activity log from data stored before it existed: point/fleet losses and stagnation from
 * the stat snapshots, phalanx changes from the moon spy reports. Galaxy changes can't be replayed
 * (only the latest galaxy state is stored), except the activity marks of the galaxy views still kept as raw syncs.
 * Idempotent: existing entries are kept.
 */
export function backfillActivity(db: DB, groupId: number, timezone: string): number {
  const count = () =>
    (db.prepare('SELECT COUNT(*) FROM activity_log WHERE group_id = ?').pluck().get(groupId) as number) +
    (db.prepare('SELECT COUNT(*) FROM player_activity WHERE group_id = ?').pluck().get(groupId) as number);
  const before = count();
  const summary: IngestSummary = { pageType: 'unknown', source: 'text', lang: 'de', warnings: [], counts: {}, preview: [] };
  const store = new Store(db, { groupId, userId: 0, timezone }, summary);
  const units = catalogOfGroup(db, groupId);
  withUnits(units, () => db.transaction(() => {
    const scores = db
      .prepare(
        // status at that time from the status log; unknown counts as active
        `SELECT ps.player_id, ps.points, s.type, s.stat_time,
           COALESCE((SELECT l.status FROM player_status_log l WHERE l.player_id = ps.player_id AND l.seen_at <= s.stat_time
             ORDER BY l.seen_at DESC LIMIT 1), '[]') AS status
         FROM player_scores ps JOIN stat_snapshots s ON s.id = ps.snapshot_id
         WHERE s.group_id = ? AND s.who = 'player' AND s.type IN (1, 2) ORDER BY s.stat_time`,
      )
      .all(groupId) as { player_id: number; points: number; type: number; stat_time: number; status: string }[];
    for (const r of scores) store.scoreEvents(r.player_id, r.type, r.stat_time, r.points, JSON.parse(r.status));

    const moons = db
      .prepare(
        `SELECT g, s, p, player_id, report_time, sections FROM spy_reports
         WHERE group_id = ? AND planet_type = 'moon' AND json_extract(sections, '$."0"') IS NOT NULL ORDER BY report_time`,
      )
      .all(groupId) as { g: number; s: number; p: number; player_id: number | null; report_time: number; sections: string }[];
    for (const m of moons) {
      store.phalanxEvent(
        { kind: 'spy', coords: { g: m.g, s: m.s, p: m.p }, sections: JSON.parse(m.sections) } as SpyReportRecord,
        m.report_time,
        m.player_id,
      );
    }

    const recycled = db.prepare('SELECT * FROM recycle_reports WHERE group_id = ? AND time IS NOT NULL ORDER BY time').all(groupId) as any[];
    for (const x of recycled) {
      store.recycleEvent(
        { kind: 'recycle', msgId: x.msg_id, time: null, coords: { g: x.g, s: x.s, p: x.p }, metal: x.metal, crystal: x.crystal, totalMetal: x.total_metal, totalCrystal: x.total_crystal },
        x.time, x.user_id, x.dedupe_key,
      );
    }

    // debris fields known today, as "seen" at the time of their galaxy view (unless already logged)
    const debris = db
      .prepare(
        `SELECT pl.g, pl.s, pl.p, pl.player_id, pl.debris, v.seen_at FROM planets pl
         JOIN galaxy_views v ON v.group_id = pl.group_id AND v.g = pl.g AND v.s = pl.s
         WHERE pl.group_id = ? AND pl.debris IS NOT NULL AND NOT EXISTS (
           SELECT 1 FROM activity_log l WHERE l.group_id = pl.group_id AND l.g = pl.g AND l.s = pl.s AND l.p = pl.p AND l.kind LIKE 'debris_%')`,
      )
      .all(groupId) as { g: number; s: number; p: number; player_id: number | null; debris: string; seen_at: number }[];
    for (const d of debris) store.debrisSeen({ g: d.g, s: d.s, p: d.p }, d.seen_at, d.player_id, JSON.parse(d.debris));

    // activity marks of the galaxy views synced as HTML (copied text lacks the system typed with it)
    const players = new Players(db, groupId);
    const byIngameId = db.prepare('SELECT id FROM players WHERE group_id = ? AND ingame_id = ?').pluck();
    const raws = db
      .prepare(`SELECT r.*, ${RAW_PAGE_COLUMNS} FROM ${RAW_WITH_PAGE} WHERE r.group_id = ? AND r.page_type = 'galaxy' ORDER BY r.created_at`)
      .all(groupId) as RawIngest[];
    for (const raw of raws) {
      for (const r of parseRaw(raw, units).records) {
        if (r.kind !== 'galaxy') continue;
        for (const row of r.rows) {
          if (row.activity == null) continue;
          const seenAt = store.galaxySeenAt(r, raw.created_at);
          const playerId =
            (row.playerId != null ? (byIngameId.get(groupId, row.playerId) as number | undefined) : undefined) ??
            (row.playerName ? players.byName(row.playerName, seenAt) : null);
          if (playerId) galaxyMark(db, groupId, playerId, { g: r.g, s: r.s, p: row.position }, row.activity, seenAt);
        }
      }
    }
  })());
  return count() - before;
}

/** What a sync contained, per record kind, for the admin's list of syncs (names and coordinates, not translated). */
export interface About {
  kind: HubRecord['kind'];
  count: number;
  /** a few names/coordinates to recognise the page by */
  sample: string[];
  /** statistics: ranking and category */
  who?: 'player' | 'alliance';
  type?: number | null;
}

const SAMPLE = 4;

export function aboutRecords(records: HubRecord[]): About[] {
  const c = (x: { g: number; s: number; p: number }) => `${x.g}:${x.s}:${x.p}`;
  const kinds = new Map<HubRecord['kind'], About>();
  for (const r of records) {
    let about = kinds.get(r.kind);
    if (!about) kinds.set(r.kind, (about = { kind: r.kind, count: 0, sample: [] }));
    about.count++;
    const add = (...items: string[]) => {
      for (const item of items) if (about!.sample.length < SAMPLE && !about!.sample.includes(item)) about!.sample.push(item);
    };
    switch (r.kind) {
      case 'stats':
        about.who = r.who;
        about.type = r.type;
        add(...r.rows.slice(0, SAMPLE).map((x) => x.name));
        break;
      case 'empire':
        add(...r.planets.filter((p) => p.type === 'planet').map((p) => `${p.name} ${c(p.coords)}`));
        break;
      case 'galaxy':
        add(`${r.g}:${r.s}`);
        break;
      case 'spy':
        add(`${r.playerName} ${c(r.coords)}`);
        break;
      case 'hostileSpy':
        add(`${r.fromPlayerName} → ${c(r.targetCoords)}`);
        break;
      case 'playerMessage':
        add(r.from.name);
        break;
      case 'overview':
        if (r.current) add(c(r.current.coords));
        break;
      case 'buildings':
      case 'research':
      case 'shipyard':
        add(c(r.coords));
        break;
      case 'battle':
      case 'recycle':
        add(c(r.coords));
        break;
      case 'fleetReturn':
        add(c(r.target));
        break;
      case 'transport':
        add(`${c(r.from)} → ${c(r.to)}`);
        break;
      case 'missileImpact':
        add(c(r.target));
        break;
      case 'recycleReturn':
        add(c(r.home));
        break;
      case 'battleHall':
        add(...r.entries.flatMap((e) => e.attackers));
        break;
      case 'combatReport':
        add(...r.fleets.map((f) => f.name));
        break;
      case 'fleets':
        add(...r.fleets.filter((f) => f.owner === 'own').map((f) => c(f.from.coords)));
        break;
      case 'marketplace':
        add(`${r.offers.length} offers`);
        break;
      case 'playerCard':
        add(`${r.name} ${c(r.coords)}`);
        break;
      case 'records':
        add(`${Object.keys(r.levels).length} records`);
        break;
    }
  }
  return [...kinds.values()];
}

/** Preview entry per record: kind plus the values the web app shows (texts are translated there). */
function describe(r: HubRecord): PreviewItem {
  const c = (x: { g: number; s: number; p: number }) => `[${x.g}:${x.s}:${x.p}]`;
  switch (r.kind) {
    case 'stats':
      return { kind: r.kind, who: r.who, type: r.type ?? null, rows: r.rows.length, time: r.statTime };
    case 'spy':
      return { kind: r.kind, coords: c(r.coords), moon: r.planetType === 'moon', player: r.playerName, time: r.reportTime };
    case 'battle':
      return { kind: r.kind, coords: c(r.coords), loot: r.loot.metal + r.loot.crystal + r.loot.deuterium };
    case 'expedition':
      return { kind: r.kind, event: r.event, size: r.size, depletion: r.depletion ?? null, time: r.time };
    case 'hostileSpy':
      return { kind: r.kind, from: r.fromPlayerName, fromCoords: c(r.fromCoords), target: c(r.targetCoords) };
    case 'galaxy':
      return { kind: r.kind, system: `${r.g}:${r.s}`, planets: r.rows.length };
    case 'empire':
      return { kind: r.kind, planets: r.planets.length };
    case 'overview':
      return { kind: r.kind, queues: r.queues.length };
    case 'buildings':
      return { kind: r.kind, coords: c(r.coords), moon: r.type === 'moon', buildings: r.buildings.length };
    case 'research':
      return { kind: r.kind, coords: c(r.coords), research: r.research.length, queue: r.queue.length };
    case 'shipyard':
      return {
        kind: r.kind, coords: c(r.coords), moon: r.type === 'moon', mode: r.mode,
        units: Object.values(r.units).reduce((sum, n) => sum + n, 0), queue: r.queue?.reduce((sum, q) => sum + q.count, 0) ?? 0,
      };
    case 'fleets':
      return { kind: r.kind, fleets: r.fleets.length, hostile: r.fleets.filter((f) => f.owner === 'hostile').length };
    case 'combatReport':
      return { kind: r.kind, names: r.fleets.map((f) => f.name).join(', ') };
    case 'battleHall':
      return { kind: r.kind, entries: r.entries.length, memorial: r.memorial === 2 };
    case 'marketplace':
      return { kind: r.kind, offers: r.offers.length, m: r.rate?.m ?? null, k: r.rate?.k ?? null, exact: r.rate?.exact ?? false };
    case 'recycle':
      return { kind: r.kind, coords: c(r.coords), amount: r.metal + r.crystal };
    case 'fleetReturn':
      return { kind: r.kind, coords: c(r.target), amount: r.metal + r.crystal + r.deuterium };
    case 'transport':
      return { kind: r.kind, from: c(r.from), to: c(r.to), amount: r.metal + r.crystal + r.deuterium };
    case 'missileImpact':
      return { kind: r.kind, coords: c(r.target), count: r.count };
    case 'recycleReturn':
      return { kind: r.kind, coords: c(r.home), amount: r.metal + r.crystal + r.deuterium };
    case 'playerMessage':
      return { kind: r.kind, from: r.from.name, to: r.to.map((p) => p.name).join(', '), subject: r.subject, time: r.time };
    case 'playerCard':
      return { kind: r.kind, player: r.name, coords: c(r.coords), planet: r.planetName };
    case 'records':
      return { kind: r.kind, elements: Object.keys(r.levels).length };
  }
}
