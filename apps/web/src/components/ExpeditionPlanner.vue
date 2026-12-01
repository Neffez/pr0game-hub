<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { applyShipChoice, capTier, DEFAULT_RATES, fleetPoints, isEscortShip, nextDeck, nextTime, perExpedition, shipAllowed, waveDepletion, type Candidate, type EventOutcome, type Fleet, type NightTrip } from '@pr0hub/expedition';
import { DEFAULT_DECK } from '@pr0hub/core/deck';
import type { ApiResponse, Deck, Expeditions, Imperium, Stats } from '../apiTypes';
import { uniApi } from '../api';
import { nowSec } from '../clock';
import { useStored, useUni } from '../composables';
import { tables, useLiveReload } from '../live';
import { useAutoTour } from '../tours';
import { units, unitsLinkValue } from '../units';
import { coords, currentMarketRate, duration, EVENT_LABEL, expoCalcUrl, fmt, name, short, SIZE_LABEL } from '../format';
import {
  addFleet,
  DEFAULT_PLAN,
  escortShips,
  expeditionLimit,
  expoCalcLink,
  FREE_TRAFFIC,
  groupTraffic,
  pickTarget,
  planTrip,
  pointsOf,
  remainingCards,
  startBodies,
  type PlanJob,
  type PlanSettings,
} from '../expeditionPlan';
import type { PlanResult } from '../expeditionPlan.worker';
import Icon from './Icon.vue';
import Section from './Section.vue';

/**
 * Expedition planner (tab of the expeditions page): the best expedition fleet out of the own ships for the next wave
 * of expeditions, with its expected yield per hour. Ships of the newest empire page (and of own expeditions on their
 * way back), the first player's points of the synced statistics, the cards left in the own deck and the group's
 * expeditions of the last 24 hours per system; the search and the battles run in a Web Worker.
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
      // the list holds at most 300 expeditions: enough for one group's last 24 hours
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

const research = computed<Record<string, number>>(() => imperium.value?.empire?.data.research ?? {});
const bodies = computed(() => (imperium.value ? startBodies(imperium.value, units.value) : []));
const body = computed(() => bodies.value.find((b) => b.key === plan.value.start) ?? bodies.value[0] ?? null);
const ships = computed<Fleet>(() => (body.value ? (plan.value.flying ? addFleet(body.value.ships, body.value.flying) : body.value.ships) : {}));
const flyingCount = computed(() => Object.values(body.value?.flying ?? {}).reduce((s, n) => s + n, 0));

/** First player's total points: the synced statistics, or the member's own value. */
const syncedTop = computed(() => {
  const rows = stats.value?.rows ?? [];
  const first = rows.find((r) => r.rank === 1);
  return first ? { points: first.points, name: first.name } : null;
});
const topPoints = computed(() => plan.value.topPoints ?? syncedTop.value?.points ?? 0);
const caps = computed(() => capTier(topPoints.value));

/** Expedition slots: the research's limit; the wave takes all of them (with returning ships) or the free ones. */
const slotMax = computed(() => props.slots?.expeditions.max ?? expeditionLimit(research.value));
const slotsFree = computed(() => Math.max(0, slotMax.value - (props.slots?.expeditions.used ?? 0)));
const wave = computed(() => Math.max(1, plan.value.slots ?? (plan.value.flying ? slotMax.value : slotsFree.value) ?? 1));

const traffic = computed(() => groupTraffic(expeditions.value?.list ?? []));
const target = computed<[number, number] | null>(() => {
  if (!body.value) return null;
  const manual = plan.value.target?.match(/^(\d+):(\d+)$/);
  if (manual) return [Number(manual[1]), Number(manual[2])];
  return pickTarget(body.value.coords, traffic.value, wave.value, ctx.value!.universe.settings);
});
const known = computed(() => (target.value ? (traffic.value.get(target.value.join(':')) ?? 0) : 0));
const startKnown = computed(() => (body.value ? (traffic.value.get(`${body.value.coords[0]}:${body.value.coords[1]}`) ?? 0) : 0));

const fullDeck = computed(() => (ctx.value!.universe.deck?.length ? ctx.value!.universe.deck : DEFAULT_DECK) as typeof DEFAULT_DECK);
const deckLeft = computed(() => deck.value?.state.remainingTotal ?? 0);
const useRemaining = computed(() => plan.value.deck === 'remaining' && !!deck.value && deckLeft.value > 0);
const rate = computed(() => currentMarketRate());
/** The ships of one expedition after the member's choice of ships, and the ships that fill up. */
const choice = computed(() => applyShipChoice(perExpedition(ships.value, wave.value), plan.value.use, units.value));
/** Chips of the ships at hand (without the probe, it has its own switch). */
const useChips = computed(() =>
  Object.keys(ships.value)
    .filter((id) => ships.value[id] > 0 && Number(id) !== 210)
    .map((id) => ({ id: Number(id), on: shipAllowed(id, plan.value.use, units.value), escort: isEscortShip(id) })),
);
const toggleUse = (id: number) => set('use', { ...plan.value.use, [id]: !shipAllowed(id, plan.value.use, units.value) });
const escorts = computed(() => escortShips(choice.value.available));
const holdBlocks = computed(() => Array.from({ length: Math.max(1, research.value[124] ?? 1) }, (_, i) => i + 1));

