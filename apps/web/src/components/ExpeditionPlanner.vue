<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { isEscortShip, prepareWave, shipAllowed, type Candidate, type EventOutcome, type Fleet, type NightTrip } from '@pr0hub/expedition';
import type { ApiResponse, Deck, Expeditions, Imperium, Stats } from '../apiTypes';
import { uniApi } from '../api';
import { nowSec, upcoming, useClock } from '../clock';
import { useStored, useUni } from '../composables';
import { tables, useLiveReload } from '../live';
import { useAutoTour } from '../tours';
import { fleetShips, units, unitsLinkValue } from '../units';
import { coords, currentMarketRate, dateTime, duration, EVENT_LABEL, expoCalcUrl, fmt, name, short, SIZE_LABEL } from '../format';
import {
  addFleet,
  DEFAULT_PLAN,
  EXPEDITION_MISSION,
  escortShips,
  expoCalcLink,
  firstPlayer,
  FREE_TRAFFIC,
  plannedGain,
  pointsOf,
  sendsOf,
  waveData,
  type PlanJob,
  type PlanSettings,
  type PlanSources,
} from '../expeditionPlan';
import type { PlanResult } from '../expeditionPlan.worker';
import FleetList from './FleetList.vue';
import Icon from './Icon.vue';
import Section from './Section.vue';

/**
 * Expedition planner (tab of the expeditions page): the best expedition fleet out of the own ships for the next wave
 * of expeditions, with its expected yield per hour. Ships of the newest empire page (and of own expeditions on their
 * way back) and ships planned to be built, the first player's points of the synced statistics, the cards left in the own deck and the group's
 * expeditions of the last 24 hours per system; the wave is `prepareWave` of `@pr0hub/expedition` (like the plan API),
 * the search and the battles run in a Web Worker.
 */
const props = defineProps<{ slots: ApiResponse<'/api/{uni}/fleets/slots'>['slots'] }>();
const { t, locale } = useI18n();
const { uni, ctx } = useUni();

const stored = useStored<PlanSettings>('expeditions.plan', DEFAULT_PLAN);
const plan = computed<PlanSettings>(() => ({ ...DEFAULT_PLAN, ...stored.value }));
const set = <K extends keyof PlanSettings>(key: K, value: PlanSettings[K]) => (stored.value = { ...plan.value, [key]: value });

// ------------------------------------------------- data
const imperium = shallowRef<Imperium | null>(null);
const stats = shallowRef<Stats | null>(null);
const deck = shallowRef<Deck | null>(null);
const expeditions = shallowRef<Expeditions | null>(null);
const loaded = ref(false);
const error = ref('');

async function load() {
  try {
    const [imp, st, dk, ex] = await Promise.all([
      uniApi<Imperium>(uni.value, '/imperium'),
      uniApi<Stats>(uni.value, '/stats?who=player&type=1').catch(() => null),
      uniApi<Deck>(uni.value, '/deck').catch(() => null),
      uniApi<Expeditions>(uni.value, `/expeditions?from=${nowSec() - 86400}`).catch(() => null),
    ]);
    imperium.value = imp;
    stats.value = st;
    deck.value = dk;
    expeditions.value = ex;
    error.value = '';
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    loaded.value = true;
  }
}
onMounted(load);
useLiveReload(load, tables('empire', 'research', 'fleets', 'expeditions', 'player_scores', 'market_rates'));

const rate = computed(() => currentMarketRate());
/** The wave of the current data and settings (start time: the last load, so the job does not change every second). */
const loadedAt = computed(() => (imperium.value, nowSec()));
const data = computed(() =>
  waveData({
    imperium: imperium.value,
    stats: stats.value,
    deck: deck.value,
    expeditions: expeditions.value,
    slots: props.slots,
    universe: ctx.value!.universe.settings,
    fullDeck: (ctx.value!.universe.deck ?? []) as PlanSources['fullDeck'],
    rate: rate.value,
    units: units.value,
    now: loadedAt.value,
  }),
);
const w = computed(() => prepareWave(data.value, plan.value));
const research = computed(() => w.value.research);
const bodies = computed(() => w.value.bodies);
const body = computed(() => w.value.body);
const ships = computed(() => w.value.ships);
const flyingCount = computed(() => Object.values(body.value?.flying ?? {}).reduce((s, n) => s + n, 0));

