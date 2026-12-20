<script setup lang="ts">
/**
 * Pirate base raids (tab of the raid page): the members' fights at their pirate bases (PvE, kept out of the raid
 * statistics and the rank badge) and the recycling of the bases' debris, in a time range, for the whole alliance or
 * one member.
 */
import type { PirateRaids, RaidReport } from '../apiTypes';
import { nowSec } from '../clock';
import RankInsignia from './RankInsignia.vue';
import ShowMore from './ShowMore.vue';
import MemberSelect from './MemberSelect.vue';
import Section from './Section.vue';
import Hint from './Hint.vue';
import SortBar from './SortBar.vue';
import SortMark from './SortMark.vue';
import RangePicker from './RangePicker.vue';
import { computed, onMounted, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { uniApi } from '../api';
import { fieldOf, useLoader, useStored, useUni, useMobile, useSort, vStack, useLimit } from '../composables';
import { tables, useLiveReload } from '../live';
import { coords, dateTime, fmt, name, short } from '../format';

const { t, te } = useI18n();
const { uni, ctx } = useUni();
const mobile = useMobile();
const days = useStored('pirateRaids.days', 30);
/** null = whole alliance, otherwise one member */
const member = useStored<number | null>('pirateRaids.member', null);

const { data, error, load } = useLoader<PirateRaids>(() => uniApi<PirateRaids>(uni.value, `/pirate-raids?from=${nowSec() - days.value * 86400}`));
onMounted(load);
useLiveReload(load, tables('battle_reports', 'combat_reports', 'recycle_reports'));
watch(days, load);

type PerUser = PirateRaids['perUser'][number];
const total = (u: Pick<PerUser, 'metal' | 'crystal' | 'deuterium'>) => u.metal + u.crystal + u.deuterium;
const shown = (userId: number | null) => member.value == null || userId === member.value;

const gameUrl = computed(() => ctx.value?.universe.settings.gameUrl?.replace(/\/?$/, '/') ?? '');
const inGame = (r: RaidReport) => !!gameUrl.value && /^[0-9a-f]{32}$/i.test(r.report_id ?? '');
const reportLink = (r: RaidReport) => `${gameUrl.value}game.php?page=raport&raport=${r.report_id}`;

const perUserRows = computed(() => (data.value?.perUser ?? []).filter((u) => shown(u.userId)));
const perUserSort = useSort(
  perUserRows,
  (u, k) => (k === 'name' ? u.username : k === 'total' ? total(u) : k === 'perRaid' ? total(u) / u.raids : fieldOf(u, k)),
  'total',
);
const perUser = perUserSort.sorted;
const sum = computed(() =>
  perUser.value.reduce(
    (s, u) => ({
      raids: s.raids + u.raids, wins: s.wins + u.wins, metal: s.metal + u.metal, crystal: s.crystal + u.crystal,
      deuterium: s.deuterium + u.deuterium, lost: s.lost + u.lost, destroyed: s.destroyed + u.destroyed, debris: s.debris + u.debris,
    }),
    { raids: 0, wins: 0, metal: 0, crystal: 0, deuterium: 0, lost: 0, destroyed: 0, debris: 0 },
  ),
);

const reports = computed(() => (data.value?.reports ?? []).filter((r) => shown(r.user_id)));
const reportSort = useSort(
  reports,
  (r, k) => {
    if (k === 'player') return r.username;
    if (k === 'target') return r.g * 1e6 + r.s * 100 + r.p;
    if (k === 'outcome') return r.outcome ?? null;
    if (k === 'loot') return r.loot_metal + r.loot_crystal + r.loot_deuterium;
    if (k === 'debris') return r.debris_metal + r.debris_crystal;
    return r[k === 'time' ? 'time' : k === 'lostA' ? 'lost_attacker' : 'lost_defender'];
  },
  'time',
);
const reportsLimit = useLimit(reportSort.sorted);

const recyclerRows = computed(() => (data.value?.recyclePerUser ?? []).filter((u) => shown(u.userId)));
const recyclerSort = useSort(
  recyclerRows,
  (u, k) => (k === 'name' ? u.username : k === 'total' ? u.metal + u.crystal : k === 'perRun' ? (u.metal + u.crystal) / u.runs : fieldOf(u, k)),
  'total',
);
const recyclers = recyclerSort.sorted;
const recycleSum = computed(() =>
  recyclers.value.reduce(
    (s, u) => ({ runs: s.runs + u.runs, metal: s.metal + u.metal, crystal: s.crystal + u.crystal, left: s.left + u.left }),
    { runs: 0, metal: 0, crystal: 0, left: 0 },
  ),
);

const opts = (list: [string, string][]) => computed(() => list.map(([key, label]) => ({ key, label })));
const perUserOptions = opts([['name', t('common.player')], ['raids', t('raids.count')], ['wins', t('pirateRaids.wins')], ['metal', name(901)], ['crystal', name(902)], ['deuterium', t('game.deutShort')], ['total', t('common.total')], ['perRaid', t('raids.perRaid')], ['lost', t('raids.losses')], ['destroyed', t('pirateRaids.destroyed')], ['debris', t('game.debrisShort')]]);
const reportOptions = opts([['time', t('common.time')], ['player', t('common.player')], ['target', t('pirateRaids.base')], ['outcome', t('raids.result')], ['loot', t('raids.loot')], ['lostA', t('raids.lostAttacker')], ['lostD', t('pirateRaids.destroyed')], ['debris', t('game.debrisShort')]]);
const recyclerOptions = opts([['name', t('common.player')], ['runs', t('raids.runs')], ['metal', name(901)], ['crystal', name(902)], ['total', t('common.total')], ['perRun', t('raids.perRun')], ['left', t('raids.leftInDebris')]]);
</script>

<template>
  <div class="card row" data-tour="raids-pirates-filter">
    <RangePicker v-model="days" />
    <MemberSelect v-model="member" :all-label="t('raids.wholeAlliance')" />
  </div>
  <div v-if="error" class="error">{{ error }}</div>
  <template v-if="data">
    <Section data-tour="raids-pirates-players" :title="t('raids.perPlayer')" :card="false" :level="2" store-key="pirateRaids.players">
    <template #hint><Hint>{{ t('pirateRaids.hint', { p: data.position }) }}</Hint></template>
    <SortBar v-if="mobile" v-model:desc="perUserSort.descending.value" :sort-key="perUserSort.key.value" :options="perUserOptions" @sort="perUserSort.sortBy" />
    <div class="table-wrap flat">
      <table v-stack class="data">
        <thead>
          <tr><th class="sortable" @click="perUserSort.sortBy('name')">{{ t('common.player') }}<SortMark :dir="perUserSort.direction('name')" /></th><th class="sortable num" @click="perUserSort.sortBy('raids')">{{ t('raids.count') }}<SortMark :dir="perUserSort.direction('raids')" /></th><th class="sortable num" @click="perUserSort.sortBy('wins')">{{ t('pirateRaids.wins') }}<SortMark :dir="perUserSort.direction('wins')" /></th><th class="sortable num" @click="perUserSort.sortBy('metal')">{{ name(901) }}<SortMark :dir="perUserSort.direction('metal')" /></th><th class="sortable num" @click="perUserSort.sortBy('crystal')">{{ name(902) }}<SortMark :dir="perUserSort.direction('crystal')" /></th><th class="sortable num" @click="perUserSort.sortBy('deuterium')">{{ t('game.deutShort') }}<SortMark :dir="perUserSort.direction('deuterium')" /></th><th class="sortable num" @click="perUserSort.sortBy('total')">{{ t('common.total') }}<SortMark :dir="perUserSort.direction('total')" /></th><th class="sortable num" @click="perUserSort.sortBy('perRaid')">{{ t('raids.perRaid') }}<SortMark :dir="perUserSort.direction('perRaid')" /></th><th class="sortable num" @click="perUserSort.sortBy('lost')">{{ t('raids.losses') }}<SortMark :dir="perUserSort.direction('lost')" /></th><th class="sortable num" @click="perUserSort.sortBy('destroyed')">{{ t('pirateRaids.destroyed') }}<SortMark :dir="perUserSort.direction('destroyed')" /></th><th class="sortable num" @click="perUserSort.sortBy('debris')">{{ t('game.debrisShort') }}<SortMark :dir="perUserSort.direction('debris')" /></th></tr>
        </thead>
        <tbody>
          <tr v-for="u in perUser" :key="u.userId ?? u.username ?? ''">
            <td>{{ u.username }}<span v-if="u.userId === ctx!.me.id" class="faint small"> {{ t('raids.you') }}</span></td>
            <td class="num">{{ u.raids }}</td>
            <td class="num">{{ u.wins }}</td>
            <td class="num">{{ short(u.metal) }}</td>
            <td class="num">{{ short(u.crystal) }}</td>
            <td class="num">{{ short(u.deuterium) }}</td>
            <td class="num"><b>{{ short(total(u)) }}</b></td>
            <td class="num">{{ short(total(u) / u.raids) }}</td>
            <td class="num neg">{{ short(u.lost) }}</td>
            <td class="num">{{ short(u.destroyed) }}</td>
            <td class="num">{{ short(u.debris) }}</td>
          </tr>
          <tr v-if="perUser.length > 1" style="font-weight: 600">
            <td>{{ t('raids.allianceTotal') }}</td>
            <td class="num">{{ sum.raids }}</td>
            <td class="num">{{ sum.wins }}</td>
            <td class="num">{{ short(sum.metal) }}</td>
            <td class="num">{{ short(sum.crystal) }}</td>
            <td class="num">{{ short(sum.deuterium) }}</td>
            <td class="num">{{ short(total(sum)) }}</td>
            <td class="num">{{ sum.raids ? short(total(sum) / sum.raids) : '' }}</td>
            <td class="num neg">{{ short(sum.lost) }}</td>
            <td class="num">{{ short(sum.destroyed) }}</td>
            <td class="num">{{ short(sum.debris) }}</td>
          </tr>
          <tr v-if="!perUser.length"><td colspan="11" class="muted">{{ t('pirateRaids.none') }}</td></tr>
        </tbody>
      </table>
    </div>
    </Section>

    <Section data-tour="raids-pirates-reports" :title="t('raids.reports')" :count="reports.length" :card="false" :level="2" store-key="pirateRaids.reports">
    <SortBar v-if="mobile" v-model:desc="reportSort.descending.value" :sort-key="reportSort.key.value" :options="reportOptions" @sort="reportSort.sortBy" />
    <div class="table-wrap">
      <table v-stack="3" class="data">
        <thead>
          <tr><th class="sortable" @click="reportSort.sortBy('time')">{{ t('common.time') }}<SortMark :dir="reportSort.direction('time')" /></th><th class="sortable" @click="reportSort.sortBy('player')">{{ t('common.player') }}<SortMark :dir="reportSort.direction('player')" /></th><th class="sortable" @click="reportSort.sortBy('target')">{{ t('pirateRaids.base') }}<SortMark :dir="reportSort.direction('target')" /></th><th class="sortable" @click="reportSort.sortBy('outcome')">{{ t('raids.result') }}<SortMark :dir="reportSort.direction('outcome')" /></th><th class="sortable num" @click="reportSort.sortBy('loot')">{{ t('raids.loot') }}<SortMark :dir="reportSort.direction('loot')" /></th><th class="sortable num" @click="reportSort.sortBy('lostA')">{{ t('raids.lostAttacker') }}<SortMark :dir="reportSort.direction('lostA')" /></th><th class="sortable num" @click="reportSort.sortBy('lostD')">{{ t('pirateRaids.destroyed') }}<SortMark :dir="reportSort.direction('lostD')" /></th><th class="sortable num" @click="reportSort.sortBy('debris')">{{ t('game.debrisShort') }}<SortMark :dir="reportSort.direction('debris')" /></th></tr>
        </thead>
        <tbody>
          <tr v-for="r in reportsLimit.shown.value" :key="r.id">
            <td class="small">{{ dateTime(r.time) }}</td>
            <td><RankInsignia :name="r.username" />{{ r.username }}</td>
            <td class="mono">{{ coords(r.g, r.s, r.p) }}</td>
            <td class="small">
              <span v-if="r.outcome" :class="r.outcome === 'win' ? 'pos' : r.outcome === 'lose' ? 'neg' : 'muted'">{{ te(`raids.outcome.${r.outcome}`) ? t(`raids.outcome.${r.outcome}`) : r.outcome }}</span>
            </td>
            <td class="num">{{ fmt(r.loot_metal + r.loot_crystal + r.loot_deuterium) }}</td>
            <td class="num">{{ fmt(r.lost_attacker) }}</td>
            <td class="num">{{ fmt(r.lost_defender) }}</td>
            <td class="num">{{ fmt(r.debris_metal + r.debris_crystal) }}</td>
            <td class="small">
              <a v-if="inGame(r)" :href="reportLink(r)" target="_blank" rel="noopener" :title="t('battleHall.reportInGame')">{{ t('battleHall.game') }}</a>
              <template v-if="r.archived"><template v-if="inGame(r)"> · </template><RouterLink :to="`/${uni}/battle-hall/${r.report_id}`" :title="t('battleHall.localTitle')">{{ t('battleHall.local') }}</RouterLink></template>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <ShowMore :limit="reportsLimit" />
    </Section>

    <Section data-tour="raids-pirates-recycling" :title="t('raids.recycling')" :count="data.recycling.filter((r) => shown(r.user_id)).length" :card="false" :level="2" store-key="pirateRaids.recycling">
    <SortBar v-if="mobile" v-model:desc="recyclerSort.descending.value" :sort-key="recyclerSort.key.value" :options="recyclerOptions" @sort="recyclerSort.sortBy" />
    <div class="table-wrap flat">
      <table v-stack class="data">
        <thead>
          <tr><th class="sortable" @click="recyclerSort.sortBy('name')">{{ t('common.player') }}<SortMark :dir="recyclerSort.direction('name')" /></th><th class="sortable num" @click="recyclerSort.sortBy('runs')">{{ t('raids.runs') }}<SortMark :dir="recyclerSort.direction('runs')" /></th><th class="sortable num" @click="recyclerSort.sortBy('metal')">{{ name(901) }}<SortMark :dir="recyclerSort.direction('metal')" /></th><th class="sortable num" @click="recyclerSort.sortBy('crystal')">{{ name(902) }}<SortMark :dir="recyclerSort.direction('crystal')" /></th><th class="sortable num" @click="recyclerSort.sortBy('total')">{{ t('common.total') }}<SortMark :dir="recyclerSort.direction('total')" /></th><th class="sortable num" @click="recyclerSort.sortBy('perRun')">{{ t('raids.perRun') }}<SortMark :dir="recyclerSort.direction('perRun')" /></th><th class="sortable num" @click="recyclerSort.sortBy('left')">{{ t('raids.leftInDebris') }}<SortMark :dir="recyclerSort.direction('left')" /></th></tr>
        </thead>
        <tbody>
          <tr v-for="u in recyclers" :key="u.userId ?? u.username ?? ''">
            <td>{{ u.username }}<span v-if="u.userId === ctx!.me.id" class="faint small"> {{ t('raids.you') }}</span></td>
            <td class="num">{{ u.runs }}</td>
            <td class="num">{{ short(u.metal) }}</td>
            <td class="num">{{ short(u.crystal) }}</td>
            <td class="num"><b>{{ short(u.metal + u.crystal) }}</b></td>
            <td class="num">{{ short((u.metal + u.crystal) / u.runs) }}</td>
            <td class="num muted">{{ short(u.left) }}</td>
          </tr>
          <tr v-if="recyclers.length > 1" style="font-weight: 600">
            <td>{{ t('raids.allianceTotal') }}</td>
            <td class="num">{{ recycleSum.runs }}</td>
            <td class="num">{{ short(recycleSum.metal) }}</td>
            <td class="num">{{ short(recycleSum.crystal) }}</td>
            <td class="num">{{ short(recycleSum.metal + recycleSum.crystal) }}</td>
            <td class="num">{{ recycleSum.runs ? short((recycleSum.metal + recycleSum.crystal) / recycleSum.runs) : '' }}</td>
            <td class="num muted">{{ short(recycleSum.left) }}</td>
          </tr>
          <tr v-if="!recyclers.length"><td colspan="7" class="muted">{{ t('raids.noRecycling') }}</td></tr>
        </tbody>
      </table>
    </div>
    </Section>
  </template>
</template>
