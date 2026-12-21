<script setup lang="ts">
import { nowSec } from '../clock';
import Section from './Section.vue';
import Hint from './Hint.vue';
import Icon from './Icon.vue';
import DateTimeInput from './DateTimeInput.vue';
import { Chart, chartColors, type ChartDataset } from '../chart';
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { readError, uniApi } from '../api';
import type { ApiResponse } from '../apiTypes';
import { activityCurve, minuteOfDay, pointsRate, tickEvents, type ActivityEvent, type ActivitySource } from '../activity';
import { useLoader, useStored, useUni } from '../composables';
import { tables, useLiveReload } from '../live';
import { coords, dateTime } from '../format';
import { fromLocalInput, toLocalInput } from '../plans';
import { toast } from '../toast';


/** Activity pattern of a player over the day (player page), with the manual "online now" reports. */
const props = defineProps<{ player: number }>();
const { t, locale } = useI18n();
const { uni } = useUni();

const COLORS: Record<ActivitySource, string> = {
  spy: '#58a6ff', attack: '#f2683c', defense: '#d29922', message: '#a371f7',
  galaxy: '#3fb950', fleet: '#ff7b72', recall: '#db61a2', manual: '#e6edf3', offline: '#6e7681', hub: '#56d4dd',
  fleetSave: '#ffe14d',
};
const CURVE = '#7c6cf0';
const POINTS = '#8b98a9';

const days = useStored('player.activityDays', 7);
const { data, error, load } = useLoader(() => uniApi<ApiResponse<'/api/{uni}/players/{id}/activity'>>(uni.value, `/players/${props.player}/activity`));
const canvas = ref<HTMLCanvasElement | null>(null);
let chart: Chart | null = null;

const shown = computed(() => {
  const from = nowSec() - days.value * 86400;
  return (data.value?.events ?? []).filter((e) => e.time >= from);
});
const memberReports = computed(() => shown.value.filter((e) => e.source === 'manual' || e.source === 'offline').reverse());
const REPORTS_SHOWN = 3;
const allReports = ref(false);
const visibleReports = computed(() => (allReports.value ? memberReports.value : memberReports.value.slice(0, REPORTS_SHOWN)));
/** point gain per stat window over the day (coarse: 6-hour blocks) */
const rate = computed(() => pointsRate(data.value?.scores ?? [], nowSec(), days.value));
const empty = computed(() => !shown.value.length && !rate.value.length);
const sourceLabel = (s: ActivitySource) => t(`player.activity.sources.${s}`);

function draw() {
  chart?.destroy();
  chart = null;
  if (!canvas.value || empty.value) return;
  const curve = activityCurve(shown.value, nowSec(), days.value);
  const step = 24 / 288;
  const present = [...new Set(shown.value.map((e) => e.source))];
  const ticks = tickEvents(shown.value);
  const datasets: ChartDataset<'scatter', { x: number; y: number | null; e?: ActivityEvent }[]>[] = [];
  if (rate.value.length) {
    datasets.push({
      showLine: true,
      label: t('player.activity.points'),
      // unknown hours (no stat window) stay a gap
      data: rate.value.map((y, i) => ({ x: (i + 0.5) * step, y })),
      stepped: 'middle',
      spanGaps: false,
      borderColor: POINTS,
      backgroundColor: `${POINTS}33`,
      fill: 'origin',
      pointRadius: 0,
      borderWidth: 1,
      borderDash: [4, 3],
    });
  }
  if (curve.length) {
    datasets.push({
      showLine: true,
      label: t('player.activity.title'),
      // closed over midnight: the value at 24:00 is the one at 00:00
      data: [...curve.map((y, i) => ({ x: (i + 0.5) * step, y })), { x: 24, y: curve[0] }, { x: 0, y: curve[0] }].sort((a, b) => a.x - b.x),
      borderColor: CURVE,
      backgroundColor: `${CURVE}55`,
      fill: 'origin',
      pointRadius: 0,
      tension: 0.3,
      borderWidth: 2,
    });
  }
  datasets.push(
    // one tick per event below the curve (syncs and hub presence thinned out); galaxy marks (also set by others' actions) paler and shorter
    ...present.map((source) => {
      const weak = source === 'galaxy';
      const color = weak ? `${COLORS[source]}88` : COLORS[source];
      return {
        label: sourceLabel(source),
        data: ticks.filter((e) => e.source === source).map((e) => ({ x: minuteOfDay(e.time) / 60, y: -0.06, e })),
        borderColor: color,
        backgroundColor: color,
        pointStyle: 'line' as const,
        rotation: 90,
        pointRadius: weak ? 4 : 7,
        pointHoverRadius: weak ? 7 : 9,
        borderWidth: weak ? 1.5 : 2,
      };
    }),
  );
  const c = chartColors();
  chart = new Chart(canvas.value, {
    type: 'scatter',
    data: { datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      interaction: { mode: 'nearest', intersect: true },
      scales: {
        x: {
          type: 'linear',
          min: 0,
          max: 24,
          ticks: { color: c.muted, stepSize: 3, callback: (v) => `${String(v).padStart(2, '0')}:00` },
          grid: { color: c.grid },
        },
        y: { min: -0.12, max: 1.05, display: false },
      },
      plugins: {
        // the curve needs no legend entry, the point layer and the sources do
        legend: { labels: { color: c.text, filter: (item) => item.text !== t('player.activity.title') } },
        tooltip: {
          filter: (item) => !!(item.raw as { e?: ActivityEvent }).e,
          callbacks: {
            title: (items) => {
              const e = (items[0]?.raw as { e?: ActivityEvent })?.e;
              return e ? dateTime(e.time) : '';
            },
            label: (item) => {
              const e = (item.raw as { e?: ActivityEvent }).e!;
              const parts = [sourceLabel(e.source)];
              if (e.spread >= 120) parts.push(t('player.activity.spread', { min: Math.round(e.spread / 60) }));
              if (e.source === 'fleetSave' && e.g != null) parts.push(coords(e.g, e.s!, e.p!));
              if (e.reporter) parts.push(e.reporter);
              return parts.join(' · ');
            },
          },
        },
      },
    },
  });
}

