/**
 * Battle report charts: the biggest battles of a universe's public battle hall as single charts (one player won
 * alone) and album charts (the winning side had several players: ACS), read from the hub's public API
 * (`/hub/api/public/battle-charts`, same origin as the tools). State and share link, the numbers of a report and the
 * shareable image (drawn on a canvas in the page's style, see `drawChart`).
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
  arc(x: number, y: number, r: number, start: number, end: number, counterclockwise?: boolean): void;
  roundRect(x: number, y: number, w: number, h: number, r: number | number[]): void;
  fill(): void;
  stroke(): void;
  createLinearGradient(x0: number, y0: number, x1: number, y1: number): CanvasGradient;
  createRadialGradient(x0: number, y0: number, r0: number, x1: number, y1: number, r1: number): CanvasGradient;
  /* used by the space style */
  shadowColor: string;
  shadowBlur: number;
  globalAlpha: number;
  letterSpacing: string;
  save(): void;
  restore(): void;
  clip(): void;
  closePath(): void;
  translate(x: number, y: number): void;
  scale(x: number, y: number): void;
}

/** Look of the image, like the page: 'space' (dark, red glow, planet horizon) or 'classic'. */
export type ImageStyle = 'space' | 'classic';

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
  /** default 'classic' */
  style?: ImageStyle;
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
  if (o.style === 'space') return drawSpaceChart(ctx, chart, o, draw);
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

/* ---------- image in the space style ---------- */

/** Fonts of the space style (loaded by the page before drawing). */
export const SPACE_FONTS = ['600 17px "Exo 2"', '800 64px "Exo 2"', '400 16px "Exo 2"', '700 42px "Chakra Petch"', '500 16px "Chakra Petch"'];
const EXO = '"Exo 2", "Segoe UI", system-ui, sans-serif';
const CHAKRA = '"Chakra Petch", "Exo 2", ui-monospace, Consolas, monospace';
const S = {
  bg: '#050507', text: '#f4f4f6', label: '#c8c8d0', muted: '#8e8e9a', faint: '#5c5c68', red: '#ff3b1f', hot: '#ff5a2e',
  glass: 'rgba(12,12,17,0.78)', line: 'rgba(255,255,255,0.08)', win: '#7ce3a6', loss: '#ff6a55',
};
/** radius of the planet whose glowing horizon closes the image */
const PLANET_R = IMAGE_WIDTH * 1.15;
const sFont = (weight: number, size: number, family = EXO) => `${weight} ${size}px ${family}`;
const sTone = (tone: string) => (tone === 'win' ? S.win : tone === 'loss' ? S.loss : S.text);

