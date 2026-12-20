<script setup lang="ts">
import { distance, drivesFromResearch, fleetSaveReturns, shipSpeed, slowestShip, type FleetSaveReturn, type SaveTarget } from '@pr0hub/flight';
import { computed, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { uniApi } from '../api';
import type { ApiResponse, PlayerDetails, Schema } from '../apiTypes';
import { useMobile, useUni } from '../composables';
import { clockTime, dateTime, duration, flightCalcLink, name, type Coords3 } from '../format';
import { fleetShips, units } from '../units';
import Ticker from './Ticker.vue';

/**
 * When someone else's fleet save is back (math: `fleetSaveReturns` of @pr0hub/flight): the departure window comes from
 * the spy reports; target and slowest ship are assumptions the member picks. Targets are the player's planets and
 * moons (deploy: the fleet stays there; transport: it lands back home), the debris fields and free positions of its
 * system and the neighbouring ones (recycling or colonization, back home: the usual save without a free planet of
 * one's own, short and cheap) or own coordinates. The slowest ship starts from the player's known fleet, the drives from the newest
 * research known.
 */
const props = defineProps<{
  from: Coords3;
  playerId: number | null;
  departure: { from: number; to: number };
  /** research of the planet's spy reports (section 100); the player's newest known research is the fallback */
  research: Record<string, number>;
}>();
const { t } = useI18n();
const { ctx, uni } = useUni();
const mobile = useMobile();

type DebrisFields = ApiResponse<'/api/{uni}/debris-fields'>['fields'];
type FreeSystems = ApiResponse<'/api/{uni}/free-positions'>['systems'];
const player = ref<PlayerDetails | null>(null);
const known = ref<Schema<'PlayerFleet'> | null>(null);
const fields = ref<DebrisFields | null>(null);
const free = ref<FreeSystems | null>(null);
const loading = ref(true);
const error = ref<string | null>(null);

onMounted(async () => {
  const g = props.from[0];
  const [p, f, d, fp] = await Promise.allSettled([
    props.playerId != null ? uniApi<PlayerDetails>(uni.value, `/players/${props.playerId}`) : Promise.resolve(null),
    props.playerId != null ? uniApi<Schema<'PlayerFleet'>>(uni.value, `/players/${props.playerId}/fleet`) : Promise.resolve(null),
    uniApi<ApiResponse<'/api/{uni}/debris-fields'>>(uni.value, `/debris-fields?g=${g}`),
    uniApi<ApiResponse<'/api/{uni}/free-positions'>>(uni.value, `/free-positions?g=${g}`),
  ]);
  if (p.status === 'fulfilled') player.value = p.value;
  if (f.status === 'fulfilled') known.value = f.value;
  if (d.status === 'fulfilled') fields.value = d.value.fields;
  if (fp.status === 'fulfilled') free.value = fp.value.systems;
  const failed = [p, f, d, fp].find((x) => x.status === 'rejected') as PromiseRejectedResult | undefined;
  if (failed) error.value = String(failed.reason?.message ?? failed.reason);
  loading.value = false;
});

const research = computed<Record<string, number>>(() =>
  Object.keys(props.research).length ? props.research : (player.value?.research?.values ?? {}),
);
const drives = computed(() => drivesFromResearch(research.value));
const researchKnown = computed(() => Object.keys(research.value).length > 0);

/** ships with a drive, slowest first, for the choice of the slowest ship of the save */
const ships = computed(() =>
  fleetShips()
    .map((id) => ({ id, speed: shipSpeed(id, drives.value, units.value.drives) }))
    .filter((s) => s.speed > 0)
    .sort((a, b) => a.speed - b.speed),
);
const knownUnits = computed(() => known.value?.fleet?.units ?? known.value?.sum?.units ?? null);
/** the slowest ship of the player's known fleet, the large cargo without one */
const knownSlowest = computed(() => {
  const u = knownUnits.value;
  const fleet: Record<string, number> = {};
  if (u) for (const [id, n] of Object.entries(u)) if ((n ?? 0) > 0) fleet[id] = n as number;
  return slowestShip(fleet, drives.value, units.value.drives)?.id ?? null;
});
/** the member's choice; until then the known slowest ship or the large cargo */
const picked = ref<string | null>(null);
const ship = computed({ get: () => picked.value ?? knownSlowest.value ?? '203', set: (id: string) => (picked.value = id) });
const speed = computed(() => shipSpeed(ship.value, drives.value, units.value.drives));

/** systems apart (around the galaxy where the universe's systems are circular) */
const systemsApart = (s: number) => {
  const u = ctx.value!.universe.settings;
  const d = Math.abs(s - props.from[1]);
  return u.circularSystems ? Math.min(d, u.systems - d) : d;
};
/**
 * The player's planets and moons, then debris fields and free positions of the own system and its neighbours (one per
 * distance and kind, the flight time only depends on it), the nearest first.
 */
const targets = computed<SaveTarget[]>(() => {
  const u = ctx.value!.universe.settings;
  const [g] = props.from;
  const same = (c: Coords3) => c[0] === props.from[0] && c[1] === props.from[1] && c[2] === props.from[2];
  const dist = (x: SaveTarget) => distance(u, props.from, x.coords);
  const byDistance = (a: SaveTarget, b: SaveTarget) => dist(a) - dist(b);
  const bodies: SaveTarget[] = [];
  for (const p of player.value?.planets ?? []) {
    const c: Coords3 = [p.g, p.s, p.p];
    if (p.has_moon) bodies.push({ coords: c, type: 'moon', name: p.moon_name });
    if (!same(c)) bodies.push({ coords: c, type: 'planet', name: p.name });
  }
  const near: SaveTarget[] = [];
  // fields the galaxy shows now before those only seen in the last days
  for (const f of [...(fields.value?.[g] ?? [])].sort((a, b) => Number(b.sure) - Number(a.sure))) {
    if (systemsApart(f.s) <= 1) near.push({ coords: [g, f.s, f.p], type: 'debris' });
  }
  // the most recently seen system first: the position has to be free still when the fleet is sent
  for (const f of [...(free.value?.[g] ?? [])].sort((a, b) => b.seen - a.seen)) {
    if (systemsApart(f.s) <= 1) for (const p of f.free) near.push({ coords: [g, f.s, p], type: 'free' });
  }
  const seen = new Set<string>();
  const unique = near.filter((x) => {
    const k = `${x.type}:${dist(x)}`;
    return !seen.has(k) && !!seen.add(k);
  });
  return [...bodies.sort(byDistance), ...unique.sort(byDistance)];
});
const key = (x: SaveTarget) => `${x.type}:${x.coords.join(':')}`;
const label = (x: SaveTarget) =>
  `${x.type === 'moon' ? t('common.moon') + ' ' : x.type === 'debris' ? t('fleetsave.field') + ' ' : x.type === 'free' ? t('fleetsave.free') + ' ' : ''}${x.name ? x.name + ' ' : ''}[${x.coords.join(':')}]`;

/** chosen target: a key of `targets` or `custom` with own coordinates */
const chosen = ref('');
const custom = ref('');
watch(targets, (list) => {
  if (chosen.value && (chosen.value === 'custom' || list.some((x) => key(x) === chosen.value))) return;
  // the moon of the saved planet is the most likely save target, then the nearest debris field or free position
  const own = list.find((x) => x.type === 'moon' && x.coords.every((v, i) => v === props.from[i]));
  const pick = own ?? list.find((x) => x.type === 'debris' || x.type === 'free') ?? list[0];
  chosen.value = pick ? key(pick) : 'custom';
}, { immediate: true });
const customCoords = computed<Coords3 | null>(() => {
  const m = custom.value.match(/^\s*\[?\s*(\d+)\s*:\s*(\d+)\s*:\s*(\d+)\s*\]?\s*$/);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
});
const target = computed<SaveTarget | null>(() =>
  chosen.value === 'custom'
    ? customCoords.value && { coords: customCoords.value, type: 'planet' }
    : (targets.value.find((x) => key(x) === chosen.value) ?? null),
);
/** a deploy to an own body ends at the arrival; recycling only makes sense back home */
const stays = computed(() => target.value?.type === 'planet' || target.value?.type === 'moon');

const rows = computed<FleetSaveReturn[]>(() =>
  target.value && speed.value > 0
    ? fleetSaveReturns({ universe: ctx.value!.universe.settings, from: props.from, departure: props.departure, speed: speed.value, targets: [target.value] })
    : [],
);

/** a window of seconds: the date of its start, the clock time of its end */
const window = (w: { from: number; to: number }) => (w.to > w.from ? `${dateTime(w.from)} – ${clockTime(new Date(w.to * 1000), true)}` : dateTime(w.from));
const calc = (r: FleetSaveReturn) =>
  flightCalcLink(ctx.value!.universe.settings, props.from, r.target.coords, research.value, {
    m: 'flight', dep: props.departure.from, spd: r.speed / 10, ships: `${ship.value}:1`, mis: 'none',
  });
/** the next landing home still to come (the row to watch) */
const next = (now: number) => rows.value.filter((r) => r.home.to >= now).sort((a, b) => a.home.from - b.home.from)[0] ?? null;
</script>

<template>
  <div class="fsr">
    <p v-if="loading" class="muted small m-0">{{ t('common.loading') }}</p>
    <template v-else>
      <p v-if="error" class="warn small m-0">{{ error }}</p>
      <div class="fsr-form small">
        <label>
          {{ t('spyHistory.fleetSaveReturnTarget') }}
          <select v-model="chosen">
            <option v-for="x in targets" :key="key(x)" :value="key(x)">{{ label(x) }}</option>
            <option value="custom">{{ t('spyHistory.fleetSaveReturnCustom') }}</option>
          </select>
        </label>
        <input v-if="chosen === 'custom'" v-model="custom" class="fsr-coords" placeholder="1:100:8" />
        <label>
          {{ t('spyHistory.fleetSaveReturnShip') }}
          <select v-model="ship">
            <option v-for="s in ships" :key="s.id" :value="String(s.id)">{{ name(s.id) }}{{ String(s.id) === knownSlowest ? ' ★' : '' }}</option>
          </select>
        </label>
      </div>
      <p class="muted small fsr-note">
        {{ knownSlowest ? t('spyHistory.fleetSaveReturnKnown') : t('spyHistory.fleetSaveReturnUnknown') }}
        <span v-if="!researchKnown" class="warn">{{ t('spyHistory.fleetSaveReturnNoDrives') }}</span>
        {{ stays ? t('spyHistory.fleetSaveReturnBody') : target?.type === 'debris' ? t('spyHistory.fleetSaveReturnDebris') : target?.type === 'free' ? t('spyHistory.fleetSaveReturnFree') : '' }}
      </p>
      <Ticker v-if="rows.length" v-slot="{ now }">
        <div v-if="mobile" class="fsr-cards">
          <div v-for="r in rows" :key="r.speed" class="fsr-card small" :class="{ past: r.home.to < now, next: next(now) === r }">
            <div><b>{{ r.speed }} %</b> · {{ duration(Math.floor(r.duration)) }} · <a :href="calc(r)" target="_blank" rel="noopener">{{ t('spyHistory.fleetSaveReturnCalc') }}</a></div>
            <div class="mono">{{ t('spyHistory.fleetSaveReturnArrival') }}: {{ window(r.arrival) }}</div>
            <div class="mono">{{ t('spyHistory.fleetSaveReturnHome') }}: {{ window(r.home) }}</div>
          </div>
        </div>
        <div v-else class="scroll-x">
          <table class="data fsr-table">
            <thead>
              <tr>
                <th class="num">{{ t('fleetsave.speed') }}</th>
                <th class="num">{{ t('spyHistory.fleetSaveReturnFlight') }}</th>
                <th>{{ t('spyHistory.fleetSaveReturnArrival') }}</th>
                <th>{{ t('spyHistory.fleetSaveReturnHome') }}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="r in rows" :key="r.speed" :class="{ past: r.home.to < now, next: next(now) === r }">
                <td class="num">{{ r.speed }} %</td>
                <td class="num mono small">{{ duration(Math.floor(r.duration)) }}</td>
                <td class="mono small" :class="{ muted: r.arrival.to < now }">{{ window(r.arrival) }}</td>
                <td class="mono small">
                  {{ window(r.home) }}
                  <span v-if="r.home.from > now" class="muted"> ({{ t('fleetsave.in', { time: duration(r.home.from - now) }) }})</span>
                </td>
                <td class="small"><a :href="calc(r)" target="_blank" rel="noopener">{{ t('spyHistory.fleetSaveReturnCalc') }}</a></td>
              </tr>
            </tbody>
          </table>
        </div>
      </Ticker>
      <p v-else-if="chosen === 'custom' && !customCoords" class="muted small m-0">{{ t('spyHistory.fleetSaveReturnEnter') }}</p>
    </template>
  </div>
</template>

<style scoped>
.fsr { margin: 6px 0 10px; }
.fsr-form { display: flex; flex-wrap: wrap; gap: 8px 16px; align-items: center; }
.fsr-form label { display: flex; gap: 6px; align-items: center; }
.fsr-coords { width: 9em; }
.fsr-note { margin: 6px 0; }
.fsr-table td { white-space: nowrap; }
.fsr-cards { display: flex; flex-direction: column; gap: 6px; }
.fsr-card { display: flex; flex-direction: column; gap: 2px; padding: 6px 8px; border-radius: 6px; background: var(--surface-2); }
tr.past, .fsr-card.past { opacity: 0.5; }
tr.next td, .fsr-card.next { background: var(--surface-2); font-weight: 600; }
</style>
