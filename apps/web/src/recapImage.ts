import type { Recap } from './apiTypes';
import { BADGE_ICONS, badgeColor } from './achievements';
import { ICONS } from './components/Icon.vue';
import type { Theme } from './theme';

/**
 * The recap as an image to download or post (Discord, forum): an SVG card drawn from the recap's numbers in the hub's
 * colours, turned into a PNG by the browser. Texts come in finished (the caller translates them). It follows the
 * viewer's look: classic, or space with the tools' colours, glow, stars and fonts (embedded, see recapFonts).
 */

export interface RecapImageTexts {
  /** "Recap", the alliance, the period */
  label: string;
  title: string;
  alliance: string;
  kpis: { value: string; label: string; change: { text: string; up: boolean } | null }[];
  highlightsTitle: string;
  highlights: { icon: string; text: string; name: string }[];
  kindsTitle: string;
  kinds: { label: string; value: string; share: number }[];
  badgesTitle: string;
  badges: { key: Recap['badges'][number]['key']; level: number; name: string; badge: string }[];
  moreBadges: string | null;
  openTitle: string;
  galaxy: { text: string; share: number } | null;
  open: string[];
  footer: string;
}

const W = 1000;
const PAD = 40;
const SYSTEM = "'Segoe UI', system-ui, -apple-system, Roboto, sans-serif";
/** Colours and fonts per look: `display` for the title and label, `num` for the figures. */
const LOOKS = {
  classic: {
    bg: '#0d1117', surface: '#151b23', surface2: '#1c2430', border: '#283241', text: '#e6edf3', muted: '#8b98a9', faint: '#5d6a7b',
    accent: '#f2683c', pos: '#3fb950', neg: '#f85149', headFrom: '#2a1a14',
    font: `Inter, ${SYSTEM}`, display: '', num: '', titleSize: 32,
  },
  space: {
    bg: '#06060a', surface: '#0d0d14', surface2: '#14141d', border: '#22222d', text: '#f4f4f6', muted: '#9a9aa8', faint: '#63636f',
    accent: '#ff3b1f', pos: '#7ce3a6', neg: '#ff6a55', headFrom: '#2a0d08',
    font: `'Exo 2', ${SYSTEM}`, display: `Orbitron, 'Exo 2', ${SYSTEM}`, num: `'Chakra Petch', 'Exo 2', ${SYSTEM}`, titleSize: 28,
  },
};
/** Where a star stays clear of text: the side margins, above the label and the gap between header and figures. */
const starFree = (x: number, y: number) => x < PAD - 8 || x > W - PAD + 8 || y < 26 || (y > 100 && y < 136);
/** Stars of the space look: fixed spots (x, y in a 1000 × 400 tile, radius, opacity), repeated down the card. */
const STARS = [
  [23, 41, 1, 0.7], [157, 93, 1, 0.45], [610, 12, 1, 0.6], [270, 118, 1, 0.5], [845, 109, 1.5, 0.55], [12, 180, 1, 0.5], [985, 230, 1, 0.45], [271, 211, 1.5, 0.8], [88, 260, 1, 0.35], [333, 31, 1, 0.5], [201, 330, 1, 0.4], [377, 377, 1.5, 0.6],
  [512, 68, 1, 0.5], [640, 190, 1.5, 0.7], [733, 34, 1, 0.4], [810, 280, 1, 0.55], [905, 120, 1.5, 0.65], [968, 350, 1, 0.4], [455, 300, 1, 0.45],
];

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** Cuts a text to about `max` characters (the card has no text measuring). */
const cut = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 1)}…` : s);

function icon(name: string, x: number, y: number, size: number, color: string): string {
  const paths = ICONS[name] ?? [];
  const k = size / 24;
  return `<g transform="translate(${x} ${y}) scale(${k})" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${paths
    .map((d) => (d.startsWith('F:') ? `<path d="${d.slice(2)}" fill="${color}" stroke="none"/>` : `<path d="${d}"/>`))
    .join('')}</g>`;
}

const text = (x: number, y: number, s: string, size: number, color: string, extra = '') =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" ${extra}>${esc(s)}</text>`;

