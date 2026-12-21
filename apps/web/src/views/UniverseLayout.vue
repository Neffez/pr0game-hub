<script setup lang="ts">
import { nowSec } from '../clock';
import Loading from '../components/Loading.vue';
import LiveToasts from '../components/LiveToasts.vue';
import Icon from '../components/Icon.vue';
import NotificationBell from '../components/NotificationBell.vue';
import PresenceList from '../components/PresenceList.vue';
import PlayerDialog from '../components/PlayerDialog.vue';
import SyncSheet from '../components/SyncSheet.vue';
import GlobalSearch from '../components/GlobalSearch.vue';
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { ApiError, selectGroup, selectedGroup, session, uniApi } from '../api';
import type { ApiResponse } from '../apiTypes';
import { provideUni, useLoader, useScrollLock, type UniContext } from '../composables';
import { applyUnits } from '../units';
import { clearClaims, loadClaims } from '../claims';
import { clearFarmMarks, loadFarmMarks } from '../farmMarks';
import { clearSyncHints } from '../syncHints';
import { quickSyncAvailable, quickSyncOpen } from '../quickSync';
import { dateTime, setMarketRate, setToolsUrl, toolsIndexUrl } from '../format';
import { freezeClock, useClock } from '../clock';
import Countdown from '../components/Countdown.vue';
import { clearCommentCounts, loadCommentCounts } from '../comments';
import { attacks, clearNotifications, loadNotifications } from '../notifications';
import { planCounts, type AttackPlan } from '../plans';
import { startLive, stopLive, tables, useBackgroundReload, useWhereabouts } from '../live';
import { pendingPath } from '../navProgress';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const uni = computed(() => String(route.params.uni));
/** `universe_not_found` / `no_group` of `/context`: the path names no universe of the member (typo, old link). */
const missing = ref<'universe_not_found' | 'no_group' | null>(null);
const { data: ctx, error, load: fetchContext } = useLoader(async () => {
  missing.value = null;
  try {
    return await uniApi<UniContext>(uni.value, '/context');
  } catch (e) {
    if (e instanceof ApiError && (e.code === 'universe_not_found' || e.code === 'no_group')) missing.value = e.code;
    throw e;
  }
});
/** The member's universes, offered when the path names none of them. */
const ownUniverses = computed(() => [...new Map((session.me?.groups ?? []).map((g) => [g.universe, g.universe_name])).entries()]);
const groups = computed(() => session.me?.groups.filter((g) => g.universe === uni.value) ?? []);
const group = ref<number | null>(null);
const reloadKey = ref(0);

provideUni(ctx);
// set before the children render their tool links (they only render once the context is there)
watch(ctx, (c) => setToolsUrl(c?.toolsUrl), { flush: 'sync', immediate: true });
const toolsUrl = computed(() => toolsIndexUrl(ctx.value?.universe.settings));
const gameUrl = computed(() => ctx.value?.universe.settings.gameUrl?.replace(/\/?$/, '/') ?? '');
watch(() => ctx.value?.marketRate, setMarketRate, { flush: 'sync', immediate: true });
// the universe's ships and defense; a change (admin) renders the page anew with them
watch(
  () => ctx.value?.universe.units,
  (overrides, before) => {
    if (applyUnits(overrides) && before !== undefined) reloadKey.value++;
  },
  { flush: 'sync', immediate: true },
);
onBeforeUnmount(() => applyUnits(null));
// an ended universe stands still at its end: resources, countdowns and "ago" times stop there (a scheduled end
// stops the clock when it comes); before a scheduled start the universe only announces it
const endedAt = computed(() => ctx.value?.universe.endedAt ?? null);
const startsAt = computed(() => ctx.value?.universe.startsAt ?? null);
watch(endedAt, freezeClock, { flush: 'sync', immediate: true });
onBeforeUnmount(() => freezeClock(null));
const clock = useClock();
const ended = computed(() => endedAt.value != null && clock.value >= endedAt.value);
const started = computed(() => startsAt.value == null || clock.value >= startsAt.value);
const running = computed(() => started.value && !ended.value);
/**
 * Pages that work before the start: the account and the hub (alliance admins set up their members there) and what
 * needs no synced data (build & research: the build order from pr0plan). The menu shows only these and the sync,
 * which tells when syncing becomes possible.
 */