/** Own expeditions of the newest fleet list that start from or return to the start position, live until they land. */
const now = useClock();
const atBody = (b: { coords: { g: number; s: number; p: number } } | null) =>
  !!b && !!body.value && b.coords.g === body.value.coords[0] && b.coords.s === body.value.coords[1] && b.coords.p === body.value.coords[2];
const expoFlights = upcoming(
  computed(() =>
    (imperium.value?.fleets?.data ?? [])
      .filter((f) => f.owner === 'own' && f.mission === EXPEDITION_MISSION && (atBody(f.from) || atBody(f.to)))
      .sort((a, b) => a.arrival - b.arrival),
  ),
  (f) => f.arrival,
  now,
);

const syncedTop = computed(() => firstPlayer(stats.value));
const topPoints = computed(() => w.value.topPoints);
const caps = computed(() => w.value.caps);
const slotMax = computed(() => w.value.slotMax);
const slotsFree = computed(() => w.value.slotsFree);
const wave = computed(() => w.value.wave);
const target = computed(() => w.value.target);
const known = computed(() => w.value.known);
const startKnown = computed(() => w.value.startKnown);
const deckLeft = computed(() => w.value.deckLeft);
const useRemaining = computed(() => w.value.useRemaining);
const choice = computed(() => w.value.choice);
/** Chips of the ships at hand (without the probe, it has its own switch). */
const useChips = computed(() =>
  Object.keys(ships.value)
    .filter((id) => ships.value[id] > 0 && Number(id) !== 210)
    .map((id) => ({ id: Number(id), on: shipAllowed(id, plan.value.use, units.value), escort: isEscortShip(id) })),
);
const toggleUse = (id: number) => set('use', { ...plan.value.use, [id]: !shipAllowed(id, plan.value.use, units.value) });
/** Ships not built yet that count too: the rows of the input and the ships that can be added. */
const plannedRows = computed(() => Object.entries(plan.value.planned).map(([id, n]) => ({ id: Number(id), n })));
const plannable = computed(() => (units.value, fleetShips().filter((id) => plan.value.planned[id] == null)));
/** Every ship in any number: the best fleet for the cap and the deck. */
const anyShips = computed(() => plan.value.pool === 'any');
const withEscort = computed(() => anyShips.value && plan.value.lead !== 'auto' && plan.value.lead !== 'none');
/** All ships, freely or always with an escort (an escort picked by hand stays). */
function setAny(escort: boolean) {
  if (anyShips.value && withEscort.value === escort) return;
  const lead = plan.value.lead;
  const next: PlanSettings['lead'] = escort ? (typeof lead === 'number' ? lead : 'best') : lead === 'none' ? 'none' : 'auto';
  stored.value = { ...plan.value, pool: 'any', lead: next };
}
const hasPlanned = computed(() => anyShips.value || plannedRows.value.some((r) => r.n > 0));
const setPlanned = (id: number, n: number) => set('planned', { ...plan.value.planned, [id]: n });
function addPlanned(e: Event) {
  const el = e.target as HTMLSelectElement;
  if (el.value) setPlanned(Number(el.value), 0);
  el.value = '';
}
function removePlanned(id: number) {
  const { [id]: _, ...rest } = plan.value.planned;
  set('planned', rest);
}
/** The same wave without the planned ships, to show what building them brings. */
const baselineJob = computed(() => (hasPlanned.value ? prepareWave(data.value, { ...plan.value, planned: {}, pool: 'own' }).job : null));
const escorts = computed(() => escortShips(choice.value.available));
const holdBlocks = computed(() => Array.from({ length: w.value.holdBlocks }, (_, i) => i + 1));

// ------------------------------------------------- search in the worker
const result = shallowRef<PlanResult | null>(null);
const running = ref(false);
const picked = ref(0);
let worker: Worker | null = null;
let jobId = 0;
let timer: ReturnType<typeof setTimeout> | undefined;

