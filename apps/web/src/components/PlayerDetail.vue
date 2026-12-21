<script setup lang="ts">
import RankInsignia from './RankInsignia.vue';
import type { PlayerDetails, PlayerScore } from '../apiTypes';
import { nowSec } from '../clock';
import Section from './Section.vue';
import Icon from './Icon.vue';
import ActivityPattern from './ActivityPattern.vue';
import PlayerFleet from './PlayerFleet.vue';
import CommentThread from './CommentThread.vue';
import PresenceBadge from './PresenceBadge.vue';
import BadgeIcon from './BadgeIcon.vue';
import { achievements, loadAchievements, topBadges } from '../achievements';
import { Chart, chartColors } from '../chart';
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { readError, uniApi } from '../api';
import { toast } from '../toast';
import PlanetActions from '../components/PlanetActions.vue';
import StatusBadges from '../components/StatusBadges.vue';
import { useLoader, useMobile, useUni, vStack } from '../composables';
import { tables, useLiveReload } from '../live';
import { ago, coords, dateTime, fmt, freshnessColor, name, numDate, phalanxRange, STATS_TYPES } from '../format';
import PointsStall from './PointsStall.vue';
import InactivityBadge from './InactivityBadge.vue';
import BashBadge from './BashBadge.vue';


const { t, locale } = useI18n();
const { uni, ctx } = useUni();
const mobile = useMobile();

/** A member's badges next to the name: reached ones by level, at most a few on a phone (the rest as "+n"). */
onMounted(() => loadAchievements(uni.value));
const badges = computed(() => {
  const id = data.value?.player.id;
  const member = id != null ? achievements.value?.find((m) => m.playerId === id) : undefined;
  return member ? topBadges(member.badges, 14) : [];
});
const badgeLimit = computed(() => (mobile.value ? 3 : 8));
const moreBadges = computed(() => badges.value.slice(badgeLimit.value));
/** Player details (chart, note, planets, status history): page and dialog. */
/** `titleId`: id of the heading (a dialog's `aria-labelledby`) */
const props = defineProps<{ id: number; titleId?: string }>();
const note = ref('');
/** note as stored: a field still showing it takes over changes of other members */
const savedNote = ref('');
const noteError = ref('');
const savingNote = ref(false);
const canvas = ref<HTMLCanvasElement | null>(null);
let chart: Chart | null = null;

/** Planets with their moons as separate rows (each has its own actions). */
const planetRows = computed(() =>
  (data.value?.planets ?? []).flatMap((p) => [
    { ...p, type: 'planet' as const, spy: p.last_spy },
    ...(p.has_moon ? [{ ...p, type: 'moon' as const, name: p.moon_name, spy: p.last_spy_moon }] : []),
  ]),
);

/** Own attacks on the player and on one of their planets or moons that count for the bash limit. */
const bashPlayer = computed(() => data.value?.bash?.players[0]?.resets ?? []);
const bashTarget = (p: { g: number; s: number; p: number; type: string }) =>
  data.value?.bash?.targets.find((x) => x.g === p.g && x.s === p.s && x.p === p.p && x.planet_type === p.type)?.resets ?? [];

const COLORS: Record<number, string> = { 1: '#f2683c', 2: '#58a6ff', 3: '#a371f7', 4: '#3fb950', 5: '#d29922' };

const { data, error, load: fetchPlayer } = useLoader<PlayerDetails>(() => uniApi<PlayerDetails>(uni.value, `/players/${props.id}`));
async function load() {
  const d = await fetchPlayer();
  if (!d) return;
  note.value = savedNote.value = d.player.note ?? '';
  await nextTick();
  draw();
}