// ------------------------------------------------- search in the worker
const result = shallowRef<PlanResult | null>(null);
const running = ref(false);
const picked = ref(0);
let worker: Worker | null = null;
let jobId = 0;
let timer: ReturnType<typeof setTimeout> | undefined;

function job(): PlanJob | null {
  if (!body.value || !target.value || !topPoints.value) return null;
  const { available, fillers } = choice.value;
  if (!fleetPoints(available, units.value)) return null;
  const p = plan.value;
  const r = rate.value;
  const raw: PlanJob = {
    id: ++jobId,
    available,
    goal: p.cargo === 'auto' && p.goal === 'cheapest' ? 'perHour' : p.goal,
    cargo: p.goal === 'cheapest' && p.cargo === 'auto' ? 'Big' : p.cargo,
    probe: p.probe,
    lead: p.lead,
    fillers,
    settings: {
      topPoints: topPoints.value,
      deck: useRemaining.value ? nextDeck(remainingCards(deck.value!.state.cards), wave.value, fullDeck.value) : fullDeck.value,
      depleted: waveDepletion(known.value, wave.value),
      rates: r ? { metal: r.m, crystal: r.k } : DEFAULT_RATES,
    },
    trip: planTrip(ctx.value!.universe.settings, body.value.coords, target.value, research.value, p.hold, p.speed),
    night: p.night ? { start: nowSec(), wake: nextTime(p.night, nowSec()), maxBlock: holdBlocks.value.length } : null,
    research: research.value,
    bigShields: !!ctx.value!.universe.settings.bigShields,
    units: JSON.parse(units.value.key),
    runs: 20,
  };
  // reactive proxies cannot be posted
  return JSON.parse(JSON.stringify(raw));
}

function run() {
  const j = job();
  worker?.terminate();
  worker = null;
  if (!j) {
    result.value = null;
    running.value = false;
    return;
  }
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

const inputs = computed(() => JSON.stringify([plan.value, body.value?.key, ships.value, topPoints.value, target.value, known.value, wave.value, useRemaining.value, deck.value?.state.remainingTotal, rate.value, research.value]));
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
  for (const [id, n] of Object.entries(ships.value)) {
    const left = n - (best.value.fleet[id] ?? 0) * wave.value;
    if (left > 0) out[id] = left;
  }
  return out;
});
const sends = computed(() => (best.value ? Math.min(wave.value, ...fleetRows(best.value.fleet).map((r) => Math.floor((ships.value[r.id] ?? 0) / r.n))) : 0));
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
    lead: p.lead,
    use: p.use,
    slots: wave.value,
    rate: rate.value,
    units: unitsLinkValue(),
  });
});

const leadValue = (v: string): PlanSettings['lead'] => (v === 'auto' || v === 'none' ? v : Number(v));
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
            <option value="none">{{ t('expoPlan.leadNone') }}</option>
            <option v-for="id in escorts" :key="id" :value="String(id)">{{ name(id) }}</option>
          </select>
        </label>
        <label class="check" :title="t('expoPlan.nightTitle')" data-tour="expo-plan-night">
          <input type="checkbox" :checked="!!plan.night" @change="set('night', ($event.target as HTMLInputElement).checked ? nightTime || '07:00' : null)" /> {{ t('expoPlan.night') }}
          <input v-if="plan.night" type="time" :value="plan.night" @change="onNightTime" />
        </label>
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

    <div v-if="!topPoints" class="card muted">{{ t('expoPlan.noTop') }}</div>
    <div v-else-if="!fleetPoints(choice.available, units)" class="card muted">{{ t('expoPlan.noShips') }}</div>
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
  </template>
</template>

<style scoped>
.plan-input { display: flex; flex-direction: column; gap: 10px; margin-bottom: 12px; }
.grid { display: flex; flex-wrap: wrap; gap: 8px 16px; align-items: center; }
.grid label { display: inline-flex; align-items: center; gap: 6px; }
.num-in { width: 64px; }
.pts-in { width: 120px; }
.target-in { width: 80px; }
.target-row { gap: 6px 10px; flex-wrap: wrap; }
.use-row { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.use-chip { min-height: 0; padding: 2px 10px; border-radius: 999px; font-size: 12px; color: var(--faint); text-decoration: line-through; }
.use-chip.on { color: var(--text); border-color: var(--accent); background: var(--accent-soft); text-decoration: none; }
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