function run() {
  const job = w.value.job;
  worker?.terminate();
  worker = null;
  if (!job) {
    result.value = null;
    running.value = false;
    return;
  }
  // reactive proxies cannot be posted
  const j: PlanJob = JSON.parse(JSON.stringify({ ...job, id: ++jobId, units: JSON.parse(units.value.key), baseline: baselineJob.value }));
  running.value = true;
  worker = new Worker(new URL('../expeditionPlan.worker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = (e: MessageEvent<PlanResult>) => {
    if (e.data.id !== jobId) return;
    result.value = e.data;
    picked.value = 0;
    running.value = false;
    worker?.terminate();
    worker = null;
  };
  worker.onerror = () => {
    running.value = false;
    error.value = t('expoPlan.workerError');
  };
  worker.postMessage(j);
}

// the night's start time moves with every load; the rest of the job decides when to search again
const inputs = computed(() => JSON.stringify([w.value.job, baselineJob.value].map((job) => job && { ...job, night: job.night && { ...job.night, start: 0 } })));
watch(
  inputs,
  () => {
    clearTimeout(timer);
    timer = setTimeout(run, 250);
  },
  { immediate: true },
);
onBeforeUnmount(() => {
  clearTimeout(timer);
  worker?.terminate();
});

useAutoTour('expeditions', loaded, 'plan');

// ------------------------------------------------- result
const best = computed<Candidate | null>(() => result.value?.candidates[picked.value] ?? null);
const ev = computed(() => best.value?.evaluation ?? null);
const fleetRows = (f: Fleet) =>
  Object.entries(f)
    .filter(([, n]) => n > 0)
    .sort(([a], [b]) => Number(a) - Number(b))
    .map(([id, n]) => ({ id: Number(id), n }));
const homeLeft = computed<Fleet>(() => {
  if (!best.value) return {};
  const out: Fleet = {};
  for (const [id, n] of Object.entries(w.value.stock)) {
    const left = n - (best.value.fleet[id] ?? 0) * wave.value;
    if (left > 0) out[id] = left;
  }
  return out;
});
const sends = computed(() => (best.value ? sendsOf(best.value.fleet, ships.value, wave.value) : 0));
/** What building the planned ships brings against the best wave without them. */
const gain = computed(() =>
  best.value && hasPlanned.value
    ? plannedGain({ best: best.value, baseline: result.value?.baseline ?? null, stock: w.value.stock, ships: ships.value, wave: wave.value, rates: data.value.rates, units: units.value })
    : null,
);
const pct = (n: number) => `${fmt(n * 100, n < 0.01 && n > 0 ? 2 : 1)} %`;

/** Events grouped by card type: chance, and the expected gain and loss (DSE) when it happens. */
const eventRows = computed(() => {
  const rows: { key: string; label: string; chance: number; gain: number; loss: number; win: number | null }[] = [];
  for (const e of ev.value?.events ?? []) {
    const key = e.depleted ? 'Depleted' : `${e.type}:${e.size}`;
    const label = e.depleted ? t('expoPlan.depleted') : e.size === 'None' ? EVENT_LABEL[e.type] : `${EVENT_LABEL[e.type]} ${SIZE_LABEL[e.size] ?? e.size}`;
    rows.push({ key, label, chance: e.chance, gain: e.gain, loss: e.loss, win: (e as EventOutcome).combat?.win ?? null });
  }
  return rows.filter((r) => r.chance > 0);
});
/** Night expedition: the hold and speed chosen for the shown fleet and when it is back. */
const night = computed(() => {
  const trip = ev.value?.trip as NightTrip | undefined;
  if (!plan.value.night || trip?.back == null) return null;
  const time = new Date(trip.back * 1000).toLocaleString(locale.value === 'de' ? 'de-DE' : 'en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit' });
  return { text: t(trip.reaches ? 'expoPlan.nightBack' : 'expoPlan.nightShort', { time, h: trip.hold, speed: trip.speed }), reaches: trip.reaches };
});
const combatChance = computed(() => (ev.value?.events ?? []).filter((e) => e.type === 'Pirates' || e.type === 'Aliens').reduce((s, e) => s + e.chance, 0));
const holeChance = computed(() => (ev.value?.events ?? []).filter((e) => e.type === 'BlackHole').reduce((s, e) => s + e.chance, 0));