const OPEN_BEFORE_START = ['admin', 'account', 'changelog', 'build'];
const page = computed(() => route.path.split('/')[2] ?? '');
const waiting = computed(() => !started.value && !OPEN_BEFORE_START.includes(page.value));
/** a sidebar entry is there: before the start only the pages that work then (and the sync with its notice) */
const shown = (to: string) => (started.value ? running.value || to !== 'paste' : to === 'paste' || OPEN_BEFORE_START.includes(to));

function load() {
  // a link with the group (push notification) opens that alliance
  const wanted = Number(route.query.group);
  if (wanted) {
    if (groups.value.some((g) => g.id === wanted)) selectGroup(uni.value, wanted);
    // once: a later switch of the group must not be undone by it
    router.replace({ query: { ...route.query, group: undefined } });
  }
  group.value = selectedGroup(uni.value);
  startLive(uni.value, group.value);
  clearClaims();
  clearSyncHints();
  loadClaims(uni.value);
  clearFarmMarks();
  loadFarmMarks(uni.value);
  clearCommentCounts();
  loadCommentCounts(uni.value);
  clearNotifications();
  loadNotifications(uni.value);
  plans.value = [];
  loadPlans();
  return fetchContext();
}
useBackgroundReload(() => loadClaims(uni.value), tables('target_claims'));
useBackgroundReload(() => loadFarmMarks(uni.value), tables('farm_marks'));
useBackgroundReload(() => loadCommentCounts(uni.value), tables('comments'), 300);
useBackgroundReload(() => loadNotifications(uni.value), tables('fleets', 'attack_plans', 'comments', 'empire', 'overview', 'buildings', 'research', 'shipyard', 'building_alerts', 'fleet_alerts'), 300);
// launches come up by the clock (an hour ahead), without any data event
const notifyTimer = setInterval(() => !document.hidden && loadNotifications(uni.value), 5 * 60_000);
onBeforeUnmount(() => clearInterval(notifyTimer));

/** Raid planner in the menu: current plans in planning (grey) and running (green); recounted every minute. */
const plans = ref<AttackPlan[]>([]);
const minute = ref(nowSec());
const minuteTimer = setInterval(() => (minute.value = nowSec()), 60_000);
onBeforeUnmount(() => clearInterval(minuteTimer));
async function loadPlans() {
  try {
    plans.value = await uniApi<ApiResponse<'/api/{uni}/plans'>>(uni.value, '/plans');
  } catch {
    /* kept until the next reload */
  }
}
const planCount = computed(() => planCounts(plans.value, minute.value));
useBackgroundReload(loadPlans, tables('attack_plans', 'fleets'), 300);
onBeforeUnmount(stopLive);
// own research and planets for flight times come from the own empire page, the own points (noob protection) from the statistics
useBackgroundReload(fetchContext, (e) => (tables('empire')(e) && e.userId === ctx.value?.me.id) || tables('group_members', 'player_scores', 'market_rates', 'universe')(e));
// the start opens the pages: claims, comments and plans may have come in meanwhile
watch(started, (now, before) => {
  if (now && before === false) {
    reloadKey.value++;
    load();
  }
});

function changeGroup() {
  navOpen.value = false;
  if (group.value) selectGroup(uni.value, group.value);
  ctx.value = null;
  reloadKey.value++;
  load();
}

// the previous universe's context must never outlive the switch: views and the sync panel would act on it
watch(uni, (_, before) => {
  if (before !== undefined) {
    ctx.value = null;
    reloadKey.value++;
  }
  load();
}, { immediate: true });

/** Sidebar: `label`/`section` are message keys below nav.* */
const links = [
  { to: 'paste', label: 'sync', icon: 'sync' },
  { section: 'start' },
  { to: 'overview', label: 'overview', icon: 'overview' },
  { to: 'stats', label: 'stats', icon: 'stats' },
  { to: 'imperium', label: 'imperium', icon: 'imperium' },
  { to: 'build', label: 'build', icon: 'buildings' },
  { to: 'market', label: 'market', icon: 'market' },
  { section: 'recon' },
  { to: 'browse', label: 'galaxy', icon: 'galaxy' },
  { to: 'spy', label: 'spy', icon: 'spy' },
  { to: 'hostile', label: 'hostile', icon: 'hostile' },
  { to: 'activity', label: 'activity', icon: 'activity' },
  { to: 'messages', label: 'messages', icon: 'messages' },
  { section: 'alliance' },
  { to: 'planets', label: 'planets', icon: 'planets' },
  { to: 'fleet', label: 'fleet', icon: 'fleet' },
  { to: 'research', label: 'research', icon: 'research' },
  { to: 'health', label: 'health', icon: 'medal' },
  { section: 'combat' },
  { to: 'raid-planner', label: 'raids', icon: 'raids' },
  { to: 'farm', label: 'farm', icon: 'target' },
  { to: 'fleetsave', label: 'fleetsave', icon: 'return' },
  { to: 'battle-hall', label: 'battleHall', icon: 'battleHall' },
  { to: 'expeditions', label: 'expeditions', icon: 'expeditions' },
];

