<script setup lang="ts">
import Contributors from '../components/Contributors.vue';
import { useAutoTour } from '../tours';
import { nowSec } from '../clock';
import PageHeader from '../components/PageHeader.vue';
import Icon from '../components/Icon.vue';
import PresenceBadge from '../components/PresenceBadge.vue';
import { RESOURCES } from '@pr0hub/core/tech';
import PlayerLink from '../components/PlayerLink.vue';
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { downloadUniverseJson, uniApi } from '../api';
import type { ApiResponse, Schema } from '../apiTypes';
import ActionMenu from '../components/ActionMenu.vue';
import Hint from '../components/Hint.vue';
import Section from '../components/Section.vue';
import BashBadge from '../components/BashBadge.vue';
import PlanetActions from '../components/PlanetActions.vue';
import StatusBadges from '../components/StatusBadges.vue';
import { useLoader, useMobile, useStored, useUni } from '../composables';
import { tables, useLiveReload, type DataEvent } from '../live';
import { STATUS_LABEL, STATUS_TITLE, ago, dateTime, fmt, freshnessColor, name, short, span, timeWithAge } from '../format';
import GalaxyFreshness from '../components/GalaxyFreshness.vue';
import { useQuickSyncItem } from '../quickSync';

/** Galaxy view like in the game, from the synced galaxy data (activity marks as of the sync, no deuterium). */
type Row = Schema<'GalaxySystem'>['rows'][number];
/** Last spy report of a planet/moon: time and the resources it showed. */
type Spy = NonNullable<Schema<'SpyMark'>>;

const { t } = useI18n();
const { uni, ctx } = useUni();
const route = useRoute();
const router = useRouter();
const settings = computed(() => ctx.value!.universe.settings);
const last = useStored('browse.pos', { g: 1, s: 1 });

const clamp = (v: number, max: number) => Math.min(max, Math.max(1, Math.floor(v) || 1));
const g = ref(clamp(Number(route.query.g ?? last.value.g), settings.value.galaxies));
const s = ref(clamp(Number(route.query.s ?? last.value.s), settings.value.systems));
const jump = ref('');

/** Moon with a sensor phalanx that reaches the shown system. */
type Phalanx = Schema<'GalaxySystem'>['phalanx'][number];

/** Own attacks that count for the bash limit on a planet or moon of the system and on a player. */
const bashTarget = (p: number, type: 'planet' | 'moon') => system.value?.bash?.targets.find((x) => x.p === p && x.planet_type === type)?.resets ?? [];
const bashPlayer = (id: number) => system.value?.bash?.players.find((x) => x.playerId === id)?.resets ?? [];

/** reference time of the ages shown (the data's load time) */
const now = ref(nowSec());

const { data: system, error, load: fetchSystem } = useLoader(() =>
  uniApi<Schema<'GalaxySystem'>>(uni.value, `/browse/${g.value}/${s.value}`),
);
const { data: strip, load: loadStrip } = useLoader(() =>
  uniApi<ApiResponse<'/api/{uni}/browse/{g}'>>(uni.value, `/browse/${g.value}`),
);
function loadSystem() {
  now.value = nowSec();
  last.value = { g: g.value, s: s.value };
  router.replace({ query: { ...route.query, g: g.value, s: s.value } });
  return fetchSystem();
}
onMounted(() => {
  loadSystem();
  loadStrip();
});
watch([g, s], loadSystem);
watch(g, loadStrip);
/** A live event synced galaxy `gal` (system `sys`); events without a list of systems may have synced anything. */
function syncedIn(e: DataEvent, gal: number, sys?: number) {
  if (!tables('galaxy_systems')(e)) return false;
  return !e.systems || e.systems.some((x) => {
    const [eg, es] = x.split(':').map(Number);
    return eg === gal && (sys == null || es === sys);
  });
}
useLiveReload(fetchSystem, (e) => syncedIn(e, g.value, s.value) || tables('spy_reports', 'players', 'empire', 'battle_reports')(e));
useLiveReload(loadStrip, (e) => syncedIn(e, g.value));

