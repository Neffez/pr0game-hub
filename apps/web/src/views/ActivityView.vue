<script setup lang="ts">
import { useAutoTour } from '../tours';
import { nowSec } from '../clock';
import PageHeader from '../components/PageHeader.vue';
import Section from '../components/Section.vue';
import Icon from '../components/Icon.vue';
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import HubActivityList from '../components/HubActivityList.vue';
import { useI18n } from 'vue-i18n';
import { uniApi } from '../api';
import Hint from '../components/Hint.vue';
import PlayerLink from '../components/PlayerLink.vue';
import RangePicker from '../components/RangePicker.vue';
import StatusBadges from '../components/StatusBadges.vue';
import { useLoader, useStored, useUni } from '../composables';
import { tables, useLiveReload } from '../live';
import { clockTime, coords, dateTime, fmt, fmtSigned, name, numDate, short, weekday } from '../format';
import { intlLocale } from '../i18n';
import type { Activity } from '../apiTypes';

/** Noteworthy changes detected while syncing, newest first, filterable by kind. */
type Entry = Activity['entries'][number];

/** label: activity.kinds.<kind>; icon: name in Icon.vue */
const KINDS: { kind: string; icon: string; color: string }[] = [
  { kind: 'phalanx_new', icon: 'spy', color: 'var(--info)' },
  { kind: 'phalanx_up', icon: 'arrowUp', color: 'var(--info)' },
  { kind: 'planet_new', icon: 'planets', color: 'var(--pos)' },
  { kind: 'planet_destroyed', icon: 'close', color: 'var(--neg)' },
  { kind: 'moon_new', icon: 'moon', color: 'var(--pos)' },
  { kind: 'moon_destroyed', icon: 'close', color: 'var(--neg)' },
  { kind: 'debris_new', icon: 'sparkle', color: 'var(--warn)' },
  { kind: 'debris_grown', icon: 'sparkle', color: 'var(--neg)' },
  { kind: 'debris_shrunk', icon: 'sparkle', color: 'var(--info)' },
  { kind: 'debris_cleared', icon: 'close', color: 'var(--muted)' },
  { kind: 'points_loss', icon: 'rankDown', color: 'var(--neg)' },
  { kind: 'fleet_loss', icon: 'rankDown', color: 'var(--neg)' },
  { kind: 'no_growth', icon: 'pause', color: 'var(--muted)' },
  // only entries from before the game's market became anonymous (January 2027)
  { kind: 'market_offer', icon: 'market', color: 'var(--info)' },
  { kind: 'player_renamed', icon: 'edit', color: 'var(--info)' },
  { kind: 'vacation_start', icon: 'sun', color: 'var(--warn)' },
  { kind: 'vacation_end', icon: 'sun', color: 'var(--pos)' },
  { kind: 'fleet_save', icon: 'return', color: 'var(--pos)' },
];
const shownKinds = computed(() => KINDS.filter((k) => k.kind !== 'market_offer' || data.value?.counts[k.kind]));
const META = Object.fromEntries(KINDS.map((k) => [k.kind, k]));

const { t } = useI18n();
const { uni } = useUni();

/** Two tabs: the activity log (default) and what members did in the hub. The tab from the link (`?tab=`), else log. */
const TABS = ['log', 'hub'] as const;
type Tab = (typeof TABS)[number];
const route = useRoute();
const router = useRouter();
const tab = computed<Tab>({
  get: () => (TABS.includes(route.query.tab as Tab) ? (route.query.tab as Tab) : 'log'),
  set: (v) => router.replace({ query: { ...route.query, tab: v === 'log' ? undefined : v } }),
});
const hub = ref<{ ready: boolean }>();

const kindLabel = (kind: string) => t(`activity.kinds.${kind}`);
const days = useStored('activity.days', 3);
/** hidden kinds (per viewer) */
const hidden = useStored<string[]>('activity.hidden', []);
const minHours = useStored('activity.minHours', 6);
const { data, error, load: loadLog } = useLoader(() =>
  uniApi<Activity>(uni.value, `/activity?from=${nowSec() - days.value * 86400}`),
);
/** The log loads while its tab is shown (the hub tab loads its own data). */
const load = () => (tab.value === 'log' ? loadLog() : Promise.resolve());
watch(tab, (v) => v === 'log' && !data.value && loadLog());
onMounted(load);
useLiveReload(load, tables('activity_log', 'players', 'player_scores', 'spy_reports', 'galaxy_systems'));
watch(days, load);

function toggle(kind: string) {
  hidden.value = hidden.value.includes(kind) ? hidden.value.filter((k) => k !== kind) : [...hidden.value, kind];
}

const entries = computed(() =>
  (data.value?.entries ?? []).filter((e) => !hidden.value.includes(e.kind) && (e.kind !== 'no_growth' || (e.data.hours as number) >= minHours.value)),
);