const calcLink = computed(() => {
  if (!best.value || !body.value || !target.value) return '';
  const p = plan.value;
  return expoCalcLink(expoCalcUrl(ctx.value!.universe.settings), ctx.value!.universe.settings, {
    topPoints: topPoints.value,
    from: body.value.coords,
    target: target.value,
    hold: p.hold,
    speed: p.speed,
    night: p.night,
    traffic: known.value,
    research: research.value,
    fleet: best.value.fleet,
    available: ships.value,
    goal: p.goal,
    cargo: p.cargo,
    probe: p.probe,
    // the calculator knows no "best": the escort chosen here
    lead: p.lead === 'best' ? (best.value.lead ?? 'none') : p.lead,
    use: p.use,
    slots: wave.value,
    rate: rate.value,
    units: unitsLinkValue(),
  });
});

const leadValue = (v: string): PlanSettings['lead'] => (v === 'auto' || v === 'best' || v === 'none' ? v : Number(v));
const nightTime = useStored('expeditions.planNight', '07:00');
function onNightTime(e: Event) {
  const v = (e.target as HTMLInputElement).value;
  if (/^\d\d:\d\d$/.test(v)) {
    nightTime.value = v;
    set('night', v);
  }
}

const numberInput = (e: Event) => {
  const v = (e.target as HTMLInputElement).value.trim();
  return v === '' ? null : Math.max(0, Math.floor(Number(v)) || 0);
};
</script>