/** Step through systems/galaxies, wrapping around like circular universes do. */
function step(ds: number, dg = 0) {
  const { systems, galaxies } = settings.value;
  if (dg) g.value = ((g.value - 1 + dg + galaxies) % galaxies) + 1;
  if (ds) {
    let next = s.value + ds;
    if (next < 1 || next > systems) {
      next = ((next - 1 + systems) % systems) + 1;
    }
    s.value = next;
  }
}
/** System picked in the freshness heat map below: show it and scroll back up. */
function showSystem(pos: { g: number; s: number }) {
  g.value = pos.g;
  s.value = pos.s;
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
function goTo() {
  const m = jump.value.match(/(\d+)\D+(\d+)/);
  if (!m) return;
  g.value = clamp(Number(m[1]), settings.value.galaxies);
  s.value = clamp(Number(m[2]), settings.value.systems);
  jump.value = '';
}

/** ←/→ system, ↑/↓ galaxy, Bild↑/↓ 10 systems; ignored while typing. */
function onKey(e: KeyboardEvent) {
  const el = e.target as HTMLElement;
  if (el && ['INPUT', 'SELECT', 'TEXTAREA'].includes(el.tagName)) return;
  // keys belong to the player dialog while it is open
  if (route.query.player) return;
  const map: Record<string, [number, number]> = {
    ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1], PageUp: [10, 0], PageDown: [-10, 0],
  };
  const d = map[e.key];
  if (!d) return;
  e.preventDefault();
  step(d[0], d[1]);
}
onMounted(() => window.addEventListener('keydown', onKey));
onBeforeUnmount(() => window.removeEventListener('keydown', onKey));

/** All positions 1..n, empty ones included like in the game. */
const positions = computed(() => {
  const byPos = new Map((system.value?.rows ?? []).map((r) => [r.p, r]));
  return Array.from({ length: settings.value.positions }, (_, i) => ({ p: i + 1, row: byPos.get(i + 1) ?? null }));
});
const occupied = computed(() => (system.value?.rows ?? []).filter((r) => r.player_id).length);

/** What the bar height of the strip shows: occupied positions economy (building points per planet) or fleet points. */
const stripMode = useStored<'planets' | 'economy' | 'fleet'>('browse.stripMode', 'planets');
// stored by older versions: total points
if ((stripMode.value as string) === 'points') stripMode.value = 'economy';
const maxPoints = computed(() => (stripMode.value === 'planets' ? 0 : Math.max(0, ...Object.values(strip.value?.[stripMode.value] ?? {}))));
const stripCells = computed(() =>
  Array.from({ length: settings.value.systems }, (_, i) => {
    const sys = i + 1;
    const seen = strip.value?.seen[sys] ?? null;
    const planets = strip.value?.planets[sys] ?? 0;
    const economy = strip.value?.economy[sys] ?? 0;
    const fleet = strip.value?.fleet[sys] ?? 0;
    // points linear to the galaxy's top system
    const height = stripMode.value !== 'planets'
      ? 15 + (maxPoints.value ? ((stripMode.value === 'fleet' ? fleet : economy) / maxPoints.value) * 85 : 0)
      : Math.min(100, 15 + planets * 6);
    return {
      s: sys,
      planets,
      economy,
      fleet,
      height,
      age: seen ? now.value - seen : null,
      own: strip.value?.own.includes(sys) ?? false,
    };
  }),
);
/** Bubble/tooltip text of a strip cell: planets, economy and fleet points. */
const cellInfo = (c: { planets: number; economy: number; fleet: number }) =>
  `${t('browse.planets', { n: c.planets })} · ${t('browse.stripEconomy')} ${short(c.economy)} · ${t('browse.stripFleet')} ${short(c.fleet)}`;
/** Tooltip of a player's points: rank and the points per category. */
const pointsTitle = (r: Row) =>
  [r.rank ? `${t('stats.rank')} ${fmt(r.rank)}` : '', ...[4, 2, 3, 5].filter((k) => r.scores[k] != null).map((k) => `${t(`game.stats.${k}`)}: ${fmt(r.scores[k])}`)].filter(Boolean).join('\n');