/** Entries grouped by day for the timeline. */
const days_ = computed(() => {
  const out: { day: string; entries: Entry[] }[] = [];
  for (const e of entries.value) {
    const d = new Date(e.time * 1000);
    const day = `${weekday(d, 'long')}, ${numDate(d)}`;
    if (out.at(-1)?.day !== day) out.push({ day, entries: [] });
    out.at(-1)!.entries.push(e);
  }
  return out;
});

/** Debris fields change between two looks at the galaxy within seconds (recyclers, battles): their time to the second. */
const time = (e: Entry) =>
  new Date(e.time * 1000).toLocaleTimeString(intlLocale(), {
    hour: '2-digit', hourCycle: 'h23', minute: '2-digit', ...(e.kind.startsWith('debris_') ? { second: '2-digit' } : {}),
  });
/** Coordinates lead to the galaxy browser; a fleet save to the spy history of its planet, where it was worked out. */
const browse = (e: Entry) =>
  e.kind === 'fleet_save'
    ? { path: `/${uni.value}/spy`, query: { c: `${e.g}:${e.s}:${e.p}`, type: 'planet' } }
    : { path: `/${uni.value}/browse`, query: { g: e.g, s: e.s } };

const MARKET_RES: Record<string, number> = { m: 901, k: 902, d: 903 };
const res = (d: Record<string, any>) => `${name(901)} ${short(d.metal)} · ${name(902)} ${short(d.crystal)}`;

function text(e: Entry) {
  const d = e.data as Record<string, any>;
  switch (e.kind) {
    case 'phalanx_new':
      return t(d.known ? 'activity.text.phalanxBuilt' : 'activity.text.phalanxFound', { level: d.level });
    case 'phalanx_up':
      return t('activity.text.phalanxUp', { before: d.before, level: d.level });
    case 'planet_new':
      return d.name ? t('activity.text.planetNewNamed', { name: d.name }) : kindLabel('planet_new');
    case 'planet_destroyed':
      return d.name ? t('activity.text.planetDestroyedNamed', { name: d.name }) : kindLabel('planet_destroyed');
    case 'moon_new':
      return kindLabel('moon_new');
    case 'moon_destroyed':
      return d.name ? t('activity.text.moonDestroyedNamed', { name: d.name }) : kindLabel('moon_destroyed');
    case 'debris_new':
      // older entries stored the galaxy strings
      if (d.debris) return t('activity.text.debris', { res: `${name(901)} ${d.debris.metal} · ${name(902)} ${d.debris.crystal}` });
      return t(d.firstSeen ? 'activity.text.debrisSeen' : 'activity.text.debrisNew', { res: res(d) });
    case 'debris_grown':
      return t('activity.text.debrisGrown', { res: res(d), delta: short(d.delta) });
    case 'debris_shrunk':
      return d.collected
        ? t('activity.text.debrisCollected', { by: d.by ?? name(209), res: res(d.collected), rest: res(d) })
        : t('activity.text.debrisShrunk', { res: res(d), delta: short(d.delta) });
    case 'debris_cleared':
      return d.collected
        ? t('activity.text.debrisClearedBy', { by: d.by ?? name(209), res: res(d.collected) })
        : t('activity.text.debrisCleared', { res: res(d.before) });
    case 'points_loss':
      return t('activity.text.pointsLoss', { delta: fmtSigned(d.delta), before: short(d.before), points: short(d.points) });
    case 'fleet_loss':
      return t('activity.text.fleetLoss', { delta: fmtSigned(d.delta), before: short(d.before), points: short(d.points) });
    case 'no_growth':
      return t('activity.text.noGrowth', { hours: d.hours, points: fmt(d.points), since: dateTime(d.since) });
    case 'market_offer':
      return (
        t('activity.text.marketOffer', {
          give: `${fmt(d.give.amount)} ${name(MARKET_RES[d.give.res])}`,
          want: `${fmt(d.want.amount)} ${name(MARKET_RES[d.want.res])}`,
          ratio: fmt(d.ratio, 2),
          end: dateTime(d.endsAt),
        }) + (d.ally ? ` · ${t('market.ally')}` : '')
      );
    case 'player_renamed':
      return t('activity.text.renamed', { before: d.before, name: d.name });
    case 'vacation_start':
      return t('activity.text.vacationStart');
    case 'vacation_end':
      return t('activity.text.vacationEnd');
    case 'fleet_save': {
      const clock = (e: number) => clockTime(new Date(e * 1000), true);
      const when = d.to > d.from ? t('activity.text.fleetSaveBetween', { from: clock(d.from), to: clock(d.to) }) : t('activity.text.fleetSaveAt', { time: clock(d.from) });
      return d.reports > 1 ? `${when} ${t('activity.text.fleetSaveReports', { n: d.reports })}` : when;
    }
  }
  return e.kind;
}
useAutoTour('activity', () => (tab.value === 'log' ? !!data.value : !!hub.value?.ready), tab);
</script>