/** The card as SVG markup; its height grows with the content. */
export function recapSvg(x: RecapImageTexts, look: Theme = 'classic', fonts = ''): { svg: string; width: number; height: number } {
  const C = LOOKS[look];
  const space = look === 'space';
  /** attributes of figures and headings in the space look (own font, glow on the accent) */
  const num = space ? `font-family="${esc(C.num)}"` : '';
  const display = space ? `font-family="${esc(C.display)}"` : '';
  const glow = space ? 'filter="url(#glow)"' : '';
  const out: string[] = [];
  let y = 0;

  // header
  out.push(`<rect x="0" y="0" width="${W}" height="120" fill="url(#head)"/>`);
  out.push(text(PAD, 46, x.label.toUpperCase(), 15, C.accent, `font-weight="700" letter-spacing="3" ${display} ${glow}`));
  out.push(text(PAD, 86, cut(x.title, 44), C.titleSize, C.text, `font-weight="700" ${display}`));
  if (x.alliance) out.push(text(W - PAD, 86, cut(x.alliance, 30), 20, C.muted, 'text-anchor="end"'));
  y = 144;

  // key figures
  const gap = 16;
  const tw = (W - 2 * PAD - 3 * gap) / 4;
  x.kpis.slice(0, 4).forEach((k, i) => {
    const tx = PAD + i * (tw + gap);
    out.push(`<rect x="${tx}" y="${y}" width="${tw}" height="112" rx="12" fill="${C.surface}" stroke="${C.border}"/>`);
    out.push(text(tx + 20, y + 52, k.value, 34, C.text, `font-weight="${space ? 600 : 700}" ${num}`));
    out.push(text(tx + 20, y + 80, cut(k.label, 22), 15, C.muted));
    if (k.change) out.push(text(tx + 20, y + 100, k.change.text, 14, k.change.up ? C.pos : C.neg, `font-weight="600" ${num}`));
  });
  y += 112 + 28;

  // highlights | synced the most
  const colW = (W - 2 * PAD - 24) / 2;
  const rowsH = Math.max(x.highlights.length, x.kinds.length, 1) * 44 + 56;
  if (x.highlights.length || x.kinds.length) {
    out.push(`<rect x="${PAD}" y="${y}" width="${colW}" height="${rowsH}" rx="12" fill="${C.surface}" stroke="${C.border}"/>`);
    out.push(text(PAD + 20, y + 34, x.highlightsTitle, 17, C.text, 'font-weight="700"'));
    x.highlights.forEach((h, i) => {
      const ry = y + 56 + i * 44;
      out.push(`<circle cx="${PAD + 34}" cy="${ry + 14}" r="16" fill="${C.surface2}"/>`);
      out.push(icon(h.icon, PAD + 24, ry + 4, 20, C.accent));
      out.push(text(PAD + 62, ry + 10, cut(h.text, 40), 13, C.muted));
      out.push(text(PAD + 62, ry + 29, cut(h.name, 34), 16, C.text, 'font-weight="600"'));
    });
    const kx = PAD + colW + 24;
    out.push(`<rect x="${kx}" y="${y}" width="${colW}" height="${rowsH}" rx="12" fill="${C.surface}" stroke="${C.border}"/>`);
    out.push(text(kx + 20, y + 34, x.kindsTitle, 17, C.text, 'font-weight="700"'));
    const barW = colW - 40;
    x.kinds.forEach((k, i) => {
      const ry = y + 56 + i * 44;
      out.push(text(kx + 20, ry + 12, cut(k.label, 30), 14, C.text));
      out.push(text(kx + colW - 20, ry + 12, k.value, 14, C.muted, `text-anchor="end" ${num}`));
      out.push(`<rect x="${kx + 20}" y="${ry + 20}" width="${barW}" height="8" rx="4" fill="${C.border}"/>`);
      out.push(`<rect x="${kx + 20}" y="${ry + 20}" width="${Math.max(4, barW * Math.min(1, k.share))}" height="8" rx="4" fill="${C.accent}" ${glow}/>`);
    });
    y += rowsH + 24;
  }

  // new badges: chips, three per row
  if (x.badges.length) {
    const perRow = 3;
    const chipW = (W - 2 * PAD - 40 - (perRow - 1) * 12) / perRow;
    const lines = Math.ceil(x.badges.length / perRow);
    const h = 56 + lines * 52 + (x.moreBadges ? 28 : 0);
    out.push(`<rect x="${PAD}" y="${y}" width="${W - 2 * PAD}" height="${h}" rx="12" fill="${C.surface}" stroke="${C.border}"/>`);
    out.push(text(PAD + 20, y + 34, x.badgesTitle, 17, C.text, 'font-weight="700"'));
    x.badges.forEach((b, i) => {
      const cx = PAD + 20 + (i % perRow) * (chipW + 12);
      const cy = y + 52 + Math.floor(i / perRow) * 52;
      const color = badgeColor(b) ?? C.faint;
      out.push(`<rect x="${cx}" y="${cy}" width="${chipW}" height="42" rx="21" fill="${C.surface2}" stroke="${color}" stroke-opacity="0.5"/>`);
      out.push(icon(BADGE_ICONS[b.key], cx + 12, cy + 10, 22, color));
      out.push(text(cx + 44, cy + 18, cut(b.name, 24), 14, C.text, 'font-weight="600"'));
      out.push(text(cx + 44, cy + 34, cut(b.badge, 28), 12, color));
    });
    if (x.moreBadges) out.push(text(PAD + 20, y + h - 18, x.moreBadges, 13, C.muted));
    y += h + 24;
  }

  // room to grow
  if (x.galaxy || x.open.length) {
    const h = 56 + (x.galaxy ? 44 : 0) + x.open.length * 26 + 8;
    out.push(`<rect x="${PAD}" y="${y}" width="${W - 2 * PAD}" height="${h}" rx="12" fill="${C.surface}" stroke="${C.border}"/>`);
    out.push(text(PAD + 20, y + 34, x.openTitle, 17, C.text, 'font-weight="700"'));
    let oy = y + 58;
    if (x.galaxy) {
      const barW = W - 2 * PAD - 40;
      out.push(text(PAD + 20, oy + 4, cut(x.galaxy.text, 100), 14, C.text));
      out.push(`<rect x="${PAD + 20}" y="${oy + 14}" width="${barW}" height="10" rx="5" fill="${C.border}"/>`);
      out.push(`<rect x="${PAD + 20}" y="${oy + 14}" width="${Math.max(5, barW * Math.min(1, x.galaxy.share))}" height="10" rx="5" fill="${C.accent}" ${glow}/>`);
      oy += 44;
    }
    for (const line of x.open) {
      out.push(`<circle cx="${PAD + 25}" cy="${oy}" r="3" fill="${C.accent}"/>`);
      out.push(text(PAD + 38, oy + 5, cut(line, 100), 14, C.text));
      oy += 26;
    }
    y += h + 24;
  }

  // footer
  out.push(text(PAD, y + 8, x.footer, 13, C.faint));
  out.push(text(W - PAD, y + 8, 'pr0game-hub', 13, C.faint, 'text-anchor="end" font-weight="600"'));
  const height = y + 32;

  // space: a red dawn at the top and stars behind everything, a glow filter for the accents
  const backdrop = space
    ? [
        `<rect width="${W}" height="${height}" fill="url(#dawn)"/>`,
        ...Array.from({ length: Math.ceil(height / 400) }, (_, tile) =>
          STARS.map(([sx, sy, r, o]) => [sx, sy + tile * 400, r, o])
            .filter(([sx, sy]) => starFree(sx, sy))
            .map(([sx, sy, r, o]) => `<circle cx="${sx}" cy="${sy}" r="${r}" fill="#fff" fill-opacity="${o}"/>`)
            .join(''),
        ),
      ].join('\n')
    : '';
  const defs = space
    ? `<radialGradient id="dawn" gradientUnits="userSpaceOnUse" cx="500" cy="-80" r="560" gradientTransform="translate(500 -80) scale(1 .55) translate(-500 80)"><stop offset="0" stop-color="#ff461e" stop-opacity="0.22"/><stop offset="1" stop-color="#ff461e" stop-opacity="0"/></radialGradient>
<filter id="glow" x="-20%" y="-200%" width="140%" height="500%"><feGaussianBlur stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`
    : '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${height}" viewBox="0 0 ${W} ${height}" font-family="${esc(C.font)}">
<defs>${fonts ? `<style>${fonts}</style>` : ''}<linearGradient id="head" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${C.headFrom}" stop-opacity="${space ? 0.8 : 1}"/><stop offset="0.6" stop-color="${C.surface}" stop-opacity="${space ? 0 : 1}"/></linearGradient>${defs}</defs>
<rect width="${W}" height="${height}" fill="${C.bg}"/>
${backdrop}
${out.join('\n')}
</svg>`;
  return { svg, width: W, height };
}

/**
 * The fonts of the space look as @font-face rules with the files inlined: an SVG drawn as an image may not load
 * anything, so the fonts travel inside it. Fetched from the app's own assets the first time a space card is made.
 */
let fontCss: Promise<string> | null = null;
export function recapFonts(): Promise<string> {
  fontCss ??= (async () => {
    const files = await Promise.all([
      import('@fontsource/exo-2/files/exo-2-latin-400-normal.woff2?url').then((m) => ['Exo 2', 400, m.default] as const),
      import('@fontsource/exo-2/files/exo-2-latin-600-normal.woff2?url').then((m) => ['Exo 2', 600, m.default] as const),
      import('@fontsource/exo-2/files/exo-2-latin-700-normal.woff2?url').then((m) => ['Exo 2', 700, m.default] as const),
      import('@fontsource/chakra-petch/files/chakra-petch-latin-600-normal.woff2?url').then((m) => ['Chakra Petch', 600, m.default] as const),
      import('@fontsource/orbitron/files/orbitron-latin-700-normal.woff2?url').then((m) => ['Orbitron', 700, m.default] as const),
    ]);
    const rules = await Promise.all(
      files.map(async ([family, weight, url]) => {
        const data = await blobBase64(await (await fetch(url)).blob());
        return `@font-face{font-family:'${family}';font-weight:${weight};src:url(data:font/woff2;base64,${data}) format('woff2')}`;
      }),
    );
    return rules.join('');
  })().catch((e) => {
    fontCss = null;
    throw e;
  });
  return fontCss;
}

/** The card in a look, with the fonts it needs; without them (offline) the space card falls back to system fonts. */
export async function recapCard(x: RecapImageTexts, look: Theme) {
  const fonts = look === 'space' ? await recapFonts().catch(() => '') : '';
  return recapSvg(x, look, fonts);
}

/** Draws the SVG card into a PNG (twice the size for sharp text). */
export async function recapPng(card: { svg: string; width: number; height: number }, scale = 2): Promise<Blob> {
  const img = new Image();
  img.decoding = 'async';
  const loaded = new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('recap image'));
  });
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(card.svg)}`;
  await loaded;
  const canvas = document.createElement('canvas');
  canvas.width = card.width * scale;
  canvas.height = card.height * scale;
  const g = canvas.getContext('2d');
  if (!g) throw new Error('recap image');
  g.scale(scale, scale);
  g.drawImage(img, 0, 0, card.width, card.height);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('recap image'))), 'image/png'));
}

/** A blob as base64 (without the data URL prefix). */
export function blobBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).replace(/^data:[^,]*,/, ''));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}
