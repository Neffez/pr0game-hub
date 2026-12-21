// Types of the poster drawing (poster.js), for the tests.
export type PosterStyle = 'space' | 'classic';

export interface PosterPalette {
  font: string;
  num: string;
  title: string;
  text: string;
  muted: string;
  faint: string;
  good: string;
  bad: string;
  figure: string;
  planet: boolean;
  [key: string]: unknown;
}

export const STYLES: Record<PosterStyle, PosterPalette>;
export const POSTER_FONTS: Record<PosterStyle, string[]>;

export function drawPoster(
  canvas: { width: number; height: number; getContext(kind: '2d'): unknown },
  model: {
    titleLines: [string, string];
    overview: unknown;
    sections: string[];
    tables: unknown[];
    footer: { left: string[]; right: string[] };
    seed: number;
  },
  view: {
    columns: 1 | 2;
    scale?: number;
    style?: PosterStyle;
    t: (key: string, vars?: Record<string, string | number>) => string;
    fmt: Record<string, (...args: never[]) => string>;
    sectionTitle: (id: string) => string;
  },
): { width: number; height: number };