<template>
  <div v-if="error" class="error">{{ error }}</div>
  <div v-else-if="loaded && !imperium?.empire" class="card muted">{{ t('expoPlan.noEmpire') }}</div>
  <template v-else-if="loaded">
    <div class="card plan-input" data-tour="expo-plan-input">
      <div class="grid">
        <label>{{ t('expoPlan.start') }}
          <select :value="body?.key ?? ''" @change="set('start', ($event.target as HTMLSelectElement).value)">
            <option v-for="b in bodies" :key="b.key" :value="b.key">
              {{ b.moon ? t('expoPlan.moon') : t('expoPlan.planet') }} {{ coords(...b.coords) }} {{ b.name }} · {{ short(pointsOf(addFleet(b.ships, plan.flying ? b.flying : {}), units)) }} {{ t('expoPlan.pts') }}
            </option>
          </select>
        </label>
        <label :title="t('expoPlan.slotsTitle')">{{ t('expoPlan.slots') }}
          <input type="number" min="1" max="99" :value="plan.slots ?? ''" :placeholder="String(wave)" class="num-in" @change="set('slots', numberInput($event))" />
          <span class="muted small">{{ t('expoPlan.slotsOf', { free: slotsFree, max: slotMax }) }}</span>
        </label>
        <label class="check" :title="t('expoPlan.flyingTitle')">
          <input type="checkbox" :checked="plan.flying" @change="set('flying', ($event.target as HTMLInputElement).checked)" />
          {{ t('expoPlan.flying', { n: fmt(flyingCount) }) }}
        </label>
        <label :title="t('expoPlan.topTitle')">{{ t('expoPlan.top') }}
          <input type="number" min="0" :value="plan.topPoints ?? ''" :placeholder="syncedTop ? String(Math.round(syncedTop.points)) : '0'" class="pts-in" @change="set('topPoints', numberInput($event))" />
          <span class="muted small">{{ syncedTop && plan.topPoints == null ? syncedTop.name : '' }}</span>
        </label>
      </div>
      <div class="grid">
        <label>{{ t('expoPlan.goal') }}
          <span class="seg">
            <button :class="{ active: plan.goal === 'perHour' }" @click="set('goal', 'perHour')">{{ t('expoPlan.goalPerHour') }}</button>
            <button :class="{ active: plan.goal === 'cheapest' }" @click="set('goal', 'cheapest')">{{ t('expoPlan.goalCheapest') }}</button>
          </span>
        </label>
        <label :title="t('expoPlan.cargoTitle')">{{ t('expoPlan.cargo') }}
          <select :value="plan.cargo" @change="set('cargo', ($event.target as HTMLSelectElement).value as PlanSettings['cargo'])">
            <option value="auto" :disabled="plan.goal === 'cheapest'">{{ t('expoPlan.cargoAuto') }}</option>
            <option value="Big">{{ t('expoPlan.cargoSize', { size: SIZE_LABEL.Big }) }}</option>
            <option value="Medium">{{ t('expoPlan.cargoSize', { size: SIZE_LABEL.Medium }) }}</option>
            <option value="Small">{{ t('expoPlan.cargoSize', { size: SIZE_LABEL.Small }) }}</option>
          </select>
        </label>
        <label :title="t('expoPlan.deckTitle')">{{ t('expoPlan.deck') }}
          <select :value="plan.deck" @change="set('deck', ($event.target as HTMLSelectElement).value as PlanSettings['deck'])">
            <option value="remaining" :disabled="!deck || !deckLeft">{{ t('expoPlan.deckRemaining', { n: fmt(deckLeft) }) }}</option>
            <option value="full">{{ t('expoPlan.deckFull') }}</option>
          </select>
        </label>
        <label>{{ t('expoPlan.hold') }}
          <select :value="plan.hold" :disabled="!!plan.night" @change="set('hold', Number(($event.target as HTMLSelectElement).value))">
            <option v-for="h in holdBlocks" :key="h" :value="h">{{ h }} h</option>
          </select>
        </label>
        <label>{{ t('expoPlan.speed') }}
          <select :value="plan.speed" :disabled="!!plan.night" @change="set('speed', Number(($event.target as HTMLSelectElement).value))">
            <option v-for="s in [100, 90, 80, 70, 60, 50, 40, 30, 20, 10]" :key="s" :value="s">{{ s }} %</option>
          </select>
        </label>
        <label class="check"><input type="checkbox" :checked="plan.probe" @change="set('probe', ($event.target as HTMLInputElement).checked)" /> {{ t('expoPlan.probe') }}</label>
        <label :title="t('expoPlan.leadTitle')">{{ t('expoPlan.lead') }}
          <select :value="String(plan.lead)" @change="set('lead', leadValue(($event.target as HTMLSelectElement).value))">
            <option value="auto">{{ t('expoPlan.leadAuto') }}</option>
            <option value="best">{{ t('expoPlan.leadBest') }}</option>
            <option value="none">{{ t('expoPlan.leadNone') }}</option>
            <option v-for="id in escorts" :key="id" :value="String(id)">{{ name(id) }}</option>
          </select>
        </label>
        <label class="check" :title="t('expoPlan.transportFindsTitle')" data-tour="expo-plan-finds">
          <input type="checkbox" :checked="!plan.transportFinds" @change="set('transportFinds', !($event.target as HTMLInputElement).checked)" /> {{ t('expoPlan.transportFinds') }}
        </label>
        <label class="check" :title="t('expoPlan.nightTitle')" data-tour="expo-plan-night">
          <input type="checkbox" :checked="!!plan.night" @change="set('night', ($event.target as HTMLInputElement).checked ? nightTime || '07:00' : null)" /> {{ t('expoPlan.night') }}
          <input v-if="plan.night" type="time" :value="plan.night" @change="onNightTime" />
        </label>
      </div>
      <div class="use-row" data-tour="expo-plan-pool">
        <span class="muted small" :title="t('expoPlan.poolTitle')">{{ t('expoPlan.pool') }}</span>
        <span class="seg">
          <button type="button" :class="{ active: !anyShips }" :aria-pressed="!anyShips" @click="set('pool', 'own')">{{ t('expoPlan.poolOwn') }}</button>
          <button type="button" :class="{ active: anyShips && !withEscort }" :aria-pressed="anyShips && !withEscort" :title="t('expoPlan.poolTitle')" @click="setAny(false)">{{ t('expoPlan.poolAny') }}</button>
          <button type="button" :class="{ active: withEscort }" :aria-pressed="withEscort" :title="t('expoPlan.poolEscortTitle')" @click="setAny(true)">{{ t('expoPlan.poolEscort') }}</button>
        </span>
        <span v-if="anyShips" class="muted small">{{ t('expoPlan.poolNote', { n: fmt(caps.resources) }) }}</span>
      </div>
      <div class="use-row" data-tour="expo-plan-use">
        <span class="muted small" :title="t('expoPlan.useTitle')">{{ t('expoPlan.use') }}</span>
        <button
          v-for="c in useChips"
          :key="c.id"
          type="button"
          class="use-chip"
          :class="{ on: c.on }"
          :aria-pressed="c.on"
          :title="t(c.on ? (c.escort ? 'expoPlan.useEscort' : 'expoPlan.useFiller') : 'expoPlan.useOff')"
          @click="toggleUse(c.id)"
        >
          {{ name(c.id) }}
        </button>
      </div>
      <div v-if="!anyShips" class="use-row" data-tour="expo-plan-planned">
        <span class="muted small" :title="t('expoPlan.plannedTitle')">{{ t('expoPlan.planned') }}</span>
        <label v-for="r in plannedRows" :key="r.id" class="planned">
          {{ name(r.id) }}
          <input type="number" min="0" :value="r.n || ''" placeholder="0" class="planned-in" @change="setPlanned(r.id, numberInput($event) ?? 0)" />
          <button type="button" class="planned-x" :aria-label="t('expoPlan.plannedRemove', { ship: name(r.id) })" :title="t('expoPlan.plannedRemove', { ship: name(r.id) })" @click.prevent="removePlanned(r.id)">×</button>
        </label>
        <select :aria-label="t('expoPlan.plannedAdd')" @change="addPlanned">
          <option value="">{{ t('expoPlan.plannedAdd') }}</option>
          <option v-for="id in plannable" :key="id" :value="id">{{ name(id) }}</option>
        </select>
      </div>
      <div class="row small target-row" data-tour="expo-plan-target">
        <span class="muted">{{ t('expoPlan.target') }}</span>
        <input
          type="text"
          :value="plan.target ?? ''"
          :placeholder="target ? target.join(':') : ''"
          class="target-in"
          @change="set('target', ($event.target as HTMLInputElement).value.trim().match(/^\d+:\d+$/) ? ($event.target as HTMLInputElement).value.trim() : null)"
        />
        <span>{{ t('expoPlan.traffic', { n: known, wave }) }}</span>
        <span v-if="!plan.target && target && body && (target[0] !== body.coords[0] || target[1] !== body.coords[1])" class="warn">
          <Icon name="warning" :size="13" /> {{ t('expoPlan.movedTarget', { n: startKnown, free: FREE_TRAFFIC }) }}
        </span>
        <span v-else-if="known + wave > FREE_TRAFFIC" class="warn"><Icon name="warning" :size="13" /> {{ t('expoPlan.depletedWarn') }}</span>
        <span class="grow" />
        <span class="muted">{{ t('expoPlan.caps', { ships: fmt(caps.ships), res: fmt(caps.resources) }) }}</span>
      </div>
    </div>

    <Section :title="t('expoPlan.flights')" :count="expoFlights.length" store-key="expoPlan.flights" data-tour="expo-plan-flights">
      <FleetList v-if="expoFlights.length" :fleets="expoFlights" />
      <p v-else class="muted small m-0">
        {{ imperium?.fleets ? t('expoPlan.noFlights', { time: dateTime(imperium.fleets.time) }) : t('expoPlan.noFleetList') }}
      </p>
    </Section>

    <div v-if="!topPoints" class="card muted">{{ t('expoPlan.noTop') }}</div>
    <div v-else-if="!w.job" class="card muted">{{ t('expoPlan.noShips') }}</div>
    <template v-else-if="ev && best">
      <div class="card result" data-tour="expo-plan-result">
        <div class="row head">
          <h3 class="m-0">{{ t('expoPlan.fleetPer', { n: wave }) }}</h3>
          <span v-if="running" class="muted small">{{ t('expoPlan.running') }}</span>
          <span class="grow" />
          <a v-if="calcLink" :href="calcLink" target="_blank" rel="noopener" class="small" data-tour="expo-plan-tool">{{ t('expoPlan.openTool') }} <Icon name="external" :size="12" /></a>
        </div>
        <div class="fleet">
          <span v-for="r in fleetRows(best.fleet)" :key="r.id" class="chip">{{ name(r.id) }} <b>{{ fmt(r.n) }}</b></span>
        </div>
        <p v-if="sends < wave" class="warn small"><Icon name="warning" :size="13" /> {{ t('expoPlan.fewer', { n: sends }) }}</p>
        <div v-if="gain" class="gain small">
          <template v-if="fleetRows(gain.build).length">
            <div>
              {{ t('expoPlan.toBuild') }} <b v-for="r in fleetRows(gain.build)" :key="r.id" class="home-ship">{{ name(r.id) }} {{ fmt(r.n) }}</b>
              <span class="muted"> · {{ t('expoPlan.buildCost', { n: short(gain.cost) }) }}</span>
            </div>
            <div v-if="gain.hours != null && gain.expeditions != null">
              <b class="pos">+{{ short(gain.perHour) }} {{ t('expoPlan.dsePerHour') }}</b> {{ t('expoPlan.gainAll') }}
              · {{ t('expoPlan.payback', { n: fmt(gain.expeditions), t: duration(Math.round(gain.hours * 3600)) }) }}
              <span v-if="useRemaining" :class="gain.expeditions <= deckLeft ? 'ok' : 'warn'"> · {{ t(gain.expeditions <= deckLeft ? 'expoPlan.paybackDeck' : 'expoPlan.paybackBeyond', { n: fmt(deckLeft) }) }}</span>
            </div>
            <div v-else class="warn">{{ t('expoPlan.noGain') }}</div>
          </template>
          <div v-else class="muted">{{ t(anyShips ? 'expoPlan.poolHave' : 'expoPlan.plannedUnused') }}</div>
        </div>
        <div class="kpis">
          <div><span class="lbl">{{ t('expoPlan.perHourAll') }}</span><b :class="ev.perHour >= 0 ? 'pos' : 'neg'">{{ short(ev.perHour * sends) }}</b><span class="muted small">{{ t('expoPlan.dsePerHour') }}</span></div>
          <div><span class="lbl">{{ t('expoPlan.perHourOne') }}</span><b>{{ short(ev.perHour) }}</b><span class="muted small">{{ t('expoPlan.dsePerHour') }}</span></div>
          <div><span class="lbl">{{ t('expoPlan.net') }}</span><b>{{ short(ev.expected.net) }}</b><span class="muted small">{{ t('expoPlan.netDetail', { gain: short(ev.expected.gain), loss: short(ev.expected.loss), fuel: short(ev.expected.fuel) }) }}</span></div>
          <div><span class="lbl">{{ t('expoPlan.duration') }}</span><b>{{ duration(Math.round(ev.hours * 3600)) }}</b><span class="muted small">{{ t('expoPlan.oneWay', { t: duration(Math.round(ev.trip.oneWay)) }) }}</span></div>
          <div :title="t('expoPlan.pointsTitle')"><span class="lbl">{{ t('expoPlan.points') }}</span><b :class="ev.points >= caps.resources ? 'pos' : 'warn'">{{ fmt(ev.points) }}</b><span class="muted small">/ {{ fmt(caps.resources) }}</span></div>
          <div :title="t('expoPlan.cargoKpiTitle')"><span class="lbl">{{ t('expoPlan.cargoKpi') }}</span><b>{{ short(ev.cargo) }}</b><span class="muted small">{{ t('expoPlan.bigFind', { n: short(ev.maxFind.Big) }) }}</span></div>
          <div><span class="lbl">{{ t('expoPlan.risk') }}</span><b>{{ pct(combatChance) }}</b><span class="muted small">{{ t('expoPlan.riskDetail', { hole: pct(holeChance) }) }}</span></div>
        </div>
        <p v-if="night" class="small" :class="night.reaches ? 'ok' : 'warn'">{{ night.text }}</p>
        <p v-if="!result?.battles" class="muted small">{{ t('expoPlan.noBattles') }}</p>
        <p v-if="useRemaining" class="muted small">{{ t('expoPlan.deckNote', { n: fmt(deckLeft), wave }) }}</p>
        <p v-if="Object.keys(homeLeft).length" class="muted small">
          {{ t('expoPlan.home') }} <span v-for="r in fleetRows(homeLeft)" :key="r.id" class="home-ship">{{ name(r.id) }} {{ fmt(r.n) }}</span>
        </p>
      </div>

      <Section :title="t('expoPlan.events')" store-key="expoPlan.events" :default-open="false" data-tour="expo-plan-events">
        <div class="table-wrap flat">
          <table class="data">
            <thead>
              <tr><th>{{ t('expeditions.event') }}</th><th class="num">{{ t('expoPlan.chance') }}</th><th class="num">{{ t('expoPlan.outcome') }}</th></tr>
            </thead>
            <tbody>
              <tr v-for="r in eventRows" :key="r.key">
                <td>{{ r.label }}<span v-if="r.win != null" class="muted small"> · {{ t('expoPlan.win', { p: fmt(r.win * 100) }) }}</span></td>
                <td class="num">{{ pct(r.chance) }}</td>
                <td class="num">
                  <span v-if="r.gain" class="pos">+{{ short(r.gain) }}</span>
                  <span v-if="r.loss" class="neg"> −{{ short(r.loss) }}</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </Section>

      <Section v-if="(result?.candidates.length ?? 0) > 1" :title="t('expoPlan.alternatives')" store-key="expoPlan.alternatives" :default-open="false" data-tour="expo-plan-alternatives">
        <div class="alts">
          <button v-for="(c, i) in result!.candidates" :key="i" class="alt" :class="{ active: i === picked }" @click="picked = i">
            <span class="alt-fleet">{{ fleetRows(c.fleet).map((r) => `${name(r.id)} ${fmt(r.n)}`).join(', ') }}</span>
            <span class="alt-val"><b>{{ short(c.evaluation.perHour) }}</b> {{ t('expoPlan.dsePerHour') }}</span>
            <span v-if="!c.meetsCap" class="warn small">{{ t('expoPlan.belowCap') }}</span>
            <span v-else-if="!c.meetsCargo && plan.cargo !== 'auto'" class="warn small">{{ t('expoPlan.lowCargo') }}</span>
          </button>
        </div>
      </Section>
    </template>
    <div v-else-if="running" class="card muted">{{ t('expoPlan.running') }}</div>
    <div v-else-if="result" class="card muted">{{ t('expoPlan.noFleet') }}</div>
  </template>