/** Tell the other members where this tab is: page, galaxy system, player (page or dialog). */
const num = (v: unknown) => (v != null && Number(v) > 0 ? Number(v) : undefined);
const reportWhereabouts = useWhereabouts(
  () => uni.value,
  () => {
    const [, , page, id] = route.path.split('/');
    const browse = page === 'browse';
    return {
      page: page ?? null,
      g: browse ? num(route.query.g) : undefined,
      s: browse ? num(route.query.s) : undefined,
      player: num(route.query.player) ?? (page === 'player' ? num(id) : undefined),
    };
  },
);
watch(() => route.fullPath, () => reportWhereabouts(), { immediate: true });
watch(group, () => reportWhereabouts(true));

/** Sidebar label of a page (message key below nav.*). */
const pageLabel = (page: string | null) => {
  const l = [...links, { to: 'admin', label: 'admin' }, { to: 'account', label: 'user' }, { to: 'changelog', label: 'changelog' }, { to: 'player', label: 'player' }].find((x) => x.to === page);
  return l?.label ? t(`nav.${l.label}`) : '';
};

/** Mobile: sidebar as flyout drawer ("More" in the tab bar), sync as bottom sheet. */
const navOpen = ref(false);
/** Shortcut of the search as the platform writes it. */
const shortcut = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent) ? '⌘K' : 'Ctrl K';
const syncOpen = quickSyncOpen;
// pages open the quick sync from their "data outdated" note while the universe is running
watch(running, (v) => (quickSyncAvailable.value = v), { immediate: true });
onBeforeUnmount(() => (quickSyncAvailable.value = false));
useScrollLock(navOpen);
watch(() => route.path, () => {
  navOpen.value = false;
  syncOpen.value = false;
});
/** Global search: Ctrl+K / Cmd+K anywhere, "/" outside of text fields. */
const searchOpen = ref(false);
/** sidebar entries; a section without entries is left out */
const visibleLinks = computed(() =>
  links.filter((l, i) => (l.to ? shown(l.to) : links.slice(i + 1, nextSection(i)).some((x) => x.to && shown(x.to)))),
);
function nextSection(i: number) {
  const n = links.findIndex((x, j) => j > i && x.section);
  return n < 0 ? links.length : n;
}
const searchPages = computed(() => [
  ...links.filter((l): l is { to: string; label: string; icon: string } => !!l.to && shown(l.to)),
  { to: 'account', label: 'user', icon: 'user' },
  { to: 'changelog', label: 'changelog', icon: 'changelog' },
  ...(session.me?.user?.isAdmin || ctx.value?.group.role === 'admin' ? [{ to: 'admin', label: 'admin', icon: 'admin' }] : []),
]);
function openSearch() {
  navOpen.value = false;
  searchOpen.value = true;
}
const typing = (el: EventTarget | null) => el instanceof HTMLElement && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));
function onKey(e: KeyboardEvent) {
  if (navOpen.value && e.key === 'Escape') navOpen.value = false;
  if (!ctx.value || searchOpen.value) return;
  if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    openSearch();
  } else if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !typing(e.target)) {
    e.preventDefault();
    openSearch();
  }
}
onMounted(() => window.addEventListener('keydown', onKey));
onBeforeUnmount(() => window.removeEventListener('keydown', onKey));

/** Swipe the open drawer to the left to close it. */
let touchX: number | null = null;
function onTouchEnd(e: TouchEvent) {
  if (touchX != null && touchX - e.changedTouches[0].clientX > 60) navOpen.value = false;
  touchX = null;
}

/** Page title in the mobile top bar. */
const pageTitle = computed(() => {
  const page = route.path.split('/')[2];
  const l = [...links, { to: 'admin', label: 'admin' }, { to: 'account', label: 'user' }, { to: 'changelog', label: 'changelog' }].find((x) => x.to === page);
  return l ? t(`nav.${l.label}`) : (ctx.value?.universe.name ?? uni.value);
});