/** Fixed pseudo random numbers (mulberry32): the same stars in every image. */
function stars(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

function spaceBackground(ctx: Ctx2D, H: number) {
  const W = IMAGE_WIDTH;
  ctx.fillStyle = S.bg;
  ctx.fillRect(0, 0, W, H);
  const haze = (x: number, y: number, r: number, color: string) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  };
  haze(W * 0.12, H * 0.35, 520, 'rgba(120,18,14,0.22)');
  haze(W * 0.95, H * 0.3, 560, 'rgba(70,40,120,0.14)');
  haze(W * 0.5, 0, 700, 'rgba(255,60,30,0.05)');
  const r = stars(42);
  for (let i = 0, n = Math.round((W * H) / 1400); i < n; i++) {
    const x = r() * W;
    const y = r() * H;
    const big = r() >= 0.85;
    const size = big ? 0.9 + r() * 0.9 : 0.5 + r() * 0.6;
    ctx.fillStyle = `rgba(255,${235 + Math.round(r() * 20)},${225 + Math.round(r() * 30)},${0.15 + r() * (big ? 0.8 : 0.45)})`;
    ctx.beginPath();
    ctx.arc(x, y, size, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** The planet below `top`: atmosphere glow, glowing rim, dark body and a hot spot at the top. */
function planet(ctx: Ctx2D, H: number, top: number) {
  const W = IMAGE_WIDTH;
  const cx = W / 2;
  const cy = top + PLANET_R;
  ctx.save();
  ctx.translate(cx, top);
  ctx.scale(1, 0.32);
  let g = ctx.createRadialGradient(0, 0, 0, 0, 0, W * 0.75);
  g.addColorStop(0, 'rgba(255,90,40,0.55)');
  g.addColorStop(0.25, 'rgba(255,50,25,0.22)');
  g.addColorStop(1, 'rgba(255,40,20,0)');
  ctx.fillStyle = g;
  ctx.fillRect(-W, -W * 3, W * 2, W * 6);
  ctx.restore();
  ctx.save();
  ctx.shadowColor = 'rgba(255,55,25,1)';
  ctx.shadowBlur = 40;
  ctx.strokeStyle = 'rgba(255,70,35,0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, PLANET_R, 0, Math.PI * 2);
  ctx.stroke();
  ctx.shadowBlur = 14;
  ctx.stroke();
  ctx.restore();
  g = ctx.createLinearGradient(0, top, 0, H);
  g.addColorStop(0, '#120807');
  g.addColorStop(0.08, '#08080b');
  g.addColorStop(1, '#060608');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, PLANET_R - 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(cx, top);
  ctx.scale(1, 0.12);
  g = ctx.createRadialGradient(0, 0, 0, 0, 0, 260);
  g.addColorStop(0, 'rgba(255,210,170,0.95)');
  g.addColorStop(0.15, 'rgba(255,120,60,0.6)');
  g.addColorStop(1, 'rgba(255,60,30,0)');
  ctx.fillStyle = g;
  ctx.fillRect(-300, -300, 600, 600);
  ctx.restore();
}

/** `drawChart` in the space style: centered header, podium on the planet's horizon or a list of glass rows. */
function drawSpaceChart(ctx: Ctx2D, chart: Chart, o: ImageOptions, draw: boolean): number {
  const W = IMAGE_WIDTH;
  const P = 60;
  const inner = W - 2 * P;
  const text = (s: string, x: number, y: number, f: string, color: string, align: CanvasTextAlign = 'left', spacing = 0, glow?: [string, number]) => {
    if (!draw) return;
    ctx.save();
    ctx.font = f;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.letterSpacing = `${spacing}px`;
    if (glow) {
      ctx.shadowColor = glow[0];
      ctx.shadowBlur = glow[1];
    }
    // letter spacing also follows the last letter: centered and right aligned text moves back by it
    ctx.fillText(s, x + (align === 'center' ? spacing / 2 : align === 'right' ? spacing : 0), y);
    ctx.restore();
  };
  const measure = (s: string, f: string, spacing = 0) => {
    ctx.save();
    ctx.font = f;
    ctx.letterSpacing = `${spacing}px`;
    const w = ctx.measureText(s).width - (s ? spacing : 0);
    ctx.restore();
    return w;
  };
  const dash = (x: number, y: number, w: number, alpha = 1) => {
    if (!draw) return;
    ctx.save();
    ctx.shadowColor = S.red;
    ctx.shadowBlur = 8;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = S.red;
    ctx.fillRect(x, y, w, 2);
    ctx.restore();
  };
  const glass = (x: number, y: number, w: number, h: number, r: number, first: boolean) => {
    if (!draw) return;
    ctx.save();
    if (first) {
      ctx.shadowColor = 'rgba(255,50,20,0.55)';
      ctx.shadowBlur = 36;
    }
    ctx.fillStyle = S.glass;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = first ? 'rgba(255,70,35,0.85)' : S.line;
    ctx.lineWidth = first ? 1.5 : 1;
    ctx.beginPath();
    ctx.roundRect(x + 0.5, y + 0.5, w - 1, h - 1, r);
    ctx.stroke();
  };

  /* header: kicker between glowing dashes, big title, period */
  let y = P + 18;
  const kicker = o.t('imgKicker', { uni: uniName(chart.universe, o.t) }).toUpperCase();
  const kf = sFont(600, 17);
  ctx.font = kf;
  ctx.letterSpacing = '5px';
  const kickerText = ellipsize(ctx, kicker, inner - 170);
  ctx.letterSpacing = '0px';
  const kw = measure(kickerText, kf, 5);
  text(kickerText, W / 2, y, kf, S.label, 'center', 5);
  dash(W / 2 - kw / 2 - 74, y - 6, 52);
  dash(W / 2 + kw / 2 + 22, y - 6, 52);
  y += 76;
  const tf = sFont(800, 62);
  const kind = o.t('kind_' + chart.kind);
  const top = `Top ${chart.top}`;
  const kindW = measure(kind, tf);
  const titleX = W / 2 - (kindW + 22 + measure(top, tf)) / 2;
  text(kind, titleX, y, tf, S.text, 'left', 0, ['rgba(0,0,0,0.6)', 18]);
  text(top, titleX + kindW + 22, y, tf, S.red, 'left', 0, ['rgba(255,50,20,0.55)', 28]);
  y += 46;
  const sub = [o.t('period_' + chart.period), chart.draws ? o.t('withDraws') : '', chart.updatedAt ? o.t('asOf', { date: o.date(chart.updatedAt) }) : '']
    .filter(Boolean)
    .join('   ·   ')
    .toUpperCase();
  text(sub, W / 2, y, sFont(500, 16), S.muted, 'center', 3);
  y += 50;

  let horizon: number;
  if (!chart.entries.length) {
    text(o.t('empty'), W / 2, y + 40, sFont(500, 26), S.muted, 'center');
    horizon = y + 160;
  } else if (chart.top <= 3) horizon = podium(y);
  else horizon = list(y) + 70;

  /* the planet closes the image; the footer stands on its dark side */
  const height = horizon + (o.source === false ? 70 : 150);
  if (draw) planet(ctx, height, horizon);
  if (o.source !== false) {
    text(o.site, W / 2, horizon + 82, sFont(500, 17), S.muted, 'center', 3);
    text(o.t('imgSource').toUpperCase(), W / 2, horizon + 112, sFont(400, 13), S.faint, 'center', 3);
  }
  return height;

  function podium(start: number): number {
    const gap = 26;
    const colW = (inner - 2 * gap) / 3;
    const order = podiumOrder(chart.entries);
    const slots = order.length === 3 ? [0, 1, 2] : order.length === 2 ? [0, 1] : [1];
    const PED: Record<number, number> = { 1: 190, 2: 140, 3: 104 };
    const nf = sFont(600, 25);
    const lines = (list: string[]) => ((ctx.font = nf), (ctx.letterSpacing = '0px'), wrapNames(ctx, list, colW - 40, 3));
    const cards = order.map((e) => {
      const a = lines(e.attackers);
      const d = lines(e.defenders);
      // names, VS, names, units, label, date
      return { e, a, d, h: 30 + a.length * 33 + 34 + d.length * 33 + 30 + 46 + 26 + (e.time ? 30 : 0) + 22 };
    });
    const base = start + Math.max(...cards.map((c) => c.h + 22 + PED[c.e.rank]));
    // the horizon a little above the podium's base: the pedestals stand in the glow and end at the rim
    const horizon = base - 34;
    const ar = Math.atan2(-Math.sqrt(PLANET_R * PLANET_R - (W / 2) ** 2), W / 2);
    cards.forEach((c, i) => {
      const x = P + slots[i] * (colW + gap);
      const ped = PED[c.e.rank];
      const pedTop = base - ped;
      const cardTop = pedTop - 22 - c.h;
      const cx = x + colW / 2;
      const first = c.e.rank === 1;
      if (draw) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(W, 0);
        ctx.arc(W / 2, horizon + PLANET_R, PLANET_R, ar, -Math.PI - ar, true);
        ctx.closePath();
        ctx.clip();
        const g = ctx.createLinearGradient(0, pedTop, 0, base + 60);
        g.addColorStop(0, first ? '#2a0f0a' : '#1a0d0b');
        g.addColorStop(0.55, '#0c0a0c');
        g.addColorStop(1, '#3a120a');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.roundRect(x, pedTop, colW, ped + 80, [10, 10, 0, 0]);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,80,40,0.18)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.shadowColor = S.red;
        ctx.shadowBlur = first ? 26 : 14;
        ctx.fillStyle = first ? S.hot : 'rgba(255,70,35,0.75)';
        ctx.fillRect(x + 8, pedTop, colW - 16, first ? 3 : 2);
        ctx.restore();
      }
      glass(x, cardTop, colW, c.h, 16, first);
      text(String(c.e.rank), cx, pedTop + Math.min(ped - 16, first ? 128 : 100), sFont(700, first ? 112 : 88, CHAKRA),
        first ? S.text : c.e.rank === 2 ? '#b4b4bf' : '#86868f', 'center', 0, first ? ['rgba(255,60,25,0.9)', 34] : ['rgba(255,60,25,0.35)', 18]);
      let cy = cardTop + 30;
      for (const l of c.a) text(l, cx, (cy += 33) - 8, nf, sTone(sideTone(c.e.winner, 'attacker')), 'center');
      cy += 34;
      text('VS', cx, cy - 12, sFont(700, 14), S.red, 'center', 4);
      dash(cx - 52, cy - 18, 26, 0.7);
      dash(cx + 26, cy - 18, 26, 0.7);
      for (const l of c.d) text(l, cx, (cy += 33) - 8, nf, sTone(sideTone(c.e.winner, 'defender')), 'center');
      cy += 30;
      const units = o.num(c.e.units);
      const uf = measure(units, sFont(700, 42, CHAKRA)) > colW - 30 ? sFont(700, 34, CHAKRA) : sFont(700, 42, CHAKRA);
      text(units, cx, (cy += 46) - 6, uf, first ? S.hot : S.text, 'center', 0, first ? ['rgba(255,60,25,0.6)', 22] : undefined);
      text(o.t('units').toUpperCase(), cx, (cy += 26) - 4, sFont(500, 13), S.muted, 'center', 4);
      if (c.e.time) text(o.date(c.e.time), cx, (cy += 30) - 2, sFont(500, 16, CHAKRA), S.faint, 'center', 1);
    });
    return horizon;
  }

  function list(start: number): number {
    const rowH = 92;
    const gap = 10;
    const unitsW = 250;
    chart.entries.forEach((e, i) => {
      const ry = start + i * (rowH + gap);
      const mid = ry + rowH / 2;
      const first = e.rank === 1;
      const medal = e.rank <= 3;
      glass(P, ry, inner, rowH, 14, first);
      if (draw && medal) {
        // a glowing bar on the left for the top 3
        ctx.save();
        ctx.shadowColor = S.red;
        ctx.shadowBlur = 12;
        ctx.fillStyle = first ? S.hot : `rgba(255,70,35,${e.rank === 2 ? 0.75 : 0.5})`;
        ctx.fillRect(P, ry + 18, 3, rowH - 36);
        ctx.restore();
      }
      text(String(e.rank).padStart(2, '0'), P + 50, mid + 13, sFont(700, 36, CHAKRA), medal ? (first ? S.text : '#c4c4cc') : S.faint, 'center', 0,
        medal ? [`rgba(255,60,25,${first ? 0.9 : 0.5})`, first ? 22 : 14] : undefined);
      // names: attackers VS defenders, both shortened to fit
      const x0 = P + 104;
      const room = inner - 104 - unitsW - 24;
      const nf = sFont(600, 25);
      const vf = sFont(700, 13);
      const vsW = measure('VS', vf, 4) + 32;
      let a = names(e.attackers);
      let d = names(e.defenders);
      const aW = measure(a, nf);
      const dW = measure(d, nf);
      if (aW + dW > room - vsW) {
        const half = (room - vsW) / 2;
        const aMax = aW < half ? aW : dW < half ? room - vsW - dW : half;
        ctx.font = nf;
        ctx.letterSpacing = '0px';
        a = ellipsize(ctx, a, aMax);
        d = ellipsize(ctx, d, room - vsW - measure(a, nf));
      }
      const ny = mid - 3;
      text(a, x0, ny, nf, sTone(sideTone(e.winner, 'attacker')));
      const ax = x0 + measure(a, nf);
      text('VS', ax + 16, ny - 3, vf, S.red, 'left', 4);
      text(d, ax + vsW, ny, nf, sTone(sideTone(e.winner, 'defender')));
      const meta = [e.time ? o.date(e.time) : '', e.report ? o.t('imgLosses', { a: o.num(e.report.lost.attacker), d: o.num(e.report.lost.defender) }) : '']
        .filter(Boolean)
        .join('   ·   ');
      ctx.font = sFont(400, 16);
      ctx.letterSpacing = '0px';
      text(ellipsize(ctx, meta, room), x0, mid + 26, sFont(400, 16), S.muted);
      const units = o.num(e.units);
      const uf = measure(units, sFont(700, 32, CHAKRA)) > unitsW ? sFont(700, 26, CHAKRA) : sFont(700, 32, CHAKRA);
      text(units, W - P - 28, mid + 4, uf, first ? S.hot : S.text, 'right', 0, first ? ['rgba(255,60,25,0.6)', 20] : undefined);
      text(o.t('units').toUpperCase(), W - P - 28, mid + 28, sFont(500, 12), S.faint, 'right', 4);
    });
    return start + chart.entries.length * (rowH + gap) - gap;
  }
}

/** Paints the background of the image (call before `drawChart`, with the same style). */
export function drawBackground(ctx: Ctx2D, height: number, style: ImageStyle = 'classic') {
  if (style === 'space') return spaceBackground(ctx, height);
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
