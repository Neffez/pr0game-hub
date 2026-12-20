/**
 * Battle report charts: the biggest battles of a universe's public battle hall as single charts (one player won
 * alone) and album charts (the winning side had several players: ACS), read from the hub's public API
 * (`/hub/api/public/battle-charts`, same origin as the tools). State and share link, the numbers of a report and the
 * shareable image (drawn on a canvas, see `drawChart`).
 */
import type { Schema } from '@pr0hub/api-types';

export type Chart = Schema<'BattleChart'>;
export type ChartEntry = Schema<'BattleChartEntry'>;
export type ChartReport = Schema<'BattleChartReport'>;
export type ChartFleet = ChartReport['fleets'][number];
export type ChartUniverse = Schema<'BattleChartUniverses'>['universes'][number];

export const KINDS = ['single', 'album'] as const;
export type Kind = (typeof KINDS)[number];
export const TOPS = [3, 5, 10] as const;
export type Top = (typeof TOPS)[number];
export const PERIODS = ['all', 'week', 'month'] as const;
export type Period = (typeof PERIODS)[number];

/** The hub's public battle charts, next to the tools (`/` tools, `/hub/` hub). */
export const API_BASE = '/hub/api/public/battle-charts';

export interface ChartsState {
  /** universe key (the game's universe id), '' = the first of the list */
  uni: string;
  kind: Kind;
  top: Top;
  period: Period;
  /** count draws (left out by default) */
  draws: boolean;
}

export const emptyState = (): ChartsState => ({ uni: '', kind: 'single', top: 3, period: 'all', draws: false });

const cleanTop = (v: unknown): Top => (TOPS as readonly number[]).includes(Number(v)) ? (Number(v) as Top) : 3;
const cleanPeriod = (v: unknown): Period => ((PERIODS as readonly unknown[]).includes(v) ? (v as Period) : 'all');
const cleanKind = (v: unknown): Kind => ((KINDS as readonly unknown[]).includes(v) ? (v as Kind) : 'single');
const cleanUni = (v: unknown) => (typeof v === 'string' && /^[\w-]{1,40}$/.test(v) ? v : '');

/** A stored or linked state with only valid values. */
export function cleanState(raw: unknown): ChartsState {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return { uni: cleanUni(r.uni), kind: cleanKind(r.kind), top: cleanTop(r.top), period: cleanPeriod(r.period), draws: r.draws === true };
}

/** Share link hash: universe, single or album, places, period, draws. */
export function encodeHash(s: ChartsState): string {
  const p = new URLSearchParams();
  if (s.uni) p.set('u', s.uni);
  p.set('k', s.kind);
  p.set('n', String(s.top));
  p.set('p', s.period);
  if (s.draws) p.set('d', '1');
  return p.toString();
}