function draw() {
  const d = data.value;
  if (!canvas.value || !d) return;
  chart?.destroy();
  const datasets = [1, 2, 3, 4, 5].map((type) => ({
    label: STATS_TYPES[type],
    data: d.history.filter((h) => h.type === type).map((h) => ({ x: h.time * 1000, y: h.points })),
    borderColor: COLORS[type],
    backgroundColor: COLORS[type],
    pointRadius: 2,
    tension: 0.2,
    yAxisID: type === 1 ? 'y' : 'y2',
  }));
  // own total and fleet points as dashed lines for comparison (toggle via the legend like the others)
  for (const type of [1, 2]) {
    const points = (d.ownHistory ?? []).filter((h) => h.type === type);
    if (!points.length) continue;
    datasets.push({
      label: t('player.own', { type: STATS_TYPES[type] }),
      data: points.map((h) => ({ x: h.time * 1000, y: h.points })),
      borderColor: COLORS[type],
      backgroundColor: COLORS[type],
      borderDash: [6, 4],
      borderWidth: 1.5,
      // a single snapshot is only visible as a point
      pointRadius: points.length > 1 ? 0 : 3,
      tension: 0.2,
      yAxisID: type === 1 ? 'y' : 'y2',
    } as (typeof datasets)[number]);
  }
  const c = chartColors();
  chart = new Chart(canvas.value, {
    type: 'line',
    data: { datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      // no start animation: in the dialog the first frames can freeze mid-animation
      animation: false,
      interaction: { mode: 'nearest', intersect: false },
      scales: {
        x: {
          type: 'linear',
          ticks: { color: c.muted, callback: (v) => numDate(new Date(Number(v)), 'none') },
          grid: { color: c.grid },
        },
        y: { position: 'left', ticks: { color: c.muted }, grid: { color: c.grid }, title: { display: true, text: STATS_TYPES[1], color: c.muted } },
        y2: { position: 'right', ticks: { color: c.muted }, grid: { display: false }, title: { display: true, text: t('player.categories'), color: c.muted } },
      },
      plugins: {
        legend: { labels: { color: c.text } },
        tooltip: { callbacks: { title: (items) => dateTime((items[0].parsed.x ?? 0) / 1000), label: (i) => `${i.dataset.label}: ${fmt(i.parsed.y ?? 0)}` } },
      },
    },
  });
}

async function saveNote() {
  if (savingNote.value || note.value === savedNote.value) return;
  noteError.value = '';
  savingNote.value = true;
  const text = note.value;
  try {
    await uniApi(uni.value, `/players/${props.id}/note`, { method: 'PUT', body: { note: text } });
    savedNote.value = text;
    toast(t('player.noteSaved'));
  } catch (e) {
    noteError.value = readError(e);
  } finally {
    savingNote.value = false;
  }
}

/** Research groups shown on the player page (combat, drives, others). */
const RESEARCH_GROUPS: { label: string; ids: number[] }[] = [
  { label: 'combat', ids: [109, 110, 111] },
  { label: 'drives', ids: [115, 117, 118] },
  { label: 'other', ids: [124, 199] },
];
const sourceName = (source: string) => (source === 'spy' ? t('player.sourceSpy') : t('player.sourceEmpire'));
const sourceText = (k: { time: number; source: string }) => t('player.sourceText', { source: sourceName(k.source), time: dateTime(k.time), ago: ago(k.time) });

const latest = computed(() => {
  const out: Record<number, PlayerScore> = {};
  for (const h of data.value?.history ?? []) out[h.type] = h;
  return out;
});

onMounted(load);
watch(() => props.id, load);
// live data: chart and lists again, the note too unless it is being typed
useLiveReload(async () => {
  const d = await fetchPlayer();
  if (!d) return;
  if (note.value === savedNote.value) note.value = savedNote.value = d.player.note ?? '';
  await nextTick();
  draw();
}, tables('player_scores', 'spy_reports', 'galaxy_systems', 'battle_reports', 'players'));
// legend, axis titles and dates are drawn into the canvas
watch(locale, draw);
onBeforeUnmount(() => chart?.destroy());
</script>