</template>

<style scoped>
.plan-input { display: flex; flex-direction: column; gap: 10px; margin-bottom: 12px; }
.grid { display: flex; flex-wrap: wrap; gap: 8px 16px; align-items: center; }
.grid label { display: inline-flex; align-items: center; gap: 6px; }
/* a select is as wide as its longest option (start position with name and points): never wider than the page */
.grid label { max-width: 100%; }
.plan-input select { min-width: 0; max-width: 100%; }
.use-row .seg { flex-wrap: wrap; max-width: 100%; }
.num-in { width: 64px; }
.pts-in { width: 120px; }
.target-in { width: 80px; }
.target-row { gap: 6px 10px; flex-wrap: wrap; }
.use-row { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.use-chip { min-height: 0; padding: 2px 10px; border-radius: 999px; font-size: 12px; color: var(--faint); text-decoration: line-through; }
.use-chip.on { color: var(--text); border-color: var(--accent); background: var(--accent-soft); text-decoration: none; }
.planned { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; }
.planned-in { width: 90px; }
.planned-x { min-height: 0; padding: 2px 8px; }
.gain { display: flex; flex-direction: column; gap: 3px; margin-bottom: 10px; padding: 8px 10px; border: 1px solid var(--border); border-radius: 8px; background: var(--surface-2); }
.result { margin-bottom: 12px; }
.result .head { gap: 10px; margin-bottom: 8px; }
.fleet { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 10px; }
.kpis { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 10px; margin: 6px 0 8px; }
.kpis > div { display: flex; flex-direction: column; gap: 1px; padding: 8px 10px; border: 1px solid var(--border); border-radius: 8px; background: var(--surface-2); }
.kpis .lbl { color: var(--muted); font-size: 12px; }
.kpis b { font-size: 17px; }
.home-ship + .home-ship::before { content: ', '; }
.alts { display: flex; flex-direction: column; gap: 6px; }
.alt { display: flex; flex-wrap: wrap; gap: 4px 12px; align-items: baseline; text-align: left; padding: 6px 10px; }
.alt.active { border-color: var(--accent); background: var(--accent-soft); }
.alt-fleet { flex: 1 1 260px; }
.alt-val { white-space: nowrap; }
@media (max-width: 799px) {
  .grid { gap: 8px 10px; }
  .grid label { flex-wrap: wrap; }
  .kpis { grid-template-columns: repeat(2, 1fr); }
}
</style>