const gameUrl = computed(() => settings.value.gameUrl?.replace(/\/?$/, '/') ?? '');
const inactive = (r: Row) => r.status.includes('inactive') || r.status.includes('longinactive');
/** Spy rows of a position: planet first, then moon (one line each in the spy columns). */
function spies(row: Row | null) {
  const out: { type: 'planet' | 'moon'; spy: Spy }[] = [];
  if (row?.spy_planet) out.push({ type: 'planet', spy: row.spy_planet });
  if (row?.spy_moon) out.push({ type: 'moon', spy: row.spy_moon });
  return out;
}
const spyLink = (p: number, type: 'planet' | 'moon') => ({ path: `/${uni.value}/spy`, query: { c: `${g.value}:${s.value}:${p}`, type } });
/** Range bar segments in % of the galaxy (two segments when the range wraps around). */
function rangeSegments(ph: Phalanx) {
  const n = settings.value.systems;
  const seg = (a: number, b: number) => ({ left: ((a - 1) / n) * 100, width: ((b - a + 1) / n) * 100 });
  if (ph.range * 2 >= n) return [seg(1, n)];
  return ph.from <= ph.to ? [seg(ph.from, ph.to)] : [seg(ph.from, n), seg(1, ph.to)];
}
const debrisText = (d: Row['debris']) => (d ? `${t('browse.metalShort')} ${d.metal} · ${t('browse.crystalShort')} ${d.crystal}` : '');

/** Activity mark of a planet like in the game, as it was when the position was synced: "(*)" or "(20 min)". */
const activityMark = (r: Row) => (r.activity == null ? '' : r.activity === 0 ? '(*)' : `(${r.activity} min)`);
/** Tooltip of the mark: when it was synced and how long ago the activity is by now. */
function activityTitle(r: Row) {
  if (r.activity == null || !r.updated_at) return '';
  const age = Math.max(0, now.value - r.updated_at);
  const values = { time: dateTime(r.updated_at), ago: span(age), n: r.activity };
  return r.activity === 0
    ? t('browse.activityStar', { ...values, from: span(age), to: span(age + 15 * 60) })
    : t('browse.activityMinutes', { ...values, now: span(age + r.activity * 60) });
}

/** Mobile: positions as cards instead of the wide table, a step bar at the bottom, swipe to change the system. */
const mobile = useMobile();
type MobileItem = { kind: 'row'; p: number; row: Row } | { kind: 'empty'; from: number; to: number };
/** Occupied positions (and debris/destroyed ones), consecutive empty positions merged into one line. */
const mobileItems = computed(() => {
  const out: MobileItem[] = [];
  for (const { p, row } of positions.value) {
    if (row && (row.player_id || row.debris || row.destroyed)) out.push({ kind: 'row', p, row });
    else {
      const prev = out[out.length - 1];
      if (prev?.kind === 'empty') prev.to = p;
      else out.push({ kind: 'empty', from: p, to: p });
    }
  }
  return out;
});
const spyRes = (sp: Spy) =>
  sp.res
    ? `${t('browse.metalShort')} ${short(sp.res[901] ?? 0)} · ${t('browse.crystalShort')} ${short(sp.res[902] ?? 0)} · ${t('browse.deutShort')} ${short(sp.res[903] ?? 0)}`
    : '';

let swipe: { x: number; y: number } | null = null;
function onSwipeStart(e: TouchEvent) {
  swipe = { x: e.touches[0].clientX, y: e.touches[0].clientY };
}
function onSwipeEnd(e: TouchEvent) {
  if (!swipe) return;
  const dx = e.changedTouches[0].clientX - swipe.x;
  const dy = e.changedTouches[0].clientY - swipe.y;
  swipe = null;
  // mostly horizontal, so vertical scrolling never changes the system
  if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy)) step(dx < 0 ? 1 : -1);
}

