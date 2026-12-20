<script setup lang="ts">
import type { StatsChange } from '../apiTypes';
import DateTimeInput from './DateTimeInput.vue';
import Icon from './Icon.vue';
import Loading from './Loading.vue';
import PlayerLink from './PlayerLink.vue';
import SortMark from './SortMark.vue';
import StatusBadges from './StatusBadges.vue';
import { computed, onMounted, ref, watch, type Ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { uniApi } from '../api';
import { useLoader, useSort, useStored, useUni, vStack } from '../composables';
import { tables, useLiveReload } from '../live';
import { clockTime, dateTime, fmt, fmtSigned, STATS_CATEGORIES, STATS_CATEGORY_ORDER } from '../format';
import { toLocalInput } from '../plans';

/**
 * Statistics change: one category of the newest stand compared with a past update (link: ?tab=change&who=…&type=…
 * &since=24h|7d|30d|<unix seconds>).
 */
type Row = StatsChange['rows'][number];
const { t } = useI18n();
const { uni } = useUni();
const route = useRoute();
const router = useRouter();

const PRESETS = { '24h': 86400, '7d': 7 * 86400, '30d': 30 * 86400 } as const;
type Preset = keyof typeof PRESETS;

/** A setting of the tab: from the link when it has one, else the last one used on this device. */
function linked<T>(key: string, stored: Ref<T>, parse: (v: string) => T | undefined) {
  return computed<T>({
    get: () => {
      const q = route.query[key];
      const v = typeof q === 'string' ? parse(q) : undefined;
      return v ?? stored.value;
    },
    set: (v) => {
      stored.value = v;
      router.replace({ query: { ...route.query, [key]: String(v) } });
    },
  });
}
const who = linked('who', useStored<'player' | 'alliance'>('stats.change.who', 'player'), (v) => (v === 'player' || v === 'alliance' ? v : undefined));
const type = linked('type', useStored('stats.change.type', 7), (v) => ((STATS_CATEGORY_ORDER as readonly number[]).includes(Number(v)) ? Number(v) : undefined));
/** a preset window back from the newest stand, or an update (Unix seconds) */
const since = linked<Preset | number>('since', useStored<Preset | number>('stats.change.since', '7d'), (v) =>
  v in PRESETS ? (v as Preset) : Number(v) > 0 ? Number(v) : undefined,
);

const query = computed(() => {
  const s = since.value;
  const cmp = typeof s === 'number' ? `since=${s}` : `back=${PRESETS[s] ?? PRESETS['7d']}`;
  return `/stats/change?who=${who.value}&type=${type.value}&${cmp}`;
});
const { data, error, load } = useLoader(() => uniApi<StatsChange>(uni.value, query.value));
onMounted(load);
useLiveReload(load, tables('player_scores', 'alliance_scores', 'players'));
watch(query, load);

// ------------------------------------------------------------- the date
/** The day of a chosen update (local, "2026-12-13"); kept while the day has no update to pick. */
const day = ref('');
watch(
  since,
  (s) => {
    if (typeof s === 'number') day.value = toLocalInput(s).slice(0, 10);
  },
  { immediate: true },
);
const dayStart = (d: string) => Math.floor(new Date(`${d}T00:00:00`).getTime() / 1000);
/** Synced updates of the chosen day, oldest first. */
const dayUpdates = computed(() => {
  if (!day.value || !data.value) return [];
  const from = dayStart(day.value);
  return data.value.updates.filter((u) => u >= from && u < from + 86400).sort((a, b) => a - b);
});
/** A new day: its first update, or the start of the day (then the last update before it counts). */
function pickDay() {
  if (!day.value) return;
  const from = dayStart(day.value);
  since.value = data.value?.updates.filter((u) => u >= from && u < from + 86400).sort((a, b) => a - b)[0] ?? from;
}
const dateMode = computed(() => typeof since.value === 'number');
function useDate() {
  day.value ||= toLocalInput((data.value?.statTime ?? Math.floor(Date.now() / 1000)) - 7 * 86400).slice(0, 10);
  pickDay();
}

// ------------------------------------------------------------- the table
const pct = (r: Row) => (r.delta != null && r.ref_points != null && r.ref_points > 0 ? (r.delta / r.ref_points) * 100 : null);
const rankMove = (r: Row) => (r.ref_rank != null ? r.ref_rank - r.rank : null);
const sortValue = (r: Row, key: string): unknown =>
  key === 'pct' ? pct(r) : key === 'move' ? rankMove(r) : key === 'name' ? r.name.toLowerCase() : key === 'ally' ? (r.ally_name ?? null) : r[key as keyof Row];
const rows = computed(() => data.value?.rows ?? []);
const sort = useSort(rows, sortValue, 'delta');
/** The update most rows are compared with (rows marked partial have a later one). */
const refTime = computed(() => {
  const n = new Map<number, number>();
  for (const r of rows.value) if (r.ref_time != null && !r.partial) n.set(r.ref_time, (n.get(r.ref_time) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
});
const partialCount = computed(() => rows.value.filter((r) => r.partial).length);
const deltaTitle = (r: Row) =>
  r.ref_time == null ? t('stats.change.noRef') : r.partial ? t('stats.change.partial', { time: dateTime(r.ref_time) }) : t('stats.change.since', { time: dateTime(r.ref_time) });
const signClass = (n: number | null) => (n == null || n === 0 ? 'faint' : n > 0 ? 'pos' : 'neg');
const nameClass = (r: Row) => (r.own ? 'me' : r.status?.includes('vacation') ? 'vacation' : r.status?.some((s) => s === 'inactive' || s === 'longinactive') ? 'inactive' : r.ownAlly || r.member ? 'ally' : '');
</script>

<template>
  <div class="card" data-tour="stats-change-since">
    <div class="row wrap">
      <div class="seg">
        <button :class="{ active: who === 'player' }" @click="who = 'player'">{{ t('stats.players') }}</button>
        <button :class="{ active: who === 'alliance' }" @click="who = 'alliance'">{{ t('stats.alliances') }}</button>
      </div>
      <select v-model.number="type" :aria-label="t('stats.category')">
        <option v-for="cat in STATS_CATEGORY_ORDER" :key="cat" :value="cat">{{ STATS_CATEGORIES[cat] }}</option>
      </select>
      <span class="muted">{{ t('stats.change.sinceLabel') }}</span>
      <div class="seg">
        <button v-for="(_, p) in PRESETS" :key="p" :class="{ active: since === p }" @click="since = p">{{ t(`stats.change.preset.${p}`) }}</button>
        <button :class="{ active: dateMode }" @click="useDate">{{ t('stats.change.date') }}</button>
      </div>
      <template v-if="dateMode">
        <DateTimeInput v-model="day" precision="day" @input="pickDay" />
        <select v-if="dayUpdates.length" v-model.number="since" :aria-label="t('stats.change.update')">
          <option v-for="u in dayUpdates" :key="u" :value="u">{{ clockTime(new Date(u * 1000)) }}</option>
        </select>
        <span v-else-if="data" class="muted small">{{ t('stats.change.noUpdateThatDay') }}</span>
      </template>
    </div>
    <p v-if="data?.statTime" class="muted small info">
      {{ t('stats.asOf', { time: dateTime(data.statTime) }) }}
      <template v-if="refTime"> · {{ t('stats.change.comparedWith', { time: dateTime(refTime) }) }}</template>
      <template v-if="partialCount"> · {{ t('stats.change.partialCount', { n: partialCount }) }}</template>
    </p>
  </div>

  <div v-if="error" class="error">{{ error }}</div>
  <Loading v-else-if="!data" :lines="6" />
  <p v-else-if="!data.rows.length" class="muted">
    {{ t('stats.empty', { who: who === 'player' ? t('stats.players') : t('stats.alliances'), category: STATS_CATEGORIES[type] }) }}
  </p>
  <div v-else class="table-wrap" data-tour="stats-change-table">
    <table v-stack="3" class="data change">
      <thead>
        <tr>
          <th class="num sortable" @click="sort.sortBy('rank')">{{ t('stats.rank') }}<SortMark :dir="sort.direction('rank')" /></th>
          <th class="sortable" @click="sort.sortBy('name')">{{ who === 'player' ? t('common.player') : t('common.alliance') }}<SortMark :dir="sort.direction('name')" /></th>
          <th v-if="who === 'player'" class="sortable" @click="sort.sortBy('ally')">{{ t('common.alliance') }}<SortMark :dir="sort.direction('ally')" /></th>
          <th v-else class="num sortable" @click="sort.sortBy('members')">{{ t('stats.members') }}<SortMark :dir="sort.direction('members')" /></th>
          <th class="num sortable" @click="sort.sortBy('ref_points')">{{ t('stats.change.then') }}<SortMark :dir="sort.direction('ref_points')" /></th>
          <th class="num sortable" @click="sort.sortBy('points')">{{ t('stats.change.now') }}<SortMark :dir="sort.direction('points')" /></th>
          <th class="num sortable" @click="sort.sortBy('delta')">Δ<SortMark :dir="sort.direction('delta')" /></th>
          <th class="num sortable" @click="sort.sortBy('pct')">Δ %<SortMark :dir="sort.direction('pct')" /></th>
          <th class="num sortable" :title="t('stats.change.moveTitle')" @click="sort.sortBy('move')">{{ t('stats.moveTitle') }}<SortMark :dir="sort.direction('move')" /></th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="r in sort.sorted.value" :key="r.id" :class="{ mine: r.own }">
          <td class="num">{{ fmt(r.rank) }}</td>
          <td v-if="who === 'player'">
            <span :class="['pname', nameClass(r)]"><PlayerLink :id="r.id" :name="r.name" /></span>
            <StatusBadges :status="r.status ?? []" :points="type === 1 ? r.points : null" />
          </td>
          <td v-else :class="{ ally: r.own }">{{ r.name }}<span v-if="r.tag" class="muted"> [{{ r.tag }}]</span></td>
          <td v-if="who === 'player'">
            <span v-if="r.ally_id" :class="{ ally: r.ownAlly }">{{ r.ally_name ?? '' }}<span v-if="r.ally_tag" class="muted"> [{{ r.ally_tag }}]</span></span>
            <span v-else class="faint">–</span>
          </td>
          <td v-else class="num">{{ r.members ?? '' }}</td>
          <td class="num" :class="{ partial: r.partial }" :title="deltaTitle(r)">{{ r.ref_points == null ? '–' : fmt(r.ref_points) }}</td>
          <td class="num strong">{{ fmt(r.points) }}</td>
          <td class="num" :class="[signClass(r.delta), { partial: r.partial }]" :title="deltaTitle(r)">
            {{ r.delta == null ? '' : r.delta ? fmtSigned(r.delta) : '±0' }}
          </td>
          <td class="num small" :class="[signClass(pct(r)), { partial: r.partial }]">
            {{ pct(r) == null ? '' : `${pct(r)! > 0 ? '+' : ''}${fmt(pct(r), 1)} %` }}
          </td>
          <td class="num small" :title="r.ref_rank != null ? t('stats.change.rankThen', { rank: r.ref_rank }) : ''">
            <template v-for="m in [rankMove(r)]" :key="0">
              <span v-if="m" :class="m > 0 ? 'pos' : 'neg'"><Icon :name="m > 0 ? 'rankUp' : 'rankDown'" :size="10" />{{ Math.abs(m) }}</span>
              <span v-else class="faint">·</span>
            </template>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
.row.wrap { flex-wrap: wrap; gap: 8px; }
.info { margin: 10px 0 0; }
table.change td.strong { font-weight: 600; }
table.change tr.mine td { background: var(--accent-soft); }
.partial { font-style: italic; opacity: .75; }
.pname :deep(a) { color: var(--text); }
.pname.me :deep(a) { color: var(--accent); font-weight: 700; }
.pname.ally :deep(a), .ally { color: var(--pos); }
.pname.vacation :deep(a) { color: var(--info); }
.pname.inactive :deep(a) { color: var(--faint); }
</style>