<template>
  <div v-if="error" class="error">{{ error }}</div>
  <template v-if="data">
    <h1 :id="titleId">
      <RankInsignia :player-id="data.player.id" :size="22" />{{ data.player.name }}
      <StatusBadges :status="data.player.status" :points="latest[1]?.points ?? null" />
      <span v-if="data.player.ally_name" class="muted"> [{{ data.player.ally_tag ?? data.player.ally_name }}]</span>
      <PresenceBadge :player="data.player.id" />
      <RouterLink v-if="badges.length" class="pd-badges" :to="{ path: `/${uni}/health`, query: { tab: 'badges' } }">
        <BadgeIcon v-for="b in badges.slice(0, badgeLimit)" :key="b.key" :badge="b" :size="16" />
        <span v-if="moreBadges.length" class="muted small" :title="moreBadges.map((b) => t(`badges.${b.key}.name`)).join(', ')">+{{ moreBadges.length }}</span>
      </RouterLink>
    </h1>
    <p class="muted small">
      <template v-if="data.player.ingame_id">ID {{ data.player.ingame_id }} · </template>
      {{ t('player.lastSeen', { time: dateTime(data.player.last_seen) }) }}
      <template v-if="data.aliases.length"> · {{ t('player.aliases', { names: data.aliases.map((a) => a.name).join(', ') }) }}</template>
      ·
      <RouterLink :to="{ path: `/${uni}/messages`, query: { partner: String(data.player.id), with: [data.player.name, ...data.aliases.map((a) => a.name)] } }">
        {{ t('player.messages') }}
      </RouterLink>
    </p>
    <PointsStall :stall="data.pointsStall" />
    <InactivityBadge :value="data.inactivity" />
    <p v-if="data.bash && (data.bash.playerLimit > 0 || data.bash.planetLimit > 0)" class="small m-0" data-tour="player-bash">
      <span class="muted">{{ t('bash.label') }}:</span>
      <BashBadge v-if="data.bash.playerLimit > 0" kind="player" :resets="bashPlayer" :limit="data.bash.playerLimit" />
      <span class="faint"> · {{ t('bash.rule', { planet: data.bash.planetLimit || '∞', player: data.bash.playerLimit || '∞', hours: data.bash.hours }) }}</span>
    </p>

    <div class="card">
      <div class="row">
        <span v-for="type in [1, 4, 3, 2, 5]" :key="type">
          <span class="muted">{{ STATS_TYPES[type] }}:</span> <b>{{ fmt(latest[type]?.points) }}</b>
          <span v-if="latest[type]" class="faint small"> (#{{ latest[type].rank }})</span>
        </span>
      </div>
      <div style="height: 300px; margin-top: 10px"><canvas ref="canvas" /></div>
    </div>

    <ActivityPattern :player="data.player.id" />

    <Section :title="t('player.research')" store-key="player.research" :default-open-mobile="false">
      <template #hint>
        <span v-if="data.research" class="small" :style="{ color: freshnessColor(nowSec() - data.research.time) }">{{ sourceText(data.research) }}</span>
      </template>
      <div v-if="data.research" class="research">
        <div v-for="grp in RESEARCH_GROUPS" :key="grp.label">
          <div class="faint small">{{ t(`player.researchGroups.${grp.label}`) }}</div>
          <div v-for="id in grp.ids" :key="id" class="research-line">
            <span>{{ name(id) }}</span>
            <b class="mono">{{ data.research.values[id] ?? 0 }}</b>
          </div>
        </div>
      </div>
      <p v-else class="muted small m-0">{{ t('player.researchUnknown') }}</p>
    </Section>

    <PlayerFleet :player="data.player.id" />

    <div class="card">
      <h3 class="mt-0">{{ t('player.note') }}</h3>
      <div class="row">
        <input v-model="note" class="grow" :aria-label="t('player.note')" @keydown.enter="saveNote" />
        <button class="primary" :disabled="savingNote || note === savedNote" @click="saveNote">{{ t('common.save') }}</button>
      </div>
      <div v-if="noteError" class="error">{{ noteError }}</div>
    </div>

    <Section :title="t('comments.title')" store-key="player.comments">
      <CommentThread :player="data.player.id" />
    </Section>

    <h2>{{ t('player.planets') }}</h2>
    <div class="table-wrap flat">
      <table v-stack="3" class="data">
        <thead><tr><th>{{ t('common.coords') }}</th><th>{{ t('common.name') }}</th><th /><th>{{ t('player.phalanx') }}</th><th v-if="data.bash?.planetLimit" data-tour="player-bash-planets">{{ t('bash.label') }}</th><th>{{ t('player.lastSpy') }}</th><th>{{ t('player.galaxySeen') }}</th></tr></thead>
        <tbody>
          <tr v-for="p in planetRows" :key="`${p.g}:${p.s}:${p.p}:${p.type}`" :class="{ moon: p.type === 'moon' }">
            <td class="mono">{{ coords(p.g, p.s, p.p) }}</td>
            <td>
              <span v-if="p.type === 'moon'" class="moon-tag"><Icon name="moon" :size="12" :label="t('common.moon')" /></span>
              {{ p.name }}
            </td>
            <td><PlanetActions :g="p.g" :s="p.s" :p="p.p" :type="p.type" :diameter="p.type === 'moon' ? p.moon_diameter : null" /></td>
            <td class="small">
              <template v-if="p.type === 'moon' && data.phalanx[`${p.g}:${p.s}:${p.p}`]">
                <template v-for="ph in [data.phalanx[`${p.g}:${p.s}:${p.p}`]]" :key="ph.time">
                  <span v-if="ph.level">{{ t('player.level') }} <b>{{ ph.level }}</b> <span class="muted">{{ t('player.phalanxRange', { n: phalanxRange(ph.level, ctx!.universe.settings) }) }}</span></span>
                  <span v-else class="muted">{{ t('common.none') }}</span>
                  <span class="faint" :title="sourceText(ph)"> · {{ t('player.sourceAgo', { source: ph.source === 'spy' ? t('player.sourceSpyShort') : t('player.sourceEmpire'), ago: ago(ph.time) }) }}</span>
                </template>
              </template>
              <span v-else-if="p.type === 'moon'" class="faint" :title="t('player.noMoonReport')">{{ t('common.unknown') }}</span>
            </td>
            <td v-if="data.bash?.planetLimit"><BashBadge kind="planet" :resets="bashTarget(p)" :limit="data.bash.planetLimit" hide-zero /></td>
            <td class="small">
              <RouterLink v-if="p.spy" :to="{ path: `/${uni}/spy`, query: { c: `${p.g}:${p.s}:${p.p}`, type: p.type } }" :title="dateTime(p.spy)">
                {{ ago(p.spy) }}
              </RouterLink>
            </td>
            <td class="small muted">{{ ago(p.updated_at) }}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <Section :title="t('player.statusLog')" :count="data.statusLog.length" :card="false" :level="2" :default-open="false" store-key="player.statusLog">
    <div class="small">
      <div v-for="s in data.statusLog" :key="s.seen_at">
        <span class="muted">{{ dateTime(s.seen_at) }}</span> <StatusBadges :status="JSON.parse(s.status)" />
        <span v-if="s.status === '[]'" class="faint">{{ t('player.active') }}</span>
      </div>
      <span v-if="!data.statusLog.length" class="muted">–</span>
    </div>
    </Section>
  </template>
</template>

<style scoped>
.pd-badges { color: inherit; text-decoration: none; display: inline-flex; align-items: center; gap: 5px; margin-left: 8px; vertical-align: middle; white-space: nowrap; font-size: 13px; font-weight: 400; -webkit-touch-callout: none; }
.research { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 12px 24px; }
.research-line { display: flex; justify-content: space-between; padding: 2px 0; border-bottom: 1px solid var(--border); }
</style>
