<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { Plugin } from 'chart.js';
import { Chart, chartColors } from '../chart';
import type { ApiResponse } from '../apiTypes';
import { nowSec } from '../clock';
import { useStored } from '../composables';
import { dateTime, fmt, name, numDate } from '../format';
import { theme } from '../theme';

/**
 * Price chart of the market rate in the style of a stock chart: metal and crystal per deuterium as steps over time
 * (a rate holds until the next one), a ticker with the change over the chosen range and a crosshair.
 */
type Point = ApiResponse<'/api/{uni}/market'>['history'][number];

const props = defineProps<{ history: Point[] }>();
const { t, locale } = useI18n();

const RANGES = [
  { key: '7d', days: 7 },
  { key: '30d', days: 30 },
  { key: '90d', days: 90 },
  { key: '1y', days: 365 },
  { key: 'all', days: 0 },
] as const;
type RangeKey = (typeof RANGES)[number]['key'];
const range = useStored<RangeKey>('market.chartRange', '30d');

const COLORS = { m: '#c3ccd8', k: '#4cc3ff' } as const;

/**
 * Steps of one range: a rate's time is the last sync that still saw it, so it holds from just after the point before;
 * the line starts with the rate that held at the range's start and runs on to now.
 */
const steps = computed(() => {
  const all = props.history;
  if (!all.length) return [];
  const end = Math.max(nowSec(), all[all.length - 1].time);
  const days = RANGES.find((r) => r.key === range.value)?.days ?? 0;
  const from = days ? end - days * 86400 : all[0].time;
  const inside = all.filter((p) => p.time > from);
  const holding = all.find((p) => p.time >= from) ?? all[all.length - 1];
  const start = all[0].time >= from ? [] : [{ time: from, m: holding.m, k: holding.k }];
  const last = all[all.length - 1];
  return [...start, ...inside, { time: end, m: last.m, k: last.k }];
});

/** Ticker per resource: current rate, change against the range's start, low and high in the range. */
const ticker = computed(() =>
  (['m', 'k'] as const).map((res) => {
    const values = steps.value.map((p) => p[res]);
    const first = values[0] ?? 0;
    const current = values[values.length - 1] ?? 0;
    const change = current - first;
    return {
      res,
      id: res === 'm' ? 901 : 902,
      current,
      change,
      percent: first ? (change / first) * 100 : 0,
      low: values.length ? Math.min(...values) : 0,
      high: values.length ? Math.max(...values) : 0,
    };
  }),
);
const tone = (n: number) => (Math.round(n * 100) > 0 ? 'pos' : Math.round(n * 100) < 0 ? 'neg' : '');
const signed = (n: number, digits = 2) => (Math.round(n * 10 ** digits) > 0 ? '+' : '') + fmt(n, digits);

/** Vertical line at the hovered time, like the crosshair of a trading chart. */
const crosshair: Plugin<'line'> = {
  id: 'crosshair',
  afterDatasetsDraw(c) {
    const active = c.tooltip?.getActiveElements();
    if (!active?.length) return;
    const x = active[0].element.x;
    const { top, bottom } = c.chartArea;
    const ctx = c.ctx;
    ctx.save();
    ctx.beginPath();
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1;
    ctx.strokeStyle = chartColors().muted;
    ctx.moveTo(x, top);
    ctx.lineTo(x, bottom);
    ctx.stroke();
    ctx.restore();
  },
};

const canvas = ref<HTMLCanvasElement | null>(null);
let chart: Chart<'line'> | null = null;

/** Area under a line fading from the line's colour to nothing, like the fill of a price chart. */
function fade(color: string) {
  return (context: { chart: Chart }) => {
    const area = context.chart.chartArea;
    if (!area) return color + '00';
    const g = context.chart.ctx.createLinearGradient(0, area.top, 0, area.bottom);
    g.addColorStop(0, color + '40');
    g.addColorStop(1, color + '00');
    return g;
  };
}

function draw() {
  if (!canvas.value) return;
  chart?.destroy();
  const c = chartColors();
  const datasets = ticker.value.map((x) => ({
    label: name(x.id),
    data: steps.value.map((p) => ({ x: p.time * 1000, y: p[x.res] })),
    borderColor: COLORS[x.res],
    backgroundColor: fade(COLORS[x.res]),
    borderWidth: 2,
    fill: 'start' as const,
    stepped: 'before' as const,
    pointRadius: 0,
    pointHoverRadius: 4,
    pointHoverBackgroundColor: COLORS[x.res],
  }));
  chart = new Chart(canvas.value, {
    type: 'line',
    data: { datasets },
    plugins: [crosshair],
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      interaction: { mode: 'index', intersect: false },
      scales: {
        x: {
          type: 'linear',
          // exactly the range, not rounded out to whole ticks
          min: (steps.value[0]?.time ?? 0) * 1000,
          max: (steps.value[steps.value.length - 1]?.time ?? 0) * 1000,
          ticks: { color: c.muted, maxTicksLimit: 8, callback: (v) => numDate(new Date(Number(v)), 'none') },
          grid: { color: c.grid },
        },
        y: {
          position: 'right',
          grace: '10%',
          ticks: { color: c.muted, callback: (v) => fmt(Number(v), 2) },
          grid: { color: c.grid },
        },
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            title: (items) => dateTime(Math.round((items[0].parsed.x ?? 0) / 1000)),
            label: (i) => `${i.dataset.label}: ${fmt(i.parsed.y ?? 0, 2)}`,
          },
        },
      },
    },
  });
}

onMounted(draw);
// axis dates and colours are drawn into the canvas
watch([steps, locale, theme], () => nextTick(draw));
onBeforeUnmount(() => chart?.destroy());
</script>

<template>
  <div class="market-chart">
    <div class="head">
      <div v-for="x in ticker" :key="x.res" class="tick">
        <span class="label"><i class="dot" :style="{ background: COLORS[x.res] }" />{{ name(x.id) }}</span>
        <span class="mono value">{{ fmt(x.current, 2) }}</span>
        <span class="mono small" :class="tone(x.change)">
          {{ x.change > 0.005 ? '▲' : x.change < -0.005 ? '▼' : '■' }} {{ signed(x.change) }} ({{ signed(x.percent, 1) }} %)
        </span>
        <span class="mono small muted">{{ t('market.chart.low') }} {{ fmt(x.low, 2) }} · {{ t('market.chart.high') }} {{ fmt(x.high, 2) }}</span>
      </div>
      <div class="seg ranges" role="group" :aria-label="t('market.chart.range')">
        <button v-for="r in RANGES" :key="r.key" type="button" :class="{ active: range === r.key }" @click="range = r.key">
          {{ t(`market.chart.ranges.${r.key}`) }}
        </button>
      </div>
    </div>
    <div class="canvas"><canvas ref="canvas" /></div>
    <p class="muted small note">{{ t('market.chart.hint') }}</p>
  </div>
</template>

<style scoped>
.head { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 12px 28px; margin-bottom: 8px; }
.tick { display: flex; flex-direction: column; gap: 2px; }
.label { font-size: 12px; color: var(--muted); display: inline-flex; align-items: center; gap: 6px; }
.dot { display: inline-block; width: 8px; height: 8px; border-radius: 50%; }
.value { font-size: 22px; line-height: 1.1; }
.ranges { margin-left: auto; }
.canvas { position: relative; height: 280px; }
.note { margin: 8px 0 0; }
@media (max-width: 800px) {
  .head { gap: 10px 16px; }
  .ranges { margin-left: 0; }
  .canvas { height: 220px; }
}
</style>