async function reload() {
  await load();
  await nextTick();
  draw();
}

// member report: online or offline, now or a time picked
const reporting = ref<'online' | 'offline' | false>(false);
const pick = ref('');
function openReport(kind: 'online' | 'offline') {
  pick.value = toLocalInput(nowSec()).slice(0, 16);
  reporting.value = reporting.value === kind ? false : kind;
}
async function report(time: number | null) {
  const kind = reporting.value;
  if (!kind) return;
  try {
    await uniApi(uni.value, `/players/${props.player}/activity`, { method: 'POST', body: time == null ? { kind } : { time, kind } });
    toast(kind === 'offline' ? t('player.activity.reportedOffline') : t('player.activity.reported'));
    reporting.value = false;
    await reload();
  } catch (e) {
    toast(readError(e), 'warn');
  }
}
async function remove(e: ActivityEvent) {
  try {
    await uniApi(uni.value, `/players/${props.player}/activity/${e.id}`, { method: 'DELETE' });
    await reload();
  } catch (err) {
    toast(readError(err), 'warn');
  }
}

onMounted(reload);
watch(() => props.player, reload);
// the canvas is only there while the section is open
watch([days, locale, canvas], () => nextTick(draw));
useLiveReload(reload, tables('player_activity', 'spy_reports', 'hostile_spying', 'battle_hall', 'combat_reports', 'player_messages', 'galaxy_systems', 'fleets', 'player_scores'));
onBeforeUnmount(() => chart?.destroy());
</script>

<template>
  <Section :title="t('player.activity.title')" store-key="player.activity">
    <template #hint><Hint>{{ t('player.activity.hint') }} {{ t('player.activity.hintPoints') }} {{ t('player.activity.hintGalaxy') }}</Hint></template>
    <template #actions>
      <select v-model.number="days" :aria-label="t('time.range')">
        <option :value="1">{{ t('time.h24') }}</option>
        <option :value="7">{{ t('time.days', { n: 7 }) }}</option>
      </select>
      <button type="button" :aria-expanded="reporting === 'online'" @click="openReport('online')"><Icon name="plus" :size="13" /> {{ t('player.activity.report') }}</button>
      <button type="button" :aria-expanded="reporting === 'offline'" @click="openReport('offline')"><Icon name="plus" :size="13" /> {{ t('player.activity.reportOffline') }}</button>
    </template>

    <div v-if="reporting" class="row report">
      <button type="button" class="primary" @click="report(null)">{{ reporting === 'offline' ? t('player.activity.nowOffline') : t('player.activity.now') }}</button>
      <span class="muted small">{{ t('player.activity.or') }}</span>
      <DateTimeInput v-model="pick" />
      <button type="button" :disabled="fromLocalInput(pick) == null" @click="report(fromLocalInput(pick))">{{ t('common.save') }}</button>
    </div>

    <div v-if="error" class="error">{{ error }}</div>
    <p v-else-if="data && empty" class="muted small m-0">{{ t('player.activity.empty') }}</p>
    <div v-show="!empty" class="chart"><canvas ref="canvas" /></div>

    <div v-if="memberReports.length" class="manual small" :class="{ scroll: allReports }">
      <span class="muted">{{ t('player.activity.manual') }}:</span>
      <span v-for="e in visibleReports" :key="e.id" class="chip">
        {{ sourceLabel(e.source) }} · {{ dateTime(e.time) }} <span class="faint">{{ e.reporter }}</span>
        <button v-if="e.mine" type="button" class="icon-btn small" :title="t('player.activity.withdraw')" @click="remove(e)">
          <Icon name="close" :size="11" :label="t('player.activity.withdraw')" />
        </button>
      </span>
      <button v-if="memberReports.length > REPORTS_SHOWN" type="button" class="small" @click="allReports = !allReports">
        {{ allReports ? t('player.activity.showLess') : t('player.activity.showAll', { n: memberReports.length }) }}
      </button>
    </div>
  </Section>
</template>

<style scoped>
.chart { height: 220px; }
.report { margin-bottom: 10px; }
.manual { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 8px; }
.manual.scroll { max-height: 140px; overflow-y: auto; }
.manual .chip { display: inline-flex; align-items: center; gap: 6px; }
</style>
