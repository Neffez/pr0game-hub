<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { readError, uniApi } from '../api';
import { CLAIM_KINDS, CLAIM_MINUTES, claimOf, loadClaims, remaining } from '../claims';
import { planetComments } from '../comments';
import { farmMarkOf, toggleFarmMark } from '../farmMarks';
import { useUni } from '../composables';
import { coords, distance, flightCalcLink, fmt, ipmCalcLink, ipmStart, moonCalcLink, type Coords3 } from '../format';
import ActionMenu, { type MenuItem } from './ActionMenu.vue';
import Icon from './Icon.vue';

/**
 * Action menu for a planet/moon: links into the game, the flight, IPM and (moons) moon destruction calculators and the
 * spy history; claiming the target; the own farm list. `diameter` is the moon's diameter from the galaxy view. For a debris field
 * (`type` debris): recycling in the game, the flight time, the galaxy and a claim for recycling.
 */
const props = defineProps<{ g: number; s: number; p: number; type: 'planet' | 'moon' | 'debris'; from?: Coords3 | null; label?: string; diameter?: number | null }>();
const debris = computed(() => props.type === 'debris');

const { t } = useI18n();
const { ctx, uni } = useUni();

const settings = computed(() => ctx.value!.universe.settings);
const gameUrl = computed(() => settings.value.gameUrl?.replace(/\/?$/, '/') ?? '');
const target = computed<Coords3>(() => [props.g, props.s, props.p]);

/** Start for the flight time: given origin, otherwise the nearest own planet (empire page). */
const start = computed<{ c: Coords3; label: string } | null>(() => {
  if (props.from) return { c: props.from, label: coords(...props.from) };
  let best: { c: Coords3; label: string; d: number } | null = null;
  for (const pl of ctx.value?.own?.planets ?? []) {
    const c: Coords3 = [pl.coords.g, pl.coords.s, pl.coords.p];
    const d = distance(settings.value, c, target.value);
    if (!best || d < best.d) best = { c, label: `${pl.name} ${coords(...c)}`, d };
  }
  return best;
});

const fleet = (mission: number) =>
  `${gameUrl.value}game.php?page=fleetTable&galaxy=${props.g}&system=${props.s}&planet=${props.p}&planettype=${props.type === 'moon' ? 3 : props.type === 'debris' ? 2 : 1}&target_mission=${mission}`;