/** Bottom tab bar: frequent pages around the sync button in the middle. */
/** The drawer holds pages with something waiting (attacks on members, raid plans): counted on "More". */
const moreTitle = computed(() =>
  [
    attacks.value ? t('notify.attacks', { n: attacks.value }, attacks.value) : '',
    planCount.value.running ? t('nav.plansRunning', { n: planCount.value.running }, planCount.value.running) : '',
    planCount.value.planning ? t('nav.plansPlanning', { n: planCount.value.planning }, planCount.value.planning) : '',
  ].filter(Boolean).join(' · ') || undefined,
);
const TABS = [
  { to: 'overview', label: 'overview', icon: 'overview' },
  { to: 'imperium', label: 'imperiumShort', icon: 'imperium' },
  { to: 'activity', label: 'activity', icon: 'activity' },
];
/** before the start: the sync (with its notice) and build & research instead */
const tabs = computed(() => (started.value ? TABS : [{ to: 'paste', label: 'syncShort', icon: 'sync' }, { to: 'build', label: 'build', icon: 'buildings' }]));
</script>

<template>
  <div class="layout">
    <header class="topbar">
      <a class="brand" :href="toolsUrl" :title="t('nav.toolsLink')">pr0game <span>Hub</span></a>
      <span class="topbar-title">{{ pageTitle }}</span>
      <button v-if="ctx" class="icon-btn topbar-search" data-tour="global-search" :title="t('search.open')" :aria-label="t('search.open')" @click="openSearch"><Icon name="search" /></button>
      <NotificationBell v-if="ctx" />
    </header>
    <div v-if="navOpen" class="nav-backdrop" @click="navOpen = false" />
    <aside
      id="sidebar"
      class="sidebar"
      :class="{ open: navOpen }"
      @touchstart.passive="touchX = $event.touches[0].clientX"
      @touchend="onTouchEnd"
    >
      <div class="brand">
        <a :href="toolsUrl" :title="t('nav.toolsLink')">pr0game <span>Hub</span></a>
        <NotificationBell v-if="ctx" class="sidebar-bell" />
        <button class="nav-close" :title="t('nav.closeMenu')" :aria-label="t('nav.closeMenu')" @click="navOpen = false"><Icon name="close" /></button>
      </div>
      <div class="section uni-head">
        <a v-if="gameUrl" class="uni-link" :href="gameUrl" target="_blank" rel="noopener" :title="t('nav.universeInGame')">{{ ctx?.universe.name ?? uni }}</a>
        <template v-else>{{ ctx?.universe.name ?? uni }}</template>
        <select v-if="groups.length > 1" v-model="group" class="uni-group" :title="t('nav.alliance')" :aria-label="t('nav.alliance')" @change="changeGroup">
          <option v-for="g in groups" :key="g.id" :value="g.id">{{ g.name }}</option>
        </select>
      </div>
      <button v-if="ctx" type="button" class="sidebar-search" data-tour="global-search" :title="t('search.open')" @click="openSearch">
        <Icon name="search" :size="15" /><span>{{ t('search.button') }}</span><kbd>{{ shortcut }}</kbd>
      </button>
      <nav>
        <template v-for="l in visibleLinks" :key="l.to ?? l.section">
          <div v-if="l.section" class="section">{{ t(`nav.${l.section}`) }}</div>
          <RouterLink v-else :to="`/${uni}/${l.to}`" :class="{ 'nav-pending': pendingPath === `/${uni}/${l.to}` }">
            <Icon :name="l.icon!" />{{ t(`nav.${l.label}`) }}
            <span v-if="l.to === 'fleet' && attacks" class="nav-alarm" :title="t('notify.attacks', { n: attacks }, attacks)"><Icon name="attack" :size="11" /> {{ attacks }}</span>
            <span v-if="l.to === 'raid-planner' && (planCount.planning || planCount.running)" class="nav-badges">
              <span v-if="planCount.planning" class="nav-count" :title="t('nav.plansPlanning', { n: planCount.planning }, planCount.planning)">{{ planCount.planning }}</span>
              <span v-if="planCount.running" class="nav-count running" :title="t('nav.plansRunning', { n: planCount.running }, planCount.running)">{{ planCount.running }}</span>
            </span>
          </RouterLink>
        </template>
        <div class="section">{{ t('nav.account') }}</div>
        <RouterLink :to="{ path: '/', query: { list: null } }"><Icon name="universes" />{{ t('nav.universes') }}</RouterLink>
        <RouterLink v-if="session.me?.user?.isAdmin || ctx?.group.role === 'admin'" :to="`/${uni}/admin`"><Icon name="admin" />{{ t('nav.admin') }}</RouterLink>
        <RouterLink :to="`/${uni}/account`"><Icon name="user" />{{ t('nav.user') }}</RouterLink>
        <RouterLink :to="`/${uni}/changelog`"><Icon name="changelog" />{{ t('nav.changelog') }}</RouterLink>
      </nav>
      <PresenceList v-if="ctx" :page-label="pageLabel" @navigate="navOpen = false" />
    </aside>
    <main class="main">
      <div v-if="missing" class="card" style="max-width: 560px">
        <h2>{{ t(missing === 'universe_not_found' ? 'nav.universeMissing' : 'nav.universeNoGroup', { uni }) }}</h2>
        <p class="muted">{{ t(missing === 'universe_not_found' ? 'nav.universeMissingHint' : 'nav.universeNoGroupHint') }}</p>
        <p v-if="ownUniverses.length" style="margin-bottom: 0">{{ t('nav.universeOwn') }}</p>
        <ul v-if="ownUniverses.length" style="margin: 8px 0 12px; padding-left: 18px">
          <li v-for="[slug, name] in ownUniverses" :key="slug"><RouterLink :to="`/${slug}/overview`">{{ name }}</RouterLink></li>
        </ul>
        <RouterLink to="/">{{ t('nav.toHome') }}</RouterLink>
      </div>
      <div v-else-if="error" class="error">{{ error }}</div>
      <template v-else-if="ctx">
        <div v-if="ended" class="warn ended-banner">{{ t('nav.universeEnded', { time: dateTime(endedAt) }) }}</div>
        <div v-else-if="!started && !waiting" class="warn ended-banner">{{ t('nav.universeStarts', { time: dateTime(startsAt) }) }}</div>
        <div v-if="waiting" class="card starts-card">
          <h2>{{ ctx.universe.name }}</h2>
          <p class="starts-countdown">{{ t('nav.startsIn') }} <Countdown :to="startsAt!" /></p>
          <p>{{ t('nav.universeStarts', { time: dateTime(startsAt) }) }}</p>
          <p class="muted">
            {{ t('nav.beforeStartOpen') }}
            <RouterLink :to="{ path: `/${uni}/build`, query: { tab: 'order' } }">{{ t('nav.beforeStartBuildOrder') }}</RouterLink>
          </p>
        </div>
        <RouterView v-else :key="reloadKey" />
        <PlayerDialog />
        <SyncSheet v-if="running" v-model="syncOpen" />
        <GlobalSearch v-model="searchOpen" :pages="searchPages" />
        <LiveToasts />
      </template>
      <Loading v-else :lines="5" />
    </main>
    <nav class="tabbar" :aria-label="t('nav.menu')">
      <RouterLink v-for="tb in tabs.slice(0, 2)" :key="tb.to" :to="`/${uni}/${tb.to}`" :class="{ 'nav-pending': pendingPath === `/${uni}/${tb.to}` }"><Icon :name="tb.icon" />{{ t(`nav.${tb.label}`) }}</RouterLink>
      <button v-if="running" class="tab-sync" :class="{ active: syncOpen }" :aria-label="t('nav.quickSync')" @click="syncOpen = !syncOpen">
        <span class="sync-dot"><Icon name="sync" /></span>{{ t('nav.syncShort') }}
      </button>
      <RouterLink v-for="tb in tabs.slice(2)" :key="tb.to" :to="`/${uni}/${tb.to}`" :class="{ 'nav-pending': pendingPath === `/${uni}/${tb.to}` }"><Icon :name="tb.icon" />{{ t(`nav.${tb.label}`) }}</RouterLink>
      <button :class="{ active: navOpen }" aria-controls="sidebar" :aria-expanded="navOpen" :title="moreTitle" @click="navOpen = !navOpen">
        <span class="tab-icon">
          <Icon name="menu" />
          <span v-if="attacks || planCount.running || planCount.planning" class="tab-badge" :class="{ alarm: attacks, running: !attacks && planCount.running }">
            {{ attacks || planCount.running + planCount.planning }}
          </span>
        </span>
        {{ t('nav.more') }}
      </button>
    </nav>
  </div>
</template>