<template>
  <PageHeader :title="t('nav.activity')" tour="activity" sync>
    <template #hint>
      <Hint v-if="tab === 'hub'">
        <p>{{ t('hubActivity.hint1') }}</p>
        <p>{{ t('hubActivity.hint2') }}</p>
      </Hint>
      <Hint v-else>
        <p>{{ t('activity.hint1') }}</p>
        <p>
          <b>{{ t('activity.hintPhalanx') }}</b> {{ t('activity.hintPhalanxText') }}
          <b>{{ t('activity.hintPlanet') }}</b> {{ t('activity.hintPlanetText') }}
          <b>{{ t('activity.hintDebris') }}</b> {{ t('activity.hintDebrisText') }}
          <b>{{ t('activity.hintPoints') }}</b> {{ t('activity.hintPointsText') }}
          <b>{{ t('activity.hintNoGrowth') }}</b> {{ t('activity.hintNoGrowthText') }}
          <b>{{ t('activity.hintPlayer') }}</b> {{ t('activity.hintPlayerText') }}
          <b>{{ t('activity.hintFleetSave') }}</b> {{ t('activity.hintFleetSaveText') }}
        </p>
        <p>{{ t('activity.hintFilter') }}</p>
      </Hint>
    </template>
    <div class="seg">
      <button data-tour="activity-tab-log" :class="{ active: tab === 'log' }" @click="tab = 'log'">{{ t('activity.tabLog') }}</button>
      <button data-tour="activity-tab-hub" :class="{ active: tab === 'hub' }" @click="tab = 'hub'">{{ t('activity.tabHub') }}</button>
    </div>
  </PageHeader>

  <HubActivityList v-if="tab === 'hub'" ref="hub" />
  <template v-else>
    <div class="card">
      <div class="row" data-tour="activity-range">
        <RangePicker v-model="days" />
        <label v-if="!hidden.includes('no_growth')">
          {{ t('activity.noGrowthFrom') }}
          <select v-model.number="minHours">
            <option v-for="h in [6, 12, 18, 24]" :key="h" :value="h">{{ h }} h</option>
          </select>
        </label>
      </div>
      <div class="row chips" data-tour="activity-kinds">
        <button
          v-for="k in shownKinds"
          :key="k.kind"
          class="chip"
          :class="{ off: hidden.includes(k.kind) }"
          :aria-pressed="!hidden.includes(k.kind)"
          :title="hidden.includes(k.kind) ? t('activity.show') : t('activity.hide')"
          @click="toggle(k.kind)"
        >
          <Icon :name="k.icon" :size="13" :style="{ color: k.color }" /> {{ kindLabel(k.kind) }}
          <span class="faint">{{ data?.counts[k.kind] ?? 0 }}</span>
        </button>
      </div>
    </div>

    <div v-if="error" class="error">{{ error }}</div>
    <div v-else-if="data && !entries.length" class="card muted">{{ t('activity.empty') }}</div>

    <!-- one section per day, the newest open -->
    <Section v-for="(d, i) in days_" :key="d.day" data-tour="activity-days" :title="d.day" :count="d.entries.length" :card="false" :default-open="i === 0" class="day">
      <div class="card" style="padding: 4px 0">
        <div v-for="e in d.entries" :key="e.id" class="entry">
          <span class="mono small faint">{{ time(e) }}</span>
          <span class="kind-icon" :style="{ color: META[e.kind]?.color }"><Icon :name="META[e.kind]?.icon ?? 'activity'" :size="15" :label="kindLabel(e.kind)" /></span>
          <span class="who">
            <template v-if="e.player_id">
              <PlayerLink :id="e.player_id" :name="e.player_name ?? '?'" />
              <StatusBadges :status="e.status" :points="e.points" />
              <span v-if="e.ally_tag || e.ally_name" class="muted small"> [{{ e.ally_tag ?? e.ally_name }}]</span>
            </template>
            <span v-else class="faint">–</span>
          </span>
          <span class="what">{{ text(e) }}</span>
          <RouterLink v-if="e.g" class="mono small" :to="browse(e)" :title="e.kind === 'fleet_save' ? t('actions.spyHistory') : t('activity.showInBrowser')">
            <Icon v-if="e.planet_type === 'moon'" name="moon" :size="12" :label="t('common.moon')" /> {{ coords(e.g, e.s!, e.p!) }}
          </RouterLink>
          <RouterLink v-else-if="e.kind === 'market_offer'" class="small" :to="`/${uni}/market`">{{ t('nav.market') }}</RouterLink>
          <span v-else />
        </div>
      </div>
    </Section>
  </template>
</template>

<style scoped>
.chips { margin-top: 10px; gap: 6px; }
.chip.off { opacity: 0.4; text-decoration: line-through; }
.day :deep(.section-title) { font-size: 13px; color: var(--muted); text-transform: capitalize; }
.entry { display: grid; grid-template-columns: 60px 20px minmax(160px, 260px) 1fr auto; align-items: center; gap: 10px; padding: 6px 16px; }
.entry + .entry { border-top: 1px solid var(--border); }
.kind-icon { display: flex; justify-content: center; }
@media (max-width: 800px) {
  .entry { grid-template-columns: 60px 20px 1fr; }
  .what, .entry > a { grid-column: 3; }
}
</style>