const items = computed(() => {
  const list: MenuItem[] = [];
  if (debris.value) {
    if (gameUrl.value) list.push({ label: t('actions.recycle'), href: fleet(8), hint: t('actions.fleetPage') });
    list.push({
      label: t('actions.flightTime'),
      href: flightCalcLink(settings.value, start.value?.c ?? null, target.value, ctx.value?.own?.research),
      hint: start.value ? t('actions.flightFrom', { from: start.value.label }) : t('actions.flightNoStart'),
    });
    if (gameUrl.value) list.push({ label: t('actions.galaxy'), href: `${gameUrl.value}game.php?page=galaxy&galaxy=${props.g}&system=${props.s}`, hint: t('actions.inGame') });
    return list;
  }
  if (gameUrl.value) {
    list.push({ label: t('actions.spy'), href: fleet(6), hint: t('actions.fleetPage') });
    list.push({ label: t('actions.attack'), href: fleet(1), hint: t('actions.fleetPage') });
  }
  list.push({
    label: t('actions.flightTime'),
    href: flightCalcLink(settings.value, start.value?.c ?? null, target.value, ctx.value?.own?.research),
    hint: start.value ? t('actions.flightFrom', { from: start.value.label }) : t('actions.flightNoStart'),
  });
  const ipmFrom = ipmStart(settings.value, ctx.value?.own?.planets, target.value);
  list.push({
    label: t('actions.ipm'),
    href: ipmCalcLink(settings.value, {
      from: ipmFrom?.c ?? null, silo: ipmFrom?.silo, missiles: ipmFrom?.ipm, to: target.value, moon: props.type === 'moon', research: ctx.value?.own?.research,
    }),
    hint: ipmFrom ? t('actions.ipmFrom', { from: coords(...ipmFrom.c), silo: ipmFrom.silo, n: ipmFrom.ipm }) : t('actions.ipmNoStart'),
  });
  if (props.type === 'moon') {
    list.push({
      label: t('actions.moonDestruction'),
      // the label is the moon's name unless it is the generic "moon"
      href: moonCalcLink(settings.value, target.value, { name: props.label !== t('common.moon') ? props.label : null, diameter: props.diameter }),
      hint: props.diameter ? t('actions.moonDiameter', { n: fmt(props.diameter) }) : t('actions.moonNoDiameter'),
    });
  }
  const marked = farmMarkOf(props.g, props.s, props.p, props.type);
  list.push({
    label: marked ? t('farmMarks.remove') : t('farmMarks.add'),
    hint: t('farmMarks.hint'),
    onClick: () => claimRequest(() => toggleFarmMark(uni.value, props.g, props.s, props.p, props.type as 'planet' | 'moon')),
  });
  list.push({ label: t('actions.planAttack'), to: { path: `/${uni.value}/raid-planner`, query: { new: `${props.g}:${props.s}:${props.p}`, type: props.type } } });
  if (gameUrl.value) list.push({ label: t('actions.galaxy'), href: `${gameUrl.value}game.php?page=galaxy&galaxy=${props.g}&system=${props.s}`, hint: t('actions.inGame') });
  const comments = planetComments(props.g, props.s, props.p, props.type as 'planet' | 'moon');
  list.push({
    label: comments ? t('actions.spyHistoryComments', { n: comments }) : t('actions.spyHistory'),
    to: { path: `/${uni.value}/spy`, query: { c: `${props.g}:${props.s}:${props.p}`, type: props.type } },
  });
  return list;
});

/** Claim of this target (by anyone in the alliance); shown on the button and managed in the menu. */
const claim = computed(() => claimOf(props.g, props.s, props.p, props.type));
const mine = computed(() => claim.value?.user_id === ctx.value?.me.id);
const farmMark = computed(() => (debris.value ? null : farmMarkOf(props.g, props.s, props.p, props.type)));
const commentCount = computed(() => (debris.value ? 0 : planetComments(props.g, props.s, props.p, props.type as 'planet' | 'moon')));
const isAdmin = computed(() => ctx.value?.group.role === 'admin' || ctx.value?.me.isAdmin);
const kinds = computed(() => (debris.value ? (['recycle'] as const) : CLAIM_KINDS));
const kind = ref<(typeof CLAIM_KINDS)[number] | 'recycle'>(props.type === 'debris' ? 'recycle' : 'farm');
const minutes = ref(120);
const note = ref('');
const claimError = ref('');

async function claimRequest(fn: () => Promise<unknown>) {
  claimError.value = '';
  try {
    await fn();
    await loadClaims(uni.value);
  } catch (e) {
    claimError.value = readError(e);
  }
}
const claimTarget = (force = false) =>
  claimRequest(() =>
    uniApi(uni.value, '/claims', {
      body: { g: props.g, s: props.s, p: props.p, type: props.type, kind: kind.value, minutes: minutes.value, note: note.value, force },
    }),
  );
const extend = () => claimRequest(() => uniApi(uni.value, `/claims/${claim.value!.id}`, { method: 'PUT', body: { minutes: minutes.value } }));
const release = () => claimRequest(() => uniApi(uni.value, `/claims/${claim.value!.id}`, { method: 'DELETE' }));
const durationLabel = (m: number) => (m < 60 ? `${m} min` : `${m / 60} h`);
</script>

