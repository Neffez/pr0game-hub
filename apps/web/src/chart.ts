import { Chart, Filler, Legend, LinearScale, LineController, LineElement, PointElement, ScatterController, Tooltip } from 'chart.js';
import { cssVar, theme } from './theme';

// Only what the hub's charts use (line and scatter charts on linear axes, legend, tooltips, filled areas): the whole
// `registerables` set would ship every chart type and scale.
Chart.register(LineController, ScatterController, LineElement, PointElement, LinearScale, Legend, Tooltip, Filler);

const DEFAULT_FONT = Chart.defaults.font.family;

/**
 * Colours of axes, grid and legend in the current look (from the CSS variables; the classic values as fallback), read
 * when a chart is built. In the space look the chart text uses the look's number font as well.
 */
export function chartColors() {
  Chart.defaults.font.family = theme.value === 'space' ? cssVar('--mono', DEFAULT_FONT ?? '') : DEFAULT_FONT;
  return { text: cssVar('--text', '#e6edf3'), muted: cssVar('--muted', '#8b98a9'), grid: cssVar('--border', '#283241') };
}

export { Chart };
export type { ChartDataset } from 'chart.js';
