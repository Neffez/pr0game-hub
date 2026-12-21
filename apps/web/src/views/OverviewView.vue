<script setup lang="ts">
import type { Schema } from '../apiTypes';
import CsvButton from '../components/CsvButton.vue';
import Loading from '../components/Loading.vue';
import ActionMenu from '../components/ActionMenu.vue';
import FilterBar, { type FilterChip } from '../components/FilterBar.vue';
import Countdown from '../components/Countdown.vue';
import Icon from '../components/Icon.vue';
import PageHeader from '../components/PageHeader.vue';
import SortBar from '../components/SortBar.vue';
import SortMark from '../components/SortMark.vue';
import { RESOURCES } from '@pr0hub/core/tech';
import PlayerLink from '../components/PlayerLink.vue';
import Hint from '../components/Hint.vue';
import { computed, onMounted, ref, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { uniApi } from '../api';
import PlanetActions from '../components/PlanetActions.vue';
import StatusBadges from '../components/StatusBadges.vue';
import PointsStall from '../components/PointsStall.vue';
import OverviewSync from '../components/OverviewSync.vue';
import InactivityBadge, { type Inactivity } from '../components/InactivityBadge.vue';
import { useLoader, useMobile, useProgressive, useProtection, useSort, useStored, useUni } from '../composables';
import { useAutoTour } from '../tours';
import { nowSec, upcoming, useClock } from '../clock';
import { tables, useLiveReload } from '../live';
import { ago, dateTime, distance, fmt, fmtSigned, name, short, STATS_SHORT, STATS_TYPES, type PointsStall as PointsStallInfo } from '../format';
import { intlLocale } from '../i18n';

interface Delta {
  delta: number;
  since: number;
  partial: boolean;
}
interface Score {
  points: number;
  rank: number;
  rankChange: number | null;
  time: number;
  deltas: Record<string, Delta>;
  /** FF-Hub style: change per synced statistics update (newest first), against the update before */
  slots: ({ delta: number; from: number; to: number } | null)[];
}
interface Player {
  id: number;
  ingame_id: number | null;
  name: string;
  status: string[];
  note: string | null;
  ally_name: string | null;
  ally_tag: string | null;
  inactive_since: number | null;
  /** no points since this stat update */
  points_stall: PointsStallInfo | null;
  inactivity?: Inactivity | null;
  scores: Record<number, Score>;
  /** former names */
  aliases: string[];
}
/** A planet or moon of the overview, from the generated API types (`own`: points from the member's empire page). */
type PlanetRow = Schema<'Overview'>['planets'][number];
type Spy = NonNullable<PlanetRow['spy']>;
type Flight = NonNullable<PlanetRow['next_attack']>;
interface Row {
  key: string;
  player: Player;
  planet: PlanetRow | null;
  dist: number | null;
}

const { t } = useI18n();
/** Delta windows of the player view (server keys) */
const WINDOWS = ['prev', '6h', '12h', '18h', '24h', '48h', '7d'];
const windowLabel = (w: string) => (w === 'prev' ? t('overview.prevStand') : w === '7d' ? t('time.days', { n: 7 }) : w.replace('h', ' h'));
/**
 * Delta columns of the planet view (like FF-Hub): 6 h sections back from the newest synced statistics update.
 * A gap in the synced updates is shown in the newest section it covers, the sections in between stay empty.
 */
const PLANET_WINDOWS = ['6h', '12h', '18h', '24h'];
const slot = (p: { scores: Record<number, Score> }, w: string) => p.scores[1]?.slots?.[PLANET_WINDOWS.indexOf(w)] ?? null;
/** 6 h sections of the Δ columns (total points), newest first; null without synced updates at both ends. */
const sections = ref<({ from: number; to: number } | null)[]>([]);
const slotHeader = (w: string) => {
  const i = PLANET_WINDOWS.indexOf(w);
  const sec = sections.value[i];
  return sec ? t('overview.slotHeader', { from: dateTime(sec.from), to: dateTime(sec.to) }) : t('overview.slotHeaderMissing', { n: i + 1 });
};
const slotTitle = (sl: { from: number; to: number } | null) =>
  sl ? t('overview.slotTitle', { from: dateTime(sl.from), to: dateTime(sl.to) }) : t('overview.slotMissing');

const { uni, ctx } = useUni();
const protection = useProtection();
/** Narrow screen; there the overview can still be switched to the desktop tables (remembered per device). */
const narrow = useMobile();
const desktopView = useStored('overview.desktopView', false);
const mobile = computed(() => narrow.value && !desktopView.value);
const mode = useStored<'planets' | 'players'>('overview.mode', 'planets');
const win = useStored('overview.window', '24h');
/** Inactive players: all, hidden or only them. */
const INACTIVE = ['all', 'hide', 'only'] as const;
const FILTER_DEFAULTS = {
  text: '',
  ally: '',
  inactive: 'all' as (typeof INACTIVE)[number],
  hideVacation: true,
  hideNoob: false,
  hideStrong: false,
  minPoints: null as number | null,
  maxPoints: null as number | null,
  minDelta: null as number | null,
  deltaType: 1,
  galaxy: null as number | null,
  from: '',
  onlySpied: false,
  hidePlanets: false,
  hideMoons: false,
};
const filter = useStored('overview.filter', { ...FILTER_DEFAULTS });
// filters stored before: new fields with their defaults, the two inactive checkboxes become the three-way choice
{
  const old = filter.value as typeof FILTER_DEFAULTS & { hideInactive?: boolean; onlyInactive?: boolean };
  const inactive = old.inactive ?? (old.onlyInactive ? 'only' : old.hideInactive ? 'hide' : 'all');
  delete old.hideInactive;
  delete old.onlyInactive;
  filter.value = { ...FILTER_DEFAULTS, ...old, inactive };
}
// an alliance from the global search (also while the overview is open): its players, the other filters as they are
const route = useRoute();
const router = useRouter();
watch(
  () => route.query.ally,
  (q) => {
    const ally = typeof q === 'string' ? q.trim() : '';
    if (!ally) return;
    filter.value = { ...filter.value, ally, text: '' };
    mode.value = 'players';
    void router.replace({ query: { ...route.query, ally: undefined } });
  },
  { immediate: true },
);
// thousands of rows, replaced as a whole on every load and never changed in place: no deep reactivity (proxies)
const players = shallowRef<Player[]>([]);
const planets = shallowRef<PlanetRow[]>([]);
const coverage = shallowRef<Schema<'Overview'>['coverage']>([]);
const loading = ref(false);
// only the newest answer is applied: the live reload can overlap a slow load
const loader = useLoader(() => uniApi<Schema<'Overview'>>(uni.value, '/overview'));
const error = loader.error;
let pending = 0;

async function load() {
  loading.value = ++pending > 0;
  const res = await loader.load();
  loading.value = --pending > 0;
  if (!res) return;
  // weak/strong from the own points where the universe's noob protection is set, instead of the syncing member's view
  players.value = (res.players as Player[]).map((p) => ({ ...p, status: protection(p.status, p.scores[1]?.points) }));
  planets.value = res.planets;
  coverage.value = res.coverage;
  sections.value = res.slots ?? [];
}
onMounted(load);
// the heaviest page: waits a little longer for further syncs
useLiveReload(load, tables('player_scores', 'alliance_scores', 'galaxy_systems', 'spy_reports', 'players', 'fleets'), 3000);

const inactive = (p: Player) => p.status.includes('inactive') || p.status.includes('longinactive');
const delta = (p: Player, type: number, w = win.value) => p.scores[type]?.deltas[w];

const origin = computed<[number, number, number] | null>(() => {
  const m = filter.value.from.match(/(\d+)\D+(\d+)\D+(\d+)/);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
});

/** A cleared number input leaves '' (v-model.number), which must not count as a bound. */
const bound = (v: number | string | null) => (typeof v === 'number' && !Number.isNaN(v) ? v : null);

function playerMatches(p: Player) {
  const f = filter.value;
  const minPoints = bound(f.minPoints);
  const maxPoints = bound(f.maxPoints);
  const minDelta = bound(f.minDelta);
  const text = f.text.trim().toLowerCase();
  const ally = f.ally.trim().toLowerCase();
  if (text && !p.name.toLowerCase().includes(text) && !p.aliases.some((a) => a.toLowerCase().includes(text))) return false;
  if (ally && !`${p.ally_name ?? ''} ${p.ally_tag ?? ''}`.toLowerCase().includes(ally)) return false;
  if (f.inactive === 'hide' && inactive(p)) return false;
  if (f.inactive === 'only' && !inactive(p)) return false;
  if (f.hideVacation && p.status.includes('vacation')) return false;
  if (f.hideNoob && p.status.includes('noob')) return false;
  if (f.hideStrong && p.status.includes('strong')) return false;
  const total = p.scores[1]?.points ?? 0;
  if (minPoints != null && total < minPoints) return false;
  if (maxPoints != null && total > maxPoints) return false;
  if (minDelta != null && (delta(p, f.deltaType)?.delta ?? -Infinity) < minDelta) return false;
  return true;
}

const filteredPlayers = computed(() => players.value.filter(playerMatches));
/** The filters the CSV export knows (the others depend on the viewer or on what is shown here). */
const csvFilter = computed(() => {
  const f = filter.value;
  return {
    q: f.text.trim(), ally: f.ally.trim(), inactive: f.inactive === 'all' ? null : f.inactive, vacation: f.hideVacation ? '0' : null,
    minPoints: bound(f.minPoints), maxPoints: bound(f.maxPoints), galaxy: mode.value === 'planets' ? galaxy.value : null,
  };
});
/** The inactivity score is shown next to the name (and replaces the points stall icon, which it includes). */
const scored = (v: Inactivity | null | undefined) => !!v && !v.status && (v.level === 'inactive' || v.level === 'likely' || v.level === 'possible');

/** Galaxies of the universe; a stored galaxy filter outside of them (other universe) is ignored. */
const galaxies = computed(() => ctx.value!.universe.settings.galaxies ?? 1);
const galaxy = computed({
  get: () => {
    const g = filter.value.galaxy;
    return g != null && g >= 1 && g <= galaxies.value ? g : null;
  },
  set: (g: number | null) => (filter.value.galaxy = g),
});

/** Planet view: one row per known planet/moon, players without known planets get a single row without coordinates. */
const planetRows = computed<Row[]>(() => {
  const f = filter.value;
  const u = ctx.value!.universe.settings;
  const byPlayer = new Map<number, PlanetRow[]>();
  for (const pl of planets.value) {
    // a planet without a known owner (destroyed, not in the galaxy data) belongs to no row
    if (pl.player_id == null) continue;
    const list = byPlayer.get(pl.player_id);
    if (list) list.push(pl);
    else byPlayer.set(pl.player_id, [pl]);
  }
  const rows: Row[] = [];
  for (const player of filteredPlayers.value) {
    const list = byPlayer.get(player.id);
    if (!list) {
      if (!galaxy.value && !f.onlySpied) rows.push({ key: `p${player.id}`, player, planet: null, dist: null });
      continue;
    }
    for (const planet of list) {
      if (galaxy.value && planet.g !== galaxy.value) continue;
      if (f.onlySpied && !planet.spy) continue;
      if (f.hidePlanets && planet.type !== 'moon') continue;
      if (f.hideMoons && planet.type === 'moon') continue;
      const dist = origin.value ? distance(u, origin.value, [planet.g, planet.s, planet.p]) : null;
      rows.push({ key: `${planet.g}:${planet.s}:${planet.p}:${planet.type}`, player, planet, dist });
    }
  }
  return rows;
});

/** Planet points from the newer source: own empire page or the last spy report containing the section. */
function ptsSource(r: Row, field: 'building' | 'fleet' | 'defense') {
  const spy = r.planet?.spy;
  const own = r.planet?.own;
  const spyTime = spy?.[`${field}Time`];
  if (own && own[field] != null && (spyTime == null || own.time >= spyTime)) return { value: own[field], time: own.time, empire: true };
  if (spy?.[field] != null) return { value: spy[field]!, time: spyTime, empire: false };
  return null;
}
/** Value and tooltip; sorting only needs the value (`ptsSource`). */
function pts(r: Row, field: 'building' | 'fleet' | 'defense') {
  const src = ptsSource(r, field);
  return src
    ? { value: src.value, title: t(src.empire ? 'overview.fromEmpire' : 'overview.fromSpy', { time: dateTime(src.time) }) }
    : { value: null, title: '' };
}

// Flights in progress replace the time of the last report until they arrive; the list changes only when one arrives.
const flightList = computed(() => planets.value.flatMap((pl) => [pl.next_attack, pl.next_spy].filter((f): f is Flight => f != null)));
const flying = upcoming(flightList, (f) => f.arrival, useClock());
const flyingSet = computed(() => new Set(flying.value));
const flight = (r: Row, kind: 'attack' | 'spy') => {
  const f = r.planet?.[kind === 'attack' ? 'next_attack' : 'next_spy'];
  return f && flyingSet.value.has(f) ? f : null;
};
const flightTitle = (f: Flight) => t('overview.flightTitle', { members: f.members.join(', '), time: dateTime(f.arrival) });

const resOf = (r: Row, id: number) => r.planet?.spy?.res?.[id] ?? null;
const resSum = (r: Row) => (r.planet?.spy?.res ? RESOURCES.reduce<number>((s, id) => s + (resOf(r, id) ?? 0), 0) : null);

const planetSort = useSort(
  planetRows,
  (r, key) => {
    const [kind, arg] = key.split(':');
    const spy = r.planet?.spy;
    switch (kind) {
      case 'name':
        return r.player.name.toLowerCase();
      case 'ally':
        return (r.player.ally_tag ?? r.player.ally_name ?? '').toLowerCase() || null;
      case 'coords':
        return r.planet ? -(r.planet.g * 1e6 + r.planet.s * 100 + r.planet.p + (r.planet.type === 'moon' ? 0.5 : 0)) : null;
      case 'dist':
        return r.dist == null ? null : -r.dist;
      case 'p':
        return r.player.scores[Number(arg)]?.points ?? null;
      case 'd':
        return slot(r.player, arg)?.delta ?? null;
      case 'building':
      case 'fleet':
      case 'defense':
        return ptsSource(r, kind)?.value ?? null;
      case 'battle':
        return flight(r, 'attack')?.arrival ?? r.planet?.last_battle ?? null;
      case 'spy':
        return flight(r, 'spy')?.arrival ?? spy?.time ?? null;
      case 'res':
        return arg ? resOf(r, Number(arg)) : resSum(r);
    }
    return null;
  },
  'p:1',
);
// coordinates in "distance from" sort the planets by distance, nearest first; cleared, back to the points
watch(
  () => origin.value?.join(':') ?? null,
  (from) => {
    if (from) {
      planetSort.key.value = 'dist';
      planetSort.descending.value = true;
    } else if (planetSort.key.value === 'dist') {
      planetSort.key.value = 'p:1';
      planetSort.descending.value = true;
    }
  },
  { immediate: true },
);

const playerSort = useSort(
  filteredPlayers,
  (r, key) => {
    const [kind, arg] = key.split(':');
    if (kind === 'name') return r.name.toLowerCase();
    if (kind === 'ally') return (r.ally_tag ?? r.ally_name ?? '').toLowerCase() || null;
    if (kind === 'p') return r.scores[Number(arg)]?.points ?? null;
    if (kind === 'd') return delta(r, Number(arg))?.delta ?? null;
    if (kind === 'rank') return r.scores[1] ? -r.scores[1].rank : null;
    return null;
  },
  'p:1',
);

/** Long lists render in steps while scrolling (sorting and filtering then only touch the rendered rows). */
// start over when sorting or filters change, not when live data arrives
const listState = () => [mode.value, win.value, JSON.stringify(filter.value)];
const { shown: planetsShown, more: planetsMore, sentinel: planetSentinel } = useProgressive(planetSort.sorted, 150, () => [
  planetSort.key.value, planetSort.descending.value, ...listState(),
]);
const { shown: playersShown, more: playersMore, sentinel: playerSentinel } = useProgressive(playerSort.sorted, 150, () => [
  playerSort.key.value, playerSort.descending.value, ...listState(),
]);

/** Delta colour: intensity relative to the player's points; partial deltas (too little history) are italic. */
function deltaStyle(points: number | undefined, d: Delta | undefined) {
  if (!d || d.delta === 0) return {};
  const rel = Math.min(1, Math.abs(d.delta) / Math.max(1, points ?? 1) / 0.05);
  const alpha = 0.35 + rel * 0.65;
  return { color: `color-mix(in srgb, var(${d.delta > 0 ? '--pos' : '--neg'}) ${Math.round(alpha * 100)}%, transparent)`, fontStyle: d.partial ? 'italic' : undefined };
}
const deltaTitle = (d: Delta | undefined, w: string) =>
  d ? (d.partial ? t('overview.deltaPartial', { window: windowLabel(w) }) : '') + t('overview.since', { time: dateTime(d.since) }) : t('overview.noOlderStats');

const gameUrl = computed(() => ctx.value?.universe.settings.gameUrl?.replace(/\/?$/, '/') ?? '');
const hasGameUrl = computed(() => !!ctx.value?.universe.settings.gameUrl);
const galaxyLink = (pl: PlanetRow) => `${gameUrl.value}game.php?page=galaxy&galaxy=${pl.g}&system=${pl.s}`;
const spyLink = (pl: PlanetRow) => ({ path: `/${uni.value}/spy`, query: { c: `${pl.g}:${pl.s}:${pl.p}`, type: pl.type } });
const age = (epoch: number | undefined) => (epoch ? t('stats.asOf', { time: dateTime(epoch) }) : '');
const num = (n: number | null | undefined) => (n == null ? '' : fmt(n));
const shortOrEmpty = (n: number | null | undefined) => (n == null ? '' : short(n));

// ---------------------------------------------------------------- mobile list
/** Signed short number for the narrow mobile columns. */
const shortSigned = (n: number) => (n > 0 ? '+' : '') + short(n);
interface Metric<T> {
  key: string;
  label: string;
  cell: (r: T) => { text: string; title?: string; style?: Record<string, string | undefined> };
}
/** Values of a planet row as label/value pairs (mobile list); keys match the planet sort keys. */
const planetMetrics = computed<Metric<Row>[]>(() => [
  ...(origin.value ? [{ key: 'dist', label: t('overview.dist'), cell: (r: Row) => ({ text: num(r.dist) }) }] : []),
  { key: 'p:1', label: t('expeditions.points'), cell: (r) => ({ text: shortOrEmpty(r.player.scores[1]?.points) }) },
  ...PLANET_WINDOWS.map((w) => ({
    key: 'd:' + w,
    label: 'Δ' + w,
    cell: (r: Row) => {
      const sl = slot(r.player, w);
      return { text: sl ? shortSigned(sl.delta) : '', title: slotTitle(sl), style: deltaStyle(r.player.scores[1]?.points, sl ? { ...sl, since: 0, partial: false } : undefined) };
    },
  })),
  { key: 'building', label: t('stats.col.4'), cell: (r) => ({ text: shortOrEmpty(pts(r, 'building').value), title: pts(r, 'building').title }) },
  { key: 'p:3', label: t('stats.col.3'), cell: (r) => ({ text: shortOrEmpty(r.player.scores[3]?.points) }) },
  { key: 'fleet', label: t('stats.col.2'), cell: (r) => ({ text: shortOrEmpty(pts(r, 'fleet').value), title: pts(r, 'fleet').title }) },
  { key: 'defense', label: t('stats.col.5'), cell: (r) => ({ text: shortOrEmpty(pts(r, 'defense').value), title: pts(r, 'defense').title }) },
  { key: 'battle', label: t('overview.battle'), cell: (r) => ({ text: r.planet?.last_battle ? ago(r.planet.last_battle) : '' }) },
  { key: 'spy', label: t('player.sourceSpyShort'), cell: (r) => ({ text: r.planet?.spy ? ago(r.planet.spy.time) : '' }) },
  ...RESOURCES.map((id) => ({ key: 'res:' + id, label: t(`overview.resShort.${id}`), cell: (r: Row) => ({ text: shortOrEmpty(resOf(r, id)) }) })),
  { key: 'res', label: 'Σ', cell: (r) => ({ text: shortOrEmpty(resSum(r)) }) },
]);
/** Sort options of the mobile planet list (no clickable column headers there). */
const planetSortOptions = computed(() => [
  ...planetMetrics.value.map((m) => ({ key: m.key, label: m.key.startsWith('res:') ? `${t('player.sourceSpyShort')} ${name(Number(m.key.slice(4)))}` : m.key === 'res' ? t('overview.resSum') : m.label })),
  { key: 'name', label: t('common.player') },
  { key: 'ally', label: t('overview.ally') },
  { key: 'coords', label: t('common.coords') },
]);
/** Always on the second line of a planet entry, plus the metric the list is sorted by. */
const PLANET_CHIPS = ['p:1', 'd:6h', 'spy', 'res'];
const planetChips = computed(() => {
  const keys = planetMetrics.value.some((m) => m.key === planetSort.key.value) && !PLANET_CHIPS.includes(planetSort.key.value) ? [planetSort.key.value, ...PLANET_CHIPS] : PLANET_CHIPS;
  return keys.map((k) => planetMetrics.value.find((m) => m.key === k)!).filter(Boolean);
});
const playerSortOptions = computed(() => [
  { key: 'rank', label: t('stats.rank') },
  { key: 'name', label: t('common.player') },
  { key: 'ally', label: t('common.alliance') },
  ...[1, 4, 3, 2, 5].flatMap((type) => [
    { key: 'p:' + type, label: STATS_TYPES[type] },
    { key: 'd:' + type, label: `Δ ${STATS_TYPES[type]}` },
  ]),
]);
const expanded = ref(new Set<string>());
const toggle = (key: string) => (expanded.value.has(key) ? expanded.value.delete(key) : expanded.value.add(key));
/** Filters differing from the defaults, as removable chips (the name search stays in its field). */
const chips = computed<FilterChip[]>(() => {
  const f = filter.value;
  const out: FilterChip[] = [];
  const add = (key: keyof typeof FILTER_DEFAULTS, label: string) => out.push({ key, label, clear: () => ((filter.value as Record<string, unknown>)[key] = FILTER_DEFAULTS[key]) });
  if (f.ally.trim()) add('ally', `${t('common.alliance')}: ${f.ally.trim()}`);
  if (f.inactive !== 'all') add('inactive', t(`overview.inactiveChip.${f.inactive}`));
  if (!f.hideVacation) add('hideVacation', t('overview.vacationShown'));
  if (f.hideNoob) add('hideNoob', t('overview.hideNoob'));
  if (f.hideStrong) add('hideStrong', t('overview.hideStrong'));
  if (bound(f.minPoints) != null) add('minPoints', `${t('expeditions.points')} ≥ ${fmt(f.minPoints!)}`);
  if (bound(f.maxPoints) != null) add('maxPoints', `${t('expeditions.points')} ≤ ${fmt(f.maxPoints!)}`);
  if (bound(f.minDelta) != null) add('minDelta', `Δ ${STATS_TYPES[f.deltaType]} ≥ ${fmt(f.minDelta!)}`);
  if (mode.value === 'planets') {
    if (galaxy.value) add('galaxy', `${t('nav.galaxy')} ${galaxy.value}`);
    if (origin.value) add('from', `${t('overview.dist')} ${f.from.trim()}`);
    if (f.onlySpied) add('onlySpied', t('overview.onlySpied'));
    if (f.hidePlanets) add('hidePlanets', t('overview.hidePlanets'));
    if (f.hideMoons) add('hideMoons', t('overview.hideMoons'));
  }
  return out;
});
/** Back to the defaults; the name search and the Δ category stay. */
const resetFilters = () => (filter.value = { ...FILTER_DEFAULTS, text: filter.value.text, deltaType: filter.value.deltaType });

/** Former name matching the name filter (the player is listed because of it). */
function matchedAlias(p: Player) {
  const text = filter.value.text.trim().toLowerCase();
  if (!text || p.name.toLowerCase().includes(text)) return null;
  return p.aliases.find((a) => a.toLowerCase().includes(text)) ?? null;
}

/** Recently inactive players are interesting raid targets (FF-Hub shows hours < 48). */
const freshInactive = (p: Player) => {
  if (!p.inactive_since || !inactive(p)) return null;
  const h = Math.floor((nowSec() - p.inactive_since) / 3600);
  return h < 48 ? h : null;
};

const latest = computed(() => {
  const by: Record<number, { time: number; rows: number; max: number }> = {};
  for (const c of coverage.value) {
    const cur = by[c.type];
    if (!cur || c.stat_time > cur.time) by[c.type] = { time: c.stat_time, rows: c.rows, max: c.max_rank ?? 0 };
    else if (c.stat_time === cur.time) {
      cur.rows += c.rows;
      cur.max = Math.max(cur.max, c.max_rank ?? 0);
    }
  }
  return by;
});
/** Newest stats time over all categories; older categories are highlighted (not pasted again yet). */
const newestStat = computed(() => Math.max(0, ...Object.values(latest.value).map((l) => l.time)));
const outdated = (type: number) => !!latest.value[type] && latest.value[type].time < newestStat.value - 900;
/**
 * Categories that are older than the newest stand or missing (shown as warnings next to the compact line). The planet
 * view only needs the total points (points and Δ columns), the player view shows the Δ of every category.
 */
const staleTypes = computed(() =>
  newestStat.value ? (mode.value === 'planets' ? [1] : [1, 2, 3, 4, 5]).filter((type) => !latest.value[type] || outdated(type)) : [],
);
/** "12:00" today, otherwise date and time */
const time = (epoch: number) =>
  new Date(epoch * 1000).toDateString() === new Date().toDateString()
    ? new Date(epoch * 1000).toLocaleTimeString(intlLocale(), { hour: '2-digit', hourCycle: 'h23', minute: '2-digit' })
    : dateTime(epoch);

/** How far back the total points history reaches (oldest reference over all players). */
useAutoTour('overview', () => !loading.value && players.value.length > 0);

const history = computed(() => {
  let oldest: number | null = null;
  for (const p of players.value) for (const d of Object.values(p.scores[1]?.deltas ?? {})) if (oldest == null || d.since < oldest) oldest = d.since;
  return oldest;
});
</script>

<template>
  <PageHeader :title="t('nav.overview')" tour="overview" sync>
    <template #hint>
      <Hint>
        <template v-if="mode === 'planets'">
          <p>{{ t('overview.hint1') }}</p>
          <p>{{ t('overview.hint2') }}</p>
          <p>{{ t('overview.hint3') }}</p>
          <p>{{ t('overview.hint4') }}</p>
          <p>{{ t('overview.hint5') }}</p>
        </template>
        <template v-else>
          <p>{{ t('overview.hint6') }}</p>
          <p>{{ t('overview.hint2') }}</p>
          <p>{{ t('overview.hint5') }}</p>
        </template>
      </Hint>
      <Hint v-if="players.length && !history" warn>{{ t('overview.needTwoStands') }}</Hint>
    </template>
    <CsvButton :dataset="mode === 'players' ? 'players' : 'planets'" :filter="csvFilter" />
    <ActionMenu
      v-if="narrow"
      :items="[{ label: desktopView ? t('overview.layoutMobile') : t('overview.layoutDesktop'), hint: t('overview.layoutTitle'), onClick: () => (desktopView = !desktopView) }]"
    />
  </PageHeader>

  <OverviewSync data-tour="overview-sync" />

  <FilterBar data-tour="overview-filter" store-key="overview" :chips="chips" @reset="resetFilters">
    <template #toolbar>
      <div class="seg">
        <button data-tour="overview-planets" :class="{ active: mode === 'planets' }" @click="mode = 'planets'">{{ t('player.planets') }}</button>
        <button data-tour="overview-players" :class="{ active: mode === 'players' }" @click="mode = 'players'">{{ t('stats.players') }}</button>
      </div>
      <input v-model="filter.text" data-tour="overview-search" type="search" class="search" :placeholder="t('overview.searchPlayer')" :aria-label="t('overview.searchPlayer')" />
    </template>
    <template #end>
      <label v-if="mode === 'players'" class="window">
        {{ t('overview.deltaWindow') }}
        <select v-model="win">
          <option v-for="w in WINDOWS" :key="w" :value="w">{{ windowLabel(w) }}</option>
        </select>
      </label>
      <span class="grow" />
      <span class="muted small count">
        <template v-if="mode === 'planets'">{{ t('overview.rows', { n: planetSort.sorted.value.length }) }} · </template>{{ t('overview.playerCount', { n: filteredPlayers.length, total: players.length }) }}
      </span>
    </template>

    <div class="filter-group">
      <span class="filter-title">{{ t('common.player') }}</span>
      <div class="field">
        <span class="lbl">{{ t('common.alliance') }}</span>
        <input v-model="filter.ally" :placeholder="t('overview.allyPlaceholder')" />
      </div>
      <div class="field">
        <span class="lbl">{{ t('overview.inactive') }}</span>
        <div class="seg">
          <button v-for="v in INACTIVE" :key="v" :class="{ active: filter.inactive === v }" @click="filter.inactive = v">{{ t(`overview.inactiveMode.${v}`) }}</button>
        </div>
      </div>
      <label class="check"><input v-model="filter.hideVacation" type="checkbox" /> {{ t('overview.hideVacation') }}</label>
      <label class="check"><input v-model="filter.hideNoob" type="checkbox" /> {{ t('overview.hideNoob') }}</label>
      <label class="check"><input v-model="filter.hideStrong" type="checkbox" /> {{ t('overview.hideStrong') }}</label>
    </div>
    <div class="filter-group">
      <span class="filter-title">{{ t('expeditions.points') }}</span>
      <div class="field range">
        <input v-model.number="filter.minPoints" type="number" min="0" placeholder="min" :aria-label="t('overview.minPoints')" />
        <span class="faint">–</span>
        <input v-model.number="filter.maxPoints" type="number" min="0" placeholder="max" :aria-label="t('overview.maxPoints')" />
      </div>
    </div>
    <div class="filter-group">
      <span class="filter-title">{{ t('overview.growth') }}</span>
      <div class="field">
        <span class="lbl">{{ t('overview.growthType') }}</span>
        <select v-model.number="filter.deltaType">
          <option v-for="(l, type) in STATS_TYPES" :key="type" :value="Number(type)">{{ l }}</option>
        </select>
      </div>
      <div v-if="mode === 'planets'" class="field">
        <span class="lbl">{{ t('overview.deltaWindow') }}</span>
        <select v-model="win">
          <option v-for="w in WINDOWS" :key="w" :value="w">{{ windowLabel(w) }}</option>
        </select>
      </div>
      <div class="field">
        <span class="lbl">{{ t('overview.atLeast') }}</span>
        <input v-model.number="filter.minDelta" type="number" />
      </div>
    </div>
    <div v-if="mode === 'planets'" class="filter-group">
      <span class="filter-title">{{ t('player.planets') }}</span>
      <div v-if="galaxies > 1" class="field">
        <span class="lbl">{{ t('nav.galaxy') }}</span>
        <select v-model="galaxy">
          <option :value="null">{{ t('common.all') }}</option>
          <option v-for="g in galaxies" :key="g" :value="g">{{ g }}</option>
        </select>
      </div>
      <div class="field">
        <span class="lbl">{{ t('overview.distanceFrom') }}</span>
        <input v-model="filter.from" class="mono" placeholder="1:100:8" size="10" />
      </div>
      <label class="check"><input v-model="filter.onlySpied" type="checkbox" /> {{ t('overview.onlySpied') }}</label>
      <label class="check"><input v-model="filter.hidePlanets" type="checkbox" /> {{ t('overview.hidePlanets') }}</label>
      <label class="check"><input v-model="filter.hideMoons" type="checkbox" /> {{ t('overview.hideMoons') }}</label>
    </div>

    <template #status>
      <div class="row small muted status">
        <span>
          {{ t('nav.stats') }} <b v-if="newestStat">{{ time(newestStat) }}</b><span v-else class="warn">{{ t('overview.missing') }}</span>
          <template v-if="history"> · {{ t('overview.historySince', { time: dateTime(history) }) }}</template>
        </span>
        <Hint>
          <table class="cov">
            <tr v-for="type in [1, 2, 3, 4, 5]" :key="type">
              <td>{{ STATS_TYPES[type] }}</td>
              <template v-if="latest[type]">
                <td :class="{ warn: outdated(type) }">{{ dateTime(latest[type].time) }}</td>
                <td>{{ t('overview.coveragePlayers', { n: latest[type].rows }) }}</td>
                <td>{{ t('overview.coverageRank', { n: latest[type].max }) }}</td>
              </template>
              <td v-else colspan="3" class="warn">{{ t('overview.missing') }}</td>
            </tr>
          </table>
          <p>{{ t('overview.coverageHint1') }}</p>
          <p>{{ t('overview.coverageHint2') }}</p>
        </Hint>
        <span
          v-for="type in staleTypes"
          :key="type"
          class="warn"
          :title="latest[type] ? t('overview.staleTitle', { time: dateTime(latest[type].time), newest: dateTime(newestStat) }) : t('overview.notPasted')"
        >
          <Icon name="warning" :size="12" /> {{ STATS_TYPES[type] }} {{ latest[type] ? t('overview.older', { time: time(latest[type].time) }) : t('overview.missing') }}
        </span>
      </div>
    </template>
  </FilterBar>

  <div v-if="error" class="error">{{ error }}</div>
  <Loading v-else-if="loading && !players.length" :lines="6" />
  <div v-else-if="!loading && !players.length" class="card muted">
    <i18n-t keypath="overview.empty">
      <template #sync><RouterLink :to="`/${uni}/paste`">{{ t('nav.sync') }}</RouterLink></template>
    </i18n-t>
  </div>

  <!-- Mobile: two-line list with sort selection, tap the values to see all of them -->
  <template v-else-if="mobile">
    <SortBar
      v-if="mode === 'planets'"
      v-model:desc="planetSort.descending.value"
      :sort-key="planetSort.key.value"
      :options="planetSortOptions"
      @sort="planetSort.sortBy"
    />
    <SortBar v-else v-model:desc="playerSort.descending.value" :sort-key="playerSort.key.value" :options="playerSortOptions" @sort="playerSort.sortBy" />

    <div v-if="mode === 'planets'" class="m-list" data-tour="overview-list">
      <div v-for="(r, i) in planetsShown" :key="r.key" class="m-item" :class="{ dim: r.player.status.includes('vacation'), moon: r.planet?.type === 'moon' }">
        <div class="m-line">
          <span class="faint small">{{ i + 1 }}</span>
          <span v-if="freshInactive(r.player) != null" class="badge" style="color: var(--neg)" :title="t('overview.inactiveSince')">{{ freshInactive(r.player) }}h</span>
          <PlayerLink :id="r.player.id" :name="r.player.name" />
          <span v-if="matchedAlias(r.player)" class="faint small">({{ t('player.aliases', { names: matchedAlias(r.player) }) }})</span>
          <StatusBadges :status="r.player.status" />
          <InactivityBadge :value="r.player.inactivity" chip hide-flagged /><PointsStall v-if="!scored(r.player.inactivity)" :stall="r.player.points_stall" :status="r.player.status" icon />
          <Icon v-if="r.player.note" name="edit" :size="12" class="faint" :label="r.player.note" />
          <span v-if="r.player.ally_tag ?? r.player.ally_name" class="muted small">[{{ r.player.ally_tag ?? r.player.ally_name }}]</span>
          <span class="grow" />
          <template v-if="r.planet">
            <span class="mono small">
              <a v-if="hasGameUrl" :href="galaxyLink(r.planet)" target="_blank" rel="noopener">{{ r.planet.g }}:{{ r.planet.s }}:{{ r.planet.p }}</a>
              <template v-else>{{ r.planet.g }}:{{ r.planet.s }}:{{ r.planet.p }}</template>
            </span>
            <span v-if="r.planet.type === 'moon'" class="moon-tag m-0"><Icon name="moon" :size="12" :label="t('common.moon')" /></span>
            <span data-tour="overview-actions"><PlanetActions :g="r.planet.g" :s="r.planet.s" :p="r.planet.p" :type="r.planet.type" :from="origin" /></span>
          </template>
          <span v-else class="faint small" :title="t('overview.noPlanets')">–</span>
        </div>
        <button class="m-chips" :aria-expanded="expanded.has(r.key)" :title="t('overview.details')" @click="toggle(r.key)">
          <span v-for="m in planetChips" :key="m.key" class="m-chip" :class="{ sorted: m.key === planetSort.key.value }">
            <span class="faint">{{ m.label }}</span>&#32;<Countdown
              v-if="(m.key === 'battle' || m.key === 'spy') && flight(r, m.key === 'battle' ? 'attack' : 'spy')" class="flight" :to="flight(r, m.key === 'battle' ? 'attack' : 'spy')!.arrival" />
            <span v-else :style="m.cell(r).style">{{ m.cell(r).text || '–' }}</span>
          </span>
          <Icon :name="expanded.has(r.key) ? 'chevronDown' : 'chevronRight'" :size="14" class="m-toggle faint" />
        </button>
        <div v-if="expanded.has(r.key)" class="m-grid small">
          <div v-for="m in planetMetrics" :key="m.key" :class="{ sorted: m.key === planetSort.key.value }">
            <span class="faint">{{ m.label }}</span>
            <Countdown v-if="m.key === 'battle' && flight(r, 'attack')" class="flight" :to="flight(r, 'attack')!.arrival" :title="flightTitle(flight(r, 'attack')!)" />
            <Countdown v-else-if="m.key === 'spy' && flight(r, 'spy')" class="flight" :to="flight(r, 'spy')!.arrival" :title="flightTitle(flight(r, 'spy')!)" />
            <RouterLink v-else-if="m.key === 'spy' && r.planet?.spy" :to="spyLink(r.planet)">{{ m.cell(r).text }}</RouterLink>
            <span v-else :style="m.cell(r).style" :title="m.cell(r).title">{{ m.cell(r).text || '–' }}</span>
          </div>
          <div v-if="r.planet?.name"><span class="faint">{{ t('common.planet') }}</span> <span>{{ r.planet.name }}</span></div>
        </div>
      </div>
    </div>
    <div v-if="mode === 'planets' && planetsMore" ref="planetSentinel" class="list-end" />

    <div v-else class="m-list" data-tour="overview-list">
      <div v-for="r in playersShown" :key="r.id" class="m-item" :class="{ dim: r.status.includes('vacation') }">
        <div class="m-line">
          <span class="small muted">
            #{{ r.scores[1]?.rank ?? '–' }}
            <span v-if="r.scores[1]?.rankChange" :class="r.scores[1].rankChange > 0 ? 'pos' : 'neg'"><Icon :name="r.scores[1].rankChange > 0 ? 'rankUp' : 'rankDown'" :size="10" />{{ Math.abs(r.scores[1].rankChange) }}</span>
          </span>
          <span v-if="freshInactive(r) != null" class="badge" style="color: var(--neg)" :title="t('overview.inactiveSince')">{{ freshInactive(r) }}h</span>
          <PlayerLink :id="r.id" :name="r.name" />
          <span v-if="matchedAlias(r)" class="faint small">({{ t('player.aliases', { names: matchedAlias(r) }) }})</span>
          <StatusBadges :status="r.status" />
          <InactivityBadge :value="r.inactivity" chip hide-flagged /><PointsStall v-if="!scored(r.inactivity)" :stall="r.points_stall" :status="r.status" icon />
          <Icon v-if="r.note" name="edit" :size="12" class="faint" :label="r.note" />
          <span class="grow" />
          <span class="muted small">{{ r.ally_tag ?? r.ally_name ?? '' }}</span>
        </div>
        <div class="m-cats small">
          <div v-for="type in [1, 4, 3, 2, 5]" :key="type" :class="{ sorted: playerSort.key.value === 'p:' + type || playerSort.key.value === 'd:' + type }">
            <span class="faint">{{ STATS_SHORT[type] }}</span>
            <span>{{ short(r.scores[type]?.points) }}</span>
            <span :style="deltaStyle(r.scores[type]?.points, delta(r, type))">{{ delta(r, type)?.delta ? shortSigned(delta(r, type)!.delta) : '' }}</span>
          </div>
        </div>
      </div>
    </div>
    <div v-if="mode !== 'planets' && playersMore" ref="playerSentinel" class="list-end" />
  </template>

  <!-- Planet view (like the FF-Hub overview) -->
  <div v-else-if="mode === 'planets'" class="table-wrap" data-tour="overview-list">
    <table class="data">
      <thead>
        <tr>
          <th class="num">#</th>
          <th class="sortable" @click="planetSort.sortBy('ally')">{{ t('overview.ally') }}<SortMark :dir="planetSort.direction('ally')" /></th>
          <th class="sortable" @click="planetSort.sortBy('name')">{{ t('common.player') }}<SortMark :dir="planetSort.direction('name')" /></th>
          <th class="sortable" @click="planetSort.sortBy('coords')">{{ t('common.coords') }}<SortMark :dir="planetSort.direction('coords')" /></th>
          <th />
          <th v-if="origin" class="sortable num" @click="planetSort.sortBy('dist')">{{ t('overview.dist') }}<SortMark :dir="planetSort.direction('dist')" /></th>
          <th class="sortable num" :title="STATS_TYPES[1]" @click="planetSort.sortBy('p:1')">{{ t('expeditions.points') }}<SortMark :dir="planetSort.direction('p:1')" /></th>
          <th v-for="w in PLANET_WINDOWS" :key="w" class="sortable num" :title="slotHeader(w)" @click="planetSort.sortBy('d:' + w)">
            Δ{{ w }}<SortMark :dir="planetSort.direction('d:' + w)" />
          </th>
          <th class="sortable num" :title="t('overview.buildingTitle')" @click="planetSort.sortBy('building')">{{ t('stats.col.4') }}<SortMark :dir="planetSort.direction('building')" /></th>
          <th class="sortable num" :title="t('overview.researchTitle')" @click="planetSort.sortBy('p:3')">{{ t('stats.col.3') }}<SortMark :dir="planetSort.direction('p:3')" /></th>
          <th class="sortable num" :title="t('overview.fleetTitle')" @click="planetSort.sortBy('fleet')">{{ t('stats.col.2') }}<SortMark :dir="planetSort.direction('fleet')" /></th>
          <th class="sortable num" :title="t('overview.defenseTitle')" @click="planetSort.sortBy('defense')">{{ t('stats.col.5') }}<SortMark :dir="planetSort.direction('defense')" /></th>
          <th class="sortable" :title="t('overview.battleTitle')" @click="planetSort.sortBy('battle')">{{ t('overview.battle') }}<SortMark :dir="planetSort.direction('battle')" /></th>
          <th class="sortable" :title="t('overview.spyTitle')" @click="planetSort.sortBy('spy')">{{ t('player.sourceSpyShort') }}<SortMark :dir="planetSort.direction('spy')" /></th>
          <th class="sortable num" :title="t('overview.resTitle', { res: name(901) })" @click="planetSort.sortBy('res:901')">{{ t('overview.resShort.901') }}<SortMark :dir="planetSort.direction('res:901')" /></th>
          <th class="sortable num" :title="t('overview.resTitle', { res: name(902) })" @click="planetSort.sortBy('res:902')">{{ t('overview.resShort.902') }}<SortMark :dir="planetSort.direction('res:902')" /></th>
          <th class="sortable num" :title="t('overview.resTitle', { res: name(903) })" @click="planetSort.sortBy('res:903')">{{ t('overview.resShort.903') }}<SortMark :dir="planetSort.direction('res:903')" /></th>
          <th class="sortable num" :title="t('overview.resSum')" @click="planetSort.sortBy('res')">Σ<SortMark :dir="planetSort.direction('res')" /></th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(r, i) in planetsShown" :key="r.key" :class="{ dim: r.player.status.includes('vacation'), moon: r.planet?.type === 'moon' }">
          <td class="num faint">{{ i + 1 }}</td>
          <td class="muted" style="max-width: 120px; overflow: hidden; text-overflow: ellipsis" :title="r.player.ally_name ?? ''">{{ r.player.ally_tag ?? r.player.ally_name ?? '' }}</td>
          <td>
            <span v-if="freshInactive(r.player) != null" class="badge" style="color: var(--neg)" :title="t('overview.inactiveSince')">{{ freshInactive(r.player) }}h</span>
            <PlayerLink :id="r.player.id" :name="r.player.name" />
            <span v-if="matchedAlias(r.player)" class="faint small"> ({{ t('player.aliases', { names: matchedAlias(r.player) }) }})</span>
            <StatusBadges :status="r.player.status" />
            <InactivityBadge :value="r.player.inactivity" chip hide-flagged /><PointsStall v-if="!scored(r.player.inactivity)" :stall="r.player.points_stall" :status="r.player.status" icon />
             <Icon v-if="r.player.note" name="edit" :size="12" class="faint" :label="r.player.note" />
          </td>
          <td class="mono small">
            <template v-if="r.planet">
              <a v-if="hasGameUrl" :href="galaxyLink(r.planet)" target="_blank" rel="noopener" :title="r.planet.name ?? ''">{{ r.planet.g }}:{{ r.planet.s }}:{{ r.planet.p }}</a>
              <span v-else :title="r.planet.name ?? ''">{{ r.planet.g }}:{{ r.planet.s }}:{{ r.planet.p }}</span>
              <span v-if="r.planet.type === 'moon'" class="moon-tag" style="margin: 0 0 0 4px"><Icon name="moon" :size="12" :label="t('common.moon')" /></span>
            </template>
            <span v-else class="faint" :title="t('overview.noPlanets')">–</span>
          </td>
          <td><span v-if="r.planet" data-tour="overview-actions"><PlanetActions :g="r.planet.g" :s="r.planet.s" :p="r.planet.p" :type="r.planet.type" :from="origin" /></span></td>
          <td v-if="origin" class="num">{{ num(r.dist) }}</td>
          <td class="num" :title="r.player.scores[1] ? `${t('stats.rank')} ${r.player.scores[1].rank} · ${t('stats.asOf', { time: dateTime(r.player.scores[1].time) })}` : ''">
            {{ shortOrEmpty(r.player.scores[1]?.points) }}
          </td>
          <td
            v-for="w in PLANET_WINDOWS"
            :key="w"
            class="num"
            :style="deltaStyle(r.player.scores[1]?.points, slot(r.player, w) ? { ...slot(r.player, w)!, since: 0, partial: false } : undefined)"
            :title="slotTitle(slot(r.player, w))"
          >
            {{ slot(r.player, w) ? fmtSigned(slot(r.player, w)!.delta) : '' }}
          </td>
          <td class="num" :title="`${t('overview.playerTotal', { n: fmt(r.player.scores[4]?.points) })} · ${pts(r, 'building').title}`">{{ num(pts(r, 'building').value) }}</td>
          <td class="num">{{ num(r.player.scores[3]?.points) }}</td>
          <td class="num" :title="`${t('overview.playerTotal', { n: fmt(r.player.scores[2]?.points) })} · ${pts(r, 'fleet').title}`">{{ num(pts(r, 'fleet').value) }}</td>
          <td class="num" :title="`${t('overview.playerTotal', { n: fmt(r.player.scores[5]?.points) })} · ${pts(r, 'defense').title}`">{{ num(pts(r, 'defense').value) }}</td>
          <td v-if="flight(r, 'attack')" class="small"><Countdown class="flight" :to="flight(r, 'attack')!.arrival" :title="flightTitle(flight(r, 'attack')!)" /></td>
          <td v-else class="small muted" :title="dateTime(r.planet?.last_battle)">{{ r.planet?.last_battle ? ago(r.planet.last_battle) : '' }}</td>
          <td class="small">
            <Countdown v-if="flight(r, 'spy')" class="flight" :to="flight(r, 'spy')!.arrival" :title="flightTitle(flight(r, 'spy')!)" />
            <RouterLink v-else-if="r.planet?.spy" :to="spyLink(r.planet)" :title="`${t('spy.reports', r.planet.spy.count)} · ${dateTime(r.planet.spy.time)}`">{{ ago(r.planet.spy.time) }}</RouterLink>
          </td>
          <td class="num" :title="age(r.planet?.spy?.resTime)">{{ shortOrEmpty(resOf(r, 901)) }}</td>
          <td class="num" :title="age(r.planet?.spy?.resTime)">{{ shortOrEmpty(resOf(r, 902)) }}</td>
          <td class="num" :title="age(r.planet?.spy?.resTime)">{{ shortOrEmpty(resOf(r, 903)) }}</td>
          <td class="num" :title="resSum(r) == null ? '' : t('overview.cargoHalf', { small: Math.ceil(resSum(r)! / 2 / 5000), large: Math.ceil(resSum(r)! / 2 / 25000) })">
            {{ shortOrEmpty(resSum(r)) }}
          </td>
        </tr>
      </tbody>
    </table>
    <div v-if="planetsMore" ref="planetSentinel" class="list-end" />
  </div>

  <!-- Player view: all categories with the selected window -->
  <div v-else class="table-wrap" data-tour="overview-list">
    <table class="data">
      <thead>
        <tr>
          <th class="sortable num" @click="playerSort.sortBy('rank')">#<SortMark :dir="playerSort.direction('rank')" /></th>
          <th class="sortable" @click="playerSort.sortBy('name')">{{ t('common.player') }}<SortMark :dir="playerSort.direction('name')" /></th>
          <th class="sortable" @click="playerSort.sortBy('ally')">{{ t('common.alliance') }}<SortMark :dir="playerSort.direction('ally')" /></th>
          <template v-for="type in [1, 4, 3, 2, 5]" :key="type">
            <th class="sortable num" :title="STATS_TYPES[type]" @click="playerSort.sortBy('p:' + type)">{{ STATS_SHORT[type] }}<SortMark :dir="playerSort.direction('p:' + type)" /></th>
            <th class="sortable num" :title="`Δ ${STATS_TYPES[type]} (${windowLabel(win)})`" @click="playerSort.sortBy('d:' + type)">Δ<SortMark :dir="playerSort.direction('d:' + type)" /></th>
          </template>
        </tr>
      </thead>
      <tbody>
        <tr v-for="r in playersShown" :key="r.id" :class="{ dim: r.status.includes('vacation') }">
          <td class="num">
            {{ r.scores[1]?.rank ?? '–' }}
            <span v-if="r.scores[1]?.rankChange" :class="r.scores[1].rankChange > 0 ? 'pos' : 'neg'" class="small">
              <Icon :name="r.scores[1].rankChange > 0 ? 'rankUp' : 'rankDown'" :size="10" />{{ Math.abs(r.scores[1].rankChange) }}
            </span>
          </td>
          <td>
            <span v-if="freshInactive(r) != null" class="badge" style="color: var(--neg)" :title="t('overview.inactiveSince')">{{ freshInactive(r) }}h</span>
            <PlayerLink :id="r.id" :name="r.name" />
            <span v-if="matchedAlias(r)" class="faint small"> ({{ t('player.aliases', { names: matchedAlias(r) }) }})</span>
            <StatusBadges :status="r.status" />
            <InactivityBadge :value="r.inactivity" chip hide-flagged /><PointsStall v-if="!scored(r.inactivity)" :stall="r.points_stall" :status="r.status" icon />
             <Icon v-if="r.note" name="edit" :size="12" class="faint" :label="r.note" />
          </td>
          <td class="muted">{{ r.ally_tag ?? r.ally_name ?? '' }}</td>
          <template v-for="type in [1, 4, 3, 2, 5]" :key="type">
            <td class="num" :title="r.scores[type] ? `${fmt(r.scores[type].points)} · ${t('stats.asOf', { time: dateTime(r.scores[type].time) })}` : ''">{{ short(r.scores[type]?.points) }}</td>
            <td class="num" :style="deltaStyle(r.scores[type]?.points, delta(r, type))" :title="deltaTitle(delta(r, type), win)">
              {{ delta(r, type) ? fmtSigned(delta(r, type)!.delta) : '' }}
            </td>
          </template>
        </tr>
      </tbody>
    </table>
    <div v-if="playersMore" ref="playerSentinel" class="list-end" />
  </div>
</template>

<style scoped>
table.cov { border-collapse: collapse; margin-bottom: 6px; }
table.cov td { padding: 1px 10px 1px 0; white-space: nowrap; }

.search { flex: 1 1 180px; max-width: 260px; min-width: 0; }
.window select { margin-left: 4px; }
.flight { color: var(--warn); font-weight: 600; white-space: nowrap; }
.range input { width: 110px; }
.status { gap: 6px; }
@media (max-width: 800px) {
  .search { max-width: none; }
  .count { width: 100%; }
  .range input { flex: 1; width: auto; min-width: 0; }
}
.m-list { border: 1px solid var(--border); border-radius: var(--radius); background: var(--surface); overflow: hidden; }
.m-item { padding: 8px 12px; border-bottom: 1px solid var(--border); }
/* the browser skips layout and painting of cards out of sight (auto: remembers their last height) */
.m-list .m-item { content-visibility: auto; contain-intrinsic-size: auto 64px; }
/* end of a list that renders more rows when it comes into sight */
.list-end { height: 1px; }
.m-item:last-child { border-bottom: 0; }
.m-item.dim > * { opacity: .55; }
.m-item.moon { background: color-mix(in srgb, var(--info) 7%, transparent); }
.m-line { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 6px; min-width: 0; }
.m-chips {
  position: relative; display: flex; flex-wrap: wrap; align-items: center; gap: 2px 12px; width: 100%; min-height: 0; margin-top: 4px; padding: 2px 18px 2px 0;
  border: 0; border-radius: 0; background: none; color: var(--text); font: 12px var(--mono); text-align: left;
}
.m-chip { white-space: nowrap; }
.m-toggle { position: absolute; top: 2px; right: 0; }
.sorted { font-weight: 700; }
.sorted .faint { color: var(--accent); }
.m-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 4px 10px; margin-top: 6px; padding-top: 6px; border-top: 1px dashed var(--border); font-family: var(--mono); }
.m-grid > div { display: flex; flex-direction: column; min-width: 0; overflow-wrap: anywhere; }
.m-cats { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 4px 10px; margin-top: 4px; font-family: var(--mono); }
.m-cats > div { display: flex; flex-direction: column; min-width: 0; overflow-wrap: anywhere; }
</style>