/** Strip as a scrubber: drag across it (finger or mouse), the system is shown on release. */
const stripEl = ref<HTMLElement | null>(null);
const scrub = ref<number | null>(null);
const scrubCell = computed(() => (scrub.value != null ? stripCells.value[scrub.value - 1] : null));
function stripSystem(e: PointerEvent) {
  const r = stripEl.value!.getBoundingClientRect();
  return clamp(Math.ceil(((e.clientX - r.left) / r.width) * settings.value.systems), settings.value.systems);
}
function onStripDown(e: PointerEvent) {
  stripEl.value!.setPointerCapture(e.pointerId);
  scrub.value = stripSystem(e);
}
function onStripMove(e: PointerEvent) {
  if (scrub.value != null) scrub.value = stripSystem(e);
}
function onStripUp() {
  if (scrub.value != null) s.value = scrub.value;
  scrub.value = null;
}
const syncItem = useQuickSyncItem();
useAutoTour('browse', () => !!system.value);
</script>

<template>
  <PageHeader :title="t('browse.title')" tour="browse">
    <template #hint>
      <Hint>
        <p>{{ t('browse.hint1') }}</p>
        <p>{{ t('browse.hint2') }}</p>
        <p>{{ t('browse.hint3') }}</p>
      </Hint>
    </template>
    <span data-tour="browse-json">
      <ActionMenu
        :items="[{ label: t('browse.downloadJson'), icon: 'download', hint: t('universeJson.hintDownload'), onClick: () => downloadUniverseJson(uni) }, syncItem]"
      />
    </span>
  </PageHeader>

  <div class="card" data-tour="browse-nav">
    <div v-if="mobile" class="row">
      <select v-model.number="g" :aria-label="t('nav.galaxy')">
        <option v-for="n in settings.galaxies" :key="n" :value="n">G{{ n }}</option>
      </select>
      <form class="grow" @submit.prevent="goTo">
        <input v-model="jump" :placeholder="t('browse.jump')" style="width: 100%" />
      </form>
    </div>
    <div v-else class="row">
      <div class="tabs m-0">
        <button v-for="n in settings.galaxies" :key="n" :class="{ active: g === n }" @click="g = n">G{{ n }}</button>
      </div>
      <span class="grow" />
      <button :title="t('browse.back10')" @click="step(-10)">«</button>
      <button :title="t('browse.prev')" @click="step(-1)">‹</button>
      <label class="mono">
        {{ g }}:<input v-model.number="s" type="number" min="1" :max="settings.systems" style="width: 70px" @change="s = clamp(s, settings.systems)" />
      </label>
      <button :title="t('browse.next')" @click="step(1)">›</button>
      <button :title="t('browse.forward10')" @click="step(10)">»</button>
      <form class="row" style="gap: 4px" @submit.prevent="goTo">
        <input v-model="jump" :placeholder="t('browse.jump')" style="width: 120px" />
      </form>
    </div>

    <div class="row strip-mode" data-tour="browse-strip-mode">
      <span class="grow" />
      <div class="tabs m-0 small" role="group" :aria-label="t('browse.stripMode')">
        <button :class="{ active: stripMode === 'planets' }" @click="stripMode = 'planets'">{{ t('browse.stripPlanets') }}</button>
        <button :class="{ active: stripMode === 'economy' }" :title="t('browse.stripEconomyTitle')" @click="stripMode = 'economy'">{{ t('browse.stripEconomy') }}</button>
        <button :class="{ active: stripMode === 'fleet' }" :title="t('browse.stripFleetTitle')" @click="stripMode = 'fleet'">{{ t('browse.stripFleet') }}</button>
      </div>
    </div>

    <div
      ref="stripEl"
      data-tour="browse-strip"
      class="strip"
      :title="`${t('nav.galaxy')} ${g}`"
      @pointerdown="onStripDown"
      @pointermove="onStripMove"
      @pointerup="onStripUp"
      @pointercancel="scrub = null"
    >
      <div v-if="scrubCell" class="scrub-bubble small" :style="{ left: `${((scrubCell.s - 0.5) / settings.systems) * 100}%` }">
        <b class="mono">{{ g }}:{{ scrubCell.s }}</b> · {{ cellInfo(scrubCell) }} ·
        {{ scrubCell.age == null ? t('browse.neverSeen') : ago(now - scrubCell.age) }}
      </div>
      <div
        v-for="c in stripCells"
        :key="c.s"
        class="strip-cell"
        :class="{ current: c.s === (scrub ?? s) }"
        :title="`${g}:${c.s} · ${cellInfo(c)} · ${c.age == null ? t('browse.neverSeen') : t('browse.seenAgo', { ago: ago(now - c.age) })}${c.own ? ' · ' + t('common.alliance') : ''}`"
      >
        <div class="bar" :style="{ height: `${c.height}%`, background: freshnessColor(c.age) }" />
        <div v-if="c.own" class="own-dot" />
      </div>
    </div>
  </div>

  <div v-if="error" class="error">{{ error }}</div>
  <div v-else-if="system" class="card" data-tour="browse-system" style="padding: 0">
    <div class="row system-head">
      <b>{{ t('browse.system', { g, s }) }}</b>
      <span class="muted small">{{ t('browse.occupied', { n: occupied, total: settings.positions }) }}</span>
      <span v-if="system.view" class="small" :style="{ color: freshnessColor(now - system.view.seen_at) }">
        {{ t('browse.seenBy', { time: dateTime(system.view.seen_at), ago: ago(system.view.seen_at), name: system.view.username }) }}
      </span>
      <span v-else class="small warn">{{ t('browse.neverSynced') }}</span>
      <PresenceBadge :g="g" :s="s" />
      <span class="grow" />
      <a v-if="gameUrl" class="small" :href="`${gameUrl}game.php?page=galaxy&galaxy=${g}&system=${s}`" target="_blank" rel="noopener">{{ t('combat.openInGame') }}</a>
    </div>
    <div v-if="mobile" class="pos-list" @touchstart.passive="onSwipeStart" @touchend="onSwipeEnd">
      <template v-for="it in mobileItems" :key="it.kind === 'row' ? it.p : `e${it.from}`">
        <div v-if="it.kind === 'empty'" class="pos-empty faint small">
          <span class="pos-n mono">{{ it.from }}</span>{{ it.from === it.to ? t('browse.empty') : t('browse.emptyRange', { from: it.from, to: it.to }) }}
        </div>
        <div v-else class="pos-card" :class="{ own: it.row.own, dim: it.row.status.includes('vacation') || inactive(it.row) }">
          <span class="pos-n mono faint">{{ it.p }}</span>
          <div class="pos-body">
            <div v-if="it.row.player_id" class="pos-line">
              <PlayerLink :id="it.row.player_id" :name="it.row.player_name ?? ''" />
              <StatusBadges :status="it.row.status" :points="it.row.points" />
              <BashBadge v-if="system.bash" kind="player" :resets="bashPlayer(it.row.player_id)" :limit="system.bash.playerLimit" compact hide-zero />
              <Icon v-if="it.row.note" name="edit" :size="12" class="faint" :label="it.row.note" />
              <span v-if="it.row.ally_tag ?? it.row.ally_name" class="muted small">[{{ it.row.ally_tag ?? it.row.ally_name }}]</span>
              <span class="grow" />
              <span v-if="it.row.points != null" class="mono small" :title="pointsTitle(it.row)">{{ short(it.row.points) }}<span v-if="it.row.rank" class="faint"> #{{ fmt(it.row.rank) }}</span></span>
            </div>
            <div class="pos-line">
              <PlanetActions v-if="it.row.player_id" :g="g" :s="s" :p="it.p" type="planet" :label="it.row.name || t('common.planet')" />
              <span v-else-if="it.row.destroyed" class="faint small">{{ t('browse.destroyed') }}</span>
              <span v-if="it.row.player_id && it.row.activity != null" class="activity mono small" :title="activityTitle(it.row)">{{ activityMark(it.row) }}</span>
              <BashBadge v-if="system.bash" kind="planet" :resets="bashTarget(it.p, 'planet')" :limit="system.bash.planetLimit" compact hide-zero />
              <PlanetActions v-if="it.row.has_moon" :g="g" :s="s" :p="it.p" type="moon" :label="it.row.moon_name || t('common.moon')" :diameter="it.row.moon_diameter" />
              <BashBadge v-if="system.bash" kind="planet" :resets="bashTarget(it.p, 'moon')" :limit="system.bash.planetLimit" compact hide-zero />
              <span v-if="it.row.debris" class="small warn">{{ t('combat.debris') }} {{ debrisText(it.row.debris) }}</span>
              <span class="grow" />
              <span v-if="it.row.last_battle" class="small muted" :title="dateTime(it.row.last_battle)"><Icon name="attack" :size="12" /> {{ ago(it.row.last_battle) }}</span>
            </div>
            <RouterLink v-for="sp in spies(it.row)" :key="sp.type" class="pos-spy small" :to="spyLink(it.p, sp.type)">
              <Icon v-if="sp.type === 'moon'" name="moon" :size="12" class="moon-mark" :label="t('common.moon')" />
              <span class="muted">{{ t('browse.lastSpy') }} {{ ago(sp.spy.time) }}</span>
              <span v-if="sp.spy.res" class="mono"> · {{ spyRes(sp.spy) }}</span>
            </RouterLink>
          </div>
        </div>
      </template>
    </div>
    <div v-else class="table-wrap" style="max-height: none; border: 0; border-radius: 0">
      <table class="data">
        <thead>
          <tr>
            <th class="num">{{ t('browse.pos') }}</th>
            <th>{{ t('common.planet') }}</th>
            <th>{{ t('common.moon') }}</th>
            <th>{{ t('combat.debris') }}</th>
            <th>{{ t('common.player') }}</th>
            <th class="num">{{ t('expeditions.points') }}</th>
            <th>{{ t('common.alliance') }}</th>
            <th>{{ t('browse.lastSpy') }}</th>
            <th class="num">{{ name(901) }}</th>
            <th class="num">{{ name(902) }}</th>
            <th class="num">{{ name(903) }}</th>
            <th>{{ t('overview.battle') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="{ p, row } in positions"
            :key="p"
            :class="{ own: row?.own, dim: row && (row.status.includes('vacation') || inactive(row)), empty: !row?.player_id }"
          >
            <td class="num faint">{{ p }}</td>
            <td>
              <template v-if="row?.player_id">
                <PlanetActions :g="g" :s="s" :p="p" type="planet" :label="row.name || t('common.planet')" />
                <span v-if="row.activity != null" class="activity mono small" :title="activityTitle(row)">{{ activityMark(row) }}</span>
                <BashBadge v-if="system.bash" kind="planet" :resets="bashTarget(p, 'planet')" :limit="system.bash.planetLimit" compact hide-zero />
              </template>
              <span v-else-if="row?.destroyed" class="faint">{{ t('browse.destroyed') }}</span>
              <span v-else class="faint">–</span>
            </td>
            <td>
              <template v-if="row?.has_moon">
                <PlanetActions :g="g" :s="s" :p="p" type="moon" :label="row.moon_name || t('common.moon')" :diameter="row.moon_diameter" />
                <BashBadge v-if="system.bash" kind="planet" :resets="bashTarget(p, 'moon')" :limit="system.bash.planetLimit" compact hide-zero />
              </template>
            </td>
            <td class="small" :class="{ warn: row?.debris }">{{ debrisText(row?.debris ?? null) }}</td>
            <td>
              <template v-if="row?.player_id">
                <PlayerLink :id="row.player_id" :name="row.player_name ?? ''" />
                <StatusBadges :status="row.status" :points="row.points" />
                <BashBadge v-if="system.bash" kind="player" :resets="bashPlayer(row.player_id)" :limit="system.bash.playerLimit" compact hide-zero />
                 <Icon v-if="row.note" name="edit" :size="12" class="faint" :label="row.note" />
              </template>
            </td>
            <td class="num" :title="row ? pointsTitle(row) : ''">{{ row?.points != null ? short(row.points) : '' }}<span v-if="row?.rank" class="faint small"> #{{ fmt(row.rank) }}</span></td>
            <td class="muted" :title="row?.ally_name ?? ''">{{ row?.ally_tag ?? row?.ally_name ?? '' }}</td>
            <td class="small">
              <RouterLink v-for="sp in spies(row)" :key="sp.type" class="spy-line mono" :to="spyLink(p, sp.type)" :title="sp.type === 'moon' ? t('common.moon') : t('common.planet')">
                <Icon v-if="sp.type === 'moon'" name="moon" :size="12" class="moon-mark" :label="t('common.moon')" />{{ timeWithAge(sp.spy.time) }}
              </RouterLink>
            </td>
            <td v-for="id in RESOURCES" :key="id" class="num">
              <div v-for="sp in spies(row)" :key="sp.type" class="spy-line" :title="sp.spy.resTime ? t('stats.asOf', { time: dateTime(sp.spy.resTime) }) : ''">
                {{ sp.spy.res ? short(sp.spy.res[id] ?? 0) : '–' }}
              </div>
            </td>
            <td class="small muted" :title="dateTime(row?.last_battle)">{{ row?.last_battle ? ago(row.last_battle) : '' }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>

  <Section v-if="system" data-tour="browse-phalanx" class="phalanx" :title="t('browse.phalanxTitle', { g, s })" :count="system.phalanx.length" store-key="browse.phalanx" :default-open-mobile="false">
    <template #hint>
      <Hint>
        <p>{{ t('browse.phalanxHint1') }}</p>
        <p>{{ t('browse.phalanxHint2') }}</p>
      </Hint>
    </template>
    <p v-if="!system.phalanx.length" class="muted small m-0">{{ t('browse.noPhalanx') }}</p>
    <div v-for="ph in system.phalanx" :key="`${ph.s}:${ph.p}`" class="ph-row" :class="{ own: ph.own }">
      <div class="ph-who">
        <PlayerLink v-if="ph.player?.id" :id="ph.player.id" :name="ph.player.name" />
        <span v-else>{{ ph.player?.name ?? t('common.unknown') }}</span>
        <span v-if="ph.player?.ally" class="muted small"> [{{ ph.player.ally }}]</span>
        <span v-if="ph.player?.vacation" class="badge vacation" :title="STATUS_TITLE.vacation">{{ STATUS_LABEL.vacation }}</span>
        <span v-if="ph.own" class="badge" style="color: var(--accent)">{{ t('common.alliance') }}</span>
      </div>
      <a class="mono small" href="#" :title="t('browse.showSystem')" @click.prevent="s = ph.s"><Icon name="moon" :size="12" /> {{ ph.g }}:{{ ph.s }}:{{ ph.p }}</a>
      <span class="small">{{ t('player.level') }} <b>{{ ph.level }}</b></span>
      <span class="mono small" :title="t('browse.rangeTitle', { range: ph.range, distance: ph.distance })">{{ ph.g }}:{{ ph.from }} – {{ ph.g }}:{{ ph.to }}</span>
      <div class="ph-bar" :title="t('browse.range', { from: `${ph.g}:${ph.from}`, to: `${ph.g}:${ph.to}` })">
        <div v-for="(seg, i) in rangeSegments(ph)" :key="i" class="ph-range" :style="{ left: seg.left + '%', width: seg.width + '%' }" />
        <div class="ph-moon" :style="{ left: ((ph.s - 0.5) / settings.systems) * 100 + '%' }" />
        <div class="ph-here" :style="{ left: ((s - 0.5) / settings.systems) * 100 + '%' }" />
      </div>
      <span class="small" :style="{ color: freshnessColor(now - ph.time) }" :title="dateTime(ph.time)">
        {{ t('player.sourceAgo', { source: ph.source === 'spy' ? t('player.sourceSpy') : t('player.sourceEmpire'), ago: ago(ph.time) }) }}
      </span>
    </div>
  </Section>

  <GalaxyFreshness :current="{ g, s }" @select="showSystem" />
  <Contributors scope="galaxy" />

  <template v-if="mobile">
    <div class="stepper-space" />
    <div class="stepper">
      <button :aria-label="t('browse.back10')" @click="step(-10)">«</button>
      <button :aria-label="t('browse.prev')" @click="step(-1)">‹</button>
      <label class="mono">
        {{ g }}:<input v-model.number="s" type="number" inputmode="numeric" min="1" :max="settings.systems" @change="s = clamp(s, settings.systems)" />
      </label>
      <button :aria-label="t('browse.next')" @click="step(1)">›</button>
      <button :aria-label="t('browse.forward10')" @click="step(10)">»</button>
    </div>
  </template>
</template>

<style scoped>
.ph-row { display: grid; grid-template-columns: minmax(180px, 1.4fr) 90px 70px 130px minmax(120px, 1fr) 150px; align-items: center; gap: 12px; padding: 6px 8px; border-radius: 6px; }
.ph-row:nth-child(odd) { background: var(--surface-2); }
.ph-row.own { box-shadow: inset 3px 0 0 var(--accent); }
.ph-bar { position: relative; height: 8px; border-radius: 4px; background: var(--border); }
.ph-range { position: absolute; top: 0; height: 100%; border-radius: 4px; background: color-mix(in srgb, var(--info) 55%, transparent); }
.ph-moon { position: absolute; top: -2px; width: 4px; height: 12px; margin-left: -2px; border-radius: 2px; background: var(--info); }
.ph-here { position: absolute; top: -3px; width: 2px; height: 14px; margin-left: -1px; background: var(--accent); }
/* the six columns need more room than the mobile layout leaves next to the sidebar */
@media (max-width: 900px) {
  .ph-row { grid-template-columns: 1fr 1fr; }
}
.strip-mode { margin-top: 10px; }
.strip-mode .tabs button { padding: 2px 10px; }
.strip { position: relative; display: flex; align-items: flex-end; gap: 0; height: 46px; margin-top: 6px; cursor: pointer; touch-action: none; user-select: none; }
.scrub-bubble {
  position: absolute; bottom: calc(100% + 6px); transform: translateX(-50%); z-index: 5; padding: 4px 8px; white-space: nowrap; pointer-events: none;
  background: var(--surface-2); border: 1px solid var(--border-strong); border-radius: 6px; box-shadow: 0 4px 14px rgba(0, 0, 0, .4);
}
.strip-cell { position: relative; flex: 1; height: 100%; display: flex; align-items: flex-end; border-radius: 2px; }
.strip-cell:hover { background: var(--surface-2); }
.strip-cell.current { background: var(--accent-soft); outline: 1px solid var(--accent); }
.strip-cell .bar { width: 100%; border-radius: 2px 2px 0 0; }
.own-dot { position: absolute; top: 2px; left: 50%; width: 5px; height: 5px; margin-left: -2.5px; border-radius: 50%; background: var(--accent); }
.system-head { padding: 12px 16px; border-bottom: 1px solid var(--border); }
tr.own td:first-child { box-shadow: inset 3px 0 0 var(--accent); }
tr.empty td { color: var(--faint); }
.spy-line { display: block; line-height: 1.5; }
.activity { margin: 0 4px; color: var(--warn); white-space: nowrap; }
.moon-mark { color: var(--info); margin-right: 4px; }

/* mobile position cards */
.pos-list { touch-action: pan-y; }
.pos-card { display: flex; gap: 10px; padding: 10px 12px; border-bottom: 1px solid var(--border); }
.pos-card.own { box-shadow: inset 3px 0 0 var(--accent); }
.pos-card.dim .pos-body { opacity: .55; }
.pos-empty { display: flex; gap: 10px; padding: 6px 12px; border-bottom: 1px solid var(--border); }
.pos-n { width: 20px; flex-shrink: 0; text-align: right; }
.pos-body { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 6px; }
.pos-line { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; }
.pos-spy { display: block; color: var(--text); }
/* step bar above the tab bar */
.stepper-space { height: 56px; }
.stepper {
  position: fixed; left: 0; right: 0; bottom: calc(var(--tabbar-h) + env(safe-area-inset-bottom)); z-index: 25;
  display: flex; align-items: center; justify-content: center; gap: 8px; padding: 8px 12px;
  background: var(--surface); border-top: 1px solid var(--border);
}
.stepper button { min-width: 48px; min-height: 40px; font-size: 18px; }
.stepper input { width: 72px; text-align: center; }
</style>