/** Applies a share link hash; false when it holds nothing of this tool. */
export function applyHash(s: ChartsState, hash: string): boolean {
  const p = new URLSearchParams(hash.replace(/^#/, ''));
  let any = false;
  if (p.has('u')) (s.uni = cleanUni(p.get('u'))), (any = true);
  if (p.has('k')) (s.kind = cleanKind(p.get('k'))), (any = true);
  if (p.has('n')) (s.top = cleanTop(p.get('n'))), (any = true);
  if (p.has('p')) (s.period = cleanPeriod(p.get('p'))), (any = true);
  // a link with a chart says whether it counts draws
  if (any) s.draws = p.get('d') === '1';
  return any;
}

/** API address of a chart. */
export const chartUrl = (s: ChartsState, uni: string) =>
  `${API_BASE}/${encodeURIComponent(uni)}?kind=${s.kind}&top=${s.top}&period=${s.period}${s.draws ? '&draws=true' : ''}`;

/** GET of the public API; throws with the answer's code (or the HTTP status) on errors. */
export async function getJson<T>(url: string, fetcher: typeof fetch = fetch): Promise<T> {
  const res = await fetcher(url, { headers: { accept: 'application/json' } });
  if (!res.ok) {
    let code = `http_${res.status}`;
    try {
      code = ((await res.json()) as { code?: string }).code ?? code;
    } catch {
      /* no JSON body */
    }
    throw new Error(code);
  }
  return (await res.json()) as T;
}

/* ---------- numbers of a battle ---------- */

/** Winner side for the colors: the winning names green, the losing red, a draw neither. */
export function sideTone(winner: ChartEntry['winner'], side: 'attacker' | 'defender'): 'win' | 'loss' | '' {
  if (winner !== 'attacker' && winner !== 'defender') return '';
  return winner === side ? 'win' : 'loss';
}

export const names = (list: string[]) => list.filter(Boolean).join(' & ') || '–';

export interface UnitRow {
  id: string;
  before: number;
  after: number;
  repaired: number;
  lost: number;
}

/** Units of a fleet before and after the battle; the defense repaired afterwards does not count as lost. */
export function fleetRows(f: ChartFleet): UnitRow[] {
  return Object.keys(f.start)
    .map((id) => {
      const before = f.start[id] ?? 0;
      const after = f.end[id] ?? 0;
      const repaired = f.repaired?.[id] ?? 0;
      return { id, before, after, repaired, lost: Math.max(0, before - after - repaired) };
    })
    .sort((a, b) => Number(a.id) - Number(b.id));
}

export const debrisTotal = (r: ChartReport) => r.debris.metal + r.debris.crystal;
export const lootTotal = (r: ChartReport) => r.loot.metal + r.loot.crystal + r.loot.deuterium;

/** Places 2, 1, 3 from left to right, like a podium (missing places left out). */
export function podiumOrder<T extends { rank: number }>(entries: T[]): T[] {
  return [2, 1, 3].map((rank) => entries.find((e) => e.rank === rank)).filter((e): e is T => !!e);
}

/* ---------- image ---------- */

/** What `drawChart` uses of a canvas 2D context (a test passes a fake). */
export interface Ctx2D {
  font: string;
  fillStyle: string | CanvasGradient | CanvasPattern;
  strokeStyle: string | CanvasGradient | CanvasPattern;
  lineWidth: number;
  textAlign: CanvasTextAlign;
  textBaseline: CanvasTextBaseline;
  measureText(text: string): { width: number };
  fillText(text: string, x: number, y: number): void;
  fillRect(x: number, y: number, w: number, h: number): void;
  beginPath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  arc(x: number, y: number, r: number, start: number, end: number): void;
  roundRect(x: number, y: number, w: number, h: number, r: number | number[]): void;
  fill(): void;
  stroke(): void;
  createLinearGradient(x0: number, y0: number, x1: number, y1: number): CanvasGradient;
  createRadialGradient(x0: number, y0: number, r0: number, x1: number, y1: number, r1: number): CanvasGradient;
}

export interface ImageOptions {
  t: (key: string, vars?: Record<string, string | number>) => string;
  /** whole number in the page language */
  num: (n: number) => string;
  /** date and time of an epoch */
  date: (epoch: number) => string;
  /** where the image comes from (host and path of the tool) */
  site: string;
  /** the footer below the divider (the tool's address and the source); default on */
  source?: boolean;
}

export const IMAGE_WIDTH = 1200;

/**
 * A universe as the game names it: its configured name (not translated by the game, e.g. "Universe 8" or a speed
 * universe's own name), else "Universe N" in the page language from the game's id, else its key. A universe of
 * another game server gets the server: the test system (test.pr0game.com) in the page language, any other as it is.
 */
export function uniName(u: Pick<ChartUniverse, 'key' | 'gameUni' | 'server' | 'name'>, t: ImageOptions['t']): string {
  const name = u.name || (u.gameUni != null ? t('uniN', { n: u.gameUni }) : u.key);
  return u.server ? `${name} · ${u.server === 'test' ? t('testServer') : u.server}` : name;
}
const PAD = 56;
const SANS = 'Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const MONO = '"JetBrains Mono", ui-monospace, Menlo, Consolas, monospace';
const C = {
  bg: '#0d1117',
  surface: '#151b23',
  surface2: '#1c2430',
  border: '#283241',
  text: '#e6edf3',
  muted: '#8b98a9',
  faint: '#5d6a7b',
  accent: '#f2683c',
  win: '#4cc38a',
  loss: '#f2555a',
};
/** gold, silver, bronze: light and dark end of the pedestal */
export const MEDALS: Record<number, [string, string]> = {
  1: ['#f5cf63', '#c8961e'],
  2: ['#dfe5ec', '#9aa6b4'],
  3: ['#e3a26f', '#a8642f'],
};
const PEDESTAL: Record<number, number> = { 1: 200, 2: 150, 3: 112 };

const toneColor = (tone: string) => (tone === 'win' ? C.win : tone === 'loss' ? C.loss : C.text);

/** `text` shortened with … to fit `max` pixels in the current font. */
export function ellipsize(ctx: Pick<Ctx2D, 'measureText'>, text: string, max: number): string {
  if (ctx.measureText(text).width <= max) return text;
  let lo = 0;
  let hi = text.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (ctx.measureText(text.slice(0, mid) + '…').width <= max) lo = mid;
    else hi = mid - 1;
  }
  return text.slice(0, lo).trimEnd() + '…';
}

/** Names wrapped into at most `lines` lines of `max` pixels, broken between names; what does not fit ends in …. */
export function wrapNames(ctx: Pick<Ctx2D, 'measureText'>, list: string[], max: number, lines: number): string[] {
  const parts = list.filter(Boolean).length ? list.filter(Boolean) : ['–'];
  const rows: string[][] = [[]];
  for (const p of parts) {
    const cur = rows[rows.length - 1];
    if (!cur.length || ctx.measureText([...cur, p].join(' & ') + ' &').width <= max) cur.push(p);
    else rows.push([p]);
  }
  if (rows.length > lines) rows.splice(lines - 1, rows.length, rows.slice(lines - 1).flat());
  return rows.map((r, i) => ellipsize(ctx, r.join(' & ') + (i < rows.length - 1 ? ' &' : ''), max));
}

const font = (weight: number, size: number, family = SANS) => `${weight} ${size}px ${family}`;

/**
 * Draws the chart as a shareable image `IMAGE_WIDTH` wide and returns its height; with `draw` false it only
 * measures (to size the canvas first). Places 1 to 3 of a top 3 stand on a podium, longer charts are a list.
 */
export function drawChart(ctx: Ctx2D, chart: Chart, o: ImageOptions, draw = true): number {
  const W = IMAGE_WIDTH;
  const inner = W - 2 * PAD;
  const text = (s: string, x: number, y: number, f: string, color: string, align: CanvasTextAlign = 'left') => {
    if (!draw) return;
    ctx.font = f;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(s, x, y);
  };
  const measure = (s: string, f: string) => ((ctx.font = f), ctx.measureText(s).width);

  /* header */
  let y = PAD + 22;
  ctx.font = font(700, 20);
  text(ellipsize(ctx, o.t('imgKicker', { uni: uniName(chart.universe, o.t) }).toUpperCase(), inner), PAD, y, font(700, 20), C.accent);
  y += 56;
  ctx.font = font(700, 46);
  text(ellipsize(ctx, o.t('imgTitle', { n: chart.top, kind: o.t('kind_' + chart.kind) }), inner), PAD, y, font(700, 46), C.text);
  y += 38;
  const sub = [o.t('period_' + chart.period), chart.draws ? o.t('withDraws') : '', chart.updatedAt ? o.t('asOf', { date: o.date(chart.updatedAt) }) : ''].filter(Boolean).join(' · ');
  text(sub, PAD, y, font(400, 22), C.muted);
  y += 44;

  /* body */
  if (!chart.entries.length) {
    y += 40;
    text(o.t('empty'), W / 2, y, font(500, 26), C.muted, 'center');
    y += 60;
  } else if (chart.top <= 3) {
    y = podium(y);
  } else {
    y = list(y);
  }

  /* footer: the tool's address and the source, unless left out */
  if (o.source === false) return y + PAD;
  y += 28;
  if (draw) {
    ctx.fillStyle = C.border;
    ctx.fillRect(PAD, y, inner, 1);
  }
  y += 40;
  text(o.site, PAD, y, font(500, 18), C.muted);
  text(o.t('imgSource'), W - PAD, y, font(400, 18), C.faint, 'right');
  const height = y + PAD - 12;
  return height;

  function podium(top: number): number {
    const gap = 24;
    const colW = (inner - 2 * gap) / 3;
    const order = podiumOrder(chart.entries);
    const slots = order.length === 3 ? [0, 1, 2] : order.length === 2 ? [0, 1] : [1];
    const nameLines = (list: string[]) => ((ctx.font = font(600, 24)), wrapNames(ctx, list, colW - 32, 3));
    const cards = order.map((e) => {
      const a = nameLines(e.attackers);
      const d = nameLines(e.defenders);
      // names, VS, names, units, label, date
      const h = 24 + a.length * 32 + 30 + d.length * 32 + 22 + 44 + 26 + (e.time ? 28 : 0) + 18;
      return { e, a, d, h };
    });
    const tallest = Math.max(...cards.map((c) => c.h + 18 + PEDESTAL[c.e.rank]));
    const base = top + tallest;
    cards.forEach((c, i) => {
      const x = PAD + slots[i] * (colW + gap);
      const ped = PEDESTAL[c.e.rank];
      const pedTop = base - ped;
      const cardTop = pedTop - 18 - c.h;
      const cx = x + colW / 2;
      if (draw) {
        ctx.fillStyle = C.surface;
        ctx.beginPath();
        ctx.roundRect(x, cardTop, colW, c.h, 14);
        ctx.fill();
        ctx.strokeStyle = c.e.rank === 1 ? MEDALS[1][1] : C.border;
        ctx.lineWidth = c.e.rank === 1 ? 2 : 1;
        ctx.stroke();
        const g = ctx.createLinearGradient(0, pedTop, 0, base);
        g.addColorStop(0, MEDALS[c.e.rank][0]);
        g.addColorStop(1, MEDALS[c.e.rank][1]);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.roundRect(x, pedTop, colW, ped, [12, 12, 0, 0]);
        ctx.fill();
      }
      text(String(c.e.rank), cx, pedTop + Math.min(ped - 24, 118), font(800, c.e.rank === 1 ? 104 : 84), 'rgba(13,17,23,0.82)', 'center');
      let cy = cardTop + 24;
      for (const l of c.a) text(l, cx, (cy += 32) - 6, font(600, 24), toneColor(sideTone(c.e.winner, 'attacker')), 'center');
      text('VS', cx, (cy += 30) - 6, font(700, 16), C.faint, 'center');
      for (const l of c.d) text(l, cx, (cy += 32) - 6, font(600, 24), toneColor(sideTone(c.e.winner, 'defender')), 'center');
      cy += 22;
      ctx.font = font(700, 36, MONO);
      const units = o.num(c.e.units);
      const unitsFont = measure(units, font(700, 36, MONO)) > colW - 24 ? font(700, 28, MONO) : font(700, 36, MONO);
      text(units, cx, (cy += 44) - 6, unitsFont, c.e.rank === 1 ? MEDALS[1][0] : C.text, 'center');
      text(o.t('units'), cx, (cy += 26) - 4, font(500, 16), C.muted, 'center');
      if (c.e.time) text(o.date(c.e.time), cx, (cy += 28) - 2, font(400, 17), C.faint, 'center');
    });
    return base;
  }

  function list(top: number): number {
    const rowH = 96;
    const unitsW = 250;
    chart.entries.forEach((e, i) => {
      const ry = top + i * rowH;
      const mid = ry + rowH / 2;
      if (draw && i) {
        ctx.fillStyle = C.border;
        ctx.fillRect(PAD, ry, inner, 1);
      }
      // rank badge
      if (draw) {
        const medal = MEDALS[e.rank];
        if (medal) {
          const g = ctx.createLinearGradient(0, mid - 28, 0, mid + 28);
          g.addColorStop(0, medal[0]);
          g.addColorStop(1, medal[1]);
          ctx.fillStyle = g;
        } else ctx.fillStyle = C.surface2;
        ctx.beginPath();
        ctx.arc(PAD + 28, mid, 28, 0, Math.PI * 2);
        ctx.fill();
      }
      text(String(e.rank), PAD + 28, mid + 10, font(800, 28), MEDALS[e.rank] ? 'rgba(13,17,23,0.85)' : C.text, 'center');
      // names: attackers VS defenders, both shortened to fit
      const x0 = PAD + 76;
      const room = inner - 76 - unitsW - 16;
      const nf = font(600, 25);
      const vs = '  VS  ';
      const vsW = measure(vs, font(700, 17));
      let a = names(e.attackers);
      let d = names(e.defenders);
      const half = (room - vsW) / 2;
      const aW = measure(a, nf);
      const dW = measure(d, nf);
      if (aW + dW > room - vsW) {
        const aMax = aW < half ? aW : dW < half ? room - vsW - dW : half;
        ctx.font = nf;
        a = ellipsize(ctx, a, aMax);
        d = ellipsize(ctx, d, room - vsW - measure(a, nf));
      }
      const ny = mid - 4;
      text(a, x0, ny, nf, toneColor(sideTone(e.winner, 'attacker')));
      const ax = x0 + measure(a, nf);
      text(vs, ax, ny - 1, font(700, 17), C.faint);
      text(d, ax + vsW, ny, nf, toneColor(sideTone(e.winner, 'defender')));
      // date and losses
      const meta = [e.time ? o.date(e.time) : '', e.report ? o.t('imgLosses', { a: o.num(e.report.lost.attacker), d: o.num(e.report.lost.defender) }) : '']
        .filter(Boolean)
        .join('   ·   ');
      ctx.font = font(400, 18);
      text(ellipsize(ctx, meta, room), x0, mid + 28, font(400, 18), C.muted);
      // units
      const units = o.num(e.units);
      text(units, W - PAD, mid + 2, font(700, measure(units, font(700, 30, MONO)) > unitsW ? 24 : 30, MONO), e.rank === 1 ? MEDALS[1][0] : C.text, 'right');
      text(o.t('units'), W - PAD, mid + 28, font(500, 15), C.faint, 'right');
    });
    return top + chart.entries.length * rowH;
  }
}

/** Paints the background of the image (call before `drawChart`). */
export function drawBackground(ctx: Ctx2D, height: number) {
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, IMAGE_WIDTH, height);
  const glow = ctx.createRadialGradient(IMAGE_WIDTH * 0.85, -40, 0, IMAGE_WIDTH * 0.85, -40, 700);
  glow.addColorStop(0, 'rgba(242,104,60,0.16)');
  glow.addColorStop(1, 'rgba(242,104,60,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, IMAGE_WIDTH, height);
  ctx.fillStyle = C.accent;
  ctx.fillRect(0, 0, IMAGE_WIDTH, 6);
}