<template>
  <span
    v-if="claim"
    class="claim-flag"
    :class="{ mine }"
    :title="t('claims.by', { name: claim.member, kind: t(`claims.kinds.${claim.kind}`), left: remaining(claim) }) + (claim.note ? ` – ${claim.note}` : '')"
    ><Icon name="target" :size="12" /> {{ mine ? t('claims.you') : claim.member }}</span
  >
  <span v-if="farmMark" class="mark-flag" :title="t('farmMarks.on')"><Icon name="flag" :size="12" /></span>
  <RouterLink
    v-if="commentCount"
    class="comment-flag"
    :to="{ path: `/${uni}/spy`, query: { c: `${g}:${s}:${p}`, type } }"
    :title="t('comments.count', { n: commentCount }, commentCount)"
    ><Icon name="comment" :size="12" /> {{ commentCount }}</RouterLink
  >
  <ActionMenu :items="items" :title="label ?? t('common.actions')" @opened="claimError = ''">
    <template #button="{ open, toggle }">
      <button
        type="button"
        class="actions-btn"
        :class="{ active: open }"
        :title="t('common.actions')"
        :aria-expanded="open"
        @click.stop="toggle"
      >
        <Icon v-if="label && type === 'moon'" name="moon" :size="12" />{{ label ?? t('common.actions') }}
        <Icon name="chevronDown" :size="12" />
      </button>
    </template>
    <div class="claim-box">
      <template v-if="claim">
        <div class="small">
          <Icon name="target" :size="12" /> {{ t('claims.by', { name: mine ? t('claims.you') : claim.member, kind: t(`claims.kinds.${claim.kind}`), left: remaining(claim) }) }}
          <div v-if="claim.note" class="hint-text">{{ claim.note }}</div>
        </div>
        <div v-if="mine || isAdmin" class="claim-row">
          <select v-model.number="minutes" :aria-label="t('claims.duration')">
            <option v-for="m in CLAIM_MINUTES" :key="m" :value="m">{{ durationLabel(m) }}</option>
          </select>
          <button @click="extend">{{ t('claims.extend') }}</button>
          <button @click="release">{{ t('claims.release') }}</button>
        </div>
      </template>
      <template v-if="!claim || (!mine && isAdmin)">
        <div class="claim-row">
          <select v-model="kind" :aria-label="t('claims.kind')">
            <option v-for="k in kinds" :key="k" :value="k">{{ t(`claims.kinds.${k}`) }}</option>
          </select>
          <select v-model.number="minutes" :aria-label="t('claims.duration')">
            <option v-for="m in CLAIM_MINUTES" :key="m" :value="m">{{ durationLabel(m) }}</option>
          </select>
        </div>
        <input v-model="note" maxlength="200" :placeholder="t('claims.note')" />
        <button class="primary" @click="claimTarget(!!claim)">{{ claim ? t('claims.takeOver') : t('claims.claim') }}</button>
      </template>
      <div v-if="claimError" class="error small">{{ claimError }}</div>
    </div>
  </ActionMenu>
</template>

<style scoped>
.actions-btn { display: inline-flex; align-items: center; gap: 4px; padding: 1px 8px; font-size: 12px; white-space: nowrap; }
.actions-btn.active { border-color: var(--accent); color: var(--accent); }
.hint-text { display: block; font-size: 11px; color: var(--muted); }
.claim-flag { margin-right: 4px; font-size: 11px; color: var(--warn); white-space: nowrap; }
.claim-flag.mine { color: var(--pos); }
.mark-flag { margin-right: 4px; font-size: 11px; color: var(--accent); }
.comment-flag { margin-right: 4px; font-size: 11px; color: var(--info); white-space: nowrap; }
.claim-box { display: flex; flex-direction: column; gap: 6px; margin-top: 4px; padding: 8px 10px 6px; border-top: 1px solid var(--border); }
.claim-row { display: flex; gap: 6px; }
.claim-row > * { flex: 1; min-width: 0; }
@media (max-width: 800px) {
  .actions-btn { padding: 4px 10px; }
}
</style>
