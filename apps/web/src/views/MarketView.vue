<script setup lang="ts">
import { useAutoTour } from '../tours';
import PageHeader from '../components/PageHeader.vue';
import Section from '../components/Section.vue';
import { computed, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { readError, uniApi } from '../api';
import type { ApiResponse, Schema } from '../apiTypes';
import Hint from '../components/Hint.vue';
import Icon from '../components/Icon.vue';
import MarketChart from '../components/MarketChart.vue';
import { useLoader, useUni, vStack, type MarketRate } from '../composables';
import { tables, useLiveReload } from '../live';
import { dateTime, fmt, name, rateText, timeWithAge } from '../format';
import { toast } from '../toast';

/** Resource market: the group's rate (synced or set by hand), what the game's exchange showed in the latest sync and the synced trades. */
type Market = ApiResponse<'/api/{uni}/market'>;
type Trade = Market['trades'][number];
type Res = Trade['give']['res'];

const RES_ID: Record<Res, number> = { m: 901, k: 902, d: 903 };

const { t } = useI18n();
const { uni, ctx } = useUni();
const { data, error, load } = useLoader(() =>
  uniApi<ApiResponse<'/api/{uni}/market'>>(uni.value, '/market'),
);
onMounted(load);
useLiveReload(load, tables('market_rates', 'market_trades'));

const m = ref<number | null>(null);
const k = ref<number | null>(null);
watch(
  () => data.value?.rate,
  (r) => {
    m.value = r ? Math.round(r.m * 100) / 100 : null;
    k.value = r ? Math.round(r.k * 100) / 100 : null;
  },
  { immediate: true },
);
const busy = ref(false);
const valid = computed(() => !!m.value && m.value > 0 && m.value <= 100 && !!k.value && k.value > 0 && k.value <= 100);
async function save() {
  if (!valid.value) return;
  busy.value = true;
  try {
    const rate = await uniApi<Schema<'MarketRate'>>(uni.value, '/market/rate', { method: 'PUT', body: { m: m.value, k: k.value } });
    if (ctx.value) ctx.value.marketRate = rate;
    toast(t('market.saved'));
    await load();
  } catch (e) {
    toast(readError(e), 'warn');
  } finally {
    busy.value = false;
  }
}

const sourceLabel = (r: MarketRate) => t(`market.source.${r.source}`);
const resName = (res: Res) => name(RES_ID[res]);
/** exchange rate at the current rate (given value / received value in deuterium) */
function ratio(x: Trade): number | null {
  const r = data.value?.rate;
  if (!r) return null;
  const per: Record<Res, number> = { m: r.m, k: r.k, d: 1 };
  return x.give.amount / per[x.give.res] / (x.want.amount / per[x.want.res]);
}
/** green above, red below the market rate, by the shown two decimals */
function tone(x: Trade) {
  const r = ratio(x);
  if (r == null) return '';
  const shown = Math.round(r * 100);
  return shown > 100 ? 'pos' : shown < 100 ? 'neg' : '';
}
/** Average of 7 days per resource, the current rate against it in percent, and the amount on offer. */
const exchange = computed(() => {
  const { reference, rate, available } = data.value ?? {};
  if (!reference || !available) return [];
  return (['m', 'k', 'd'] as const).map((res) => ({
    res,
    average: res === 'd' ? 1 : reference[res],
    change: res === 'd' || !rate ? null : (rate[res] / reference[res] - 1) * 100,
    available: available[res],
  }));
});
const percent = (n: number | null) => (n == null ? '–' : `${Math.round(n * 10) > 0 ? '+' : ''}${fmt(n, 1)} %`);
useAutoTour('market', () => !!data.value);
</script>

<template>
  <PageHeader :title="t('nav.market')" tour="market" sync>
    <template #hint>
      <Hint>
        <p>{{ t('market.hint1') }}</p>
        <p>{{ t('market.hint2') }}</p>
        <p>{{ t('market.hint3') }}</p>
      </Hint>
    </template>
  </PageHeader>

  <div v-if="error" class="error">{{ error }}</div>
  <template v-else-if="data">
    <div class="card" data-tour="market-rate">
      <h2 class="mt-0">{{ t('market.rate') }}</h2>
      <template v-if="data.rate">
        <p class="rate mono">{{ rateText(data.rate.m, data.rate.k) }}</p>
        <p class="muted small">
          {{ name(901) }} : {{ name(902) }} : {{ name(903) }} ·
          {{ t('market.asOf', { source: sourceLabel(data.rate), time: timeWithAge(data.rate.time), by: data.rate.by ?? '?' }) }}
        </p>
      </template>
      <p v-else class="muted">{{ t('market.noRate') }}</p>
      <form class="row set" data-tour="market-set" @submit.prevent="save">
        <label>{{ name(901) }} <input v-model.number="m" type="number" step="0.01" min="0.01" max="100" required /></label>
        <label>{{ name(902) }} <input v-model.number="k" type="number" step="0.01" min="0.01" max="100" required /></label>
        <span class="muted">{{ name(903) }} 1</span>
        <button class="primary" :disabled="busy || !valid">{{ t('market.set') }}</button>
      </form>
      <details v-if="data.rates.length > 1" class="history">
        <summary class="small muted">{{ t('market.history') }}</summary>
        <table class="data" style="width: auto">
          <tbody>
            <tr v-for="r in data.rates" :key="`${r.time}-${r.source}`">
              <td class="small">{{ dateTime(r.time) }}</td>
              <td class="mono">{{ rateText(r.m, r.k) }}</td>
              <td class="small muted">{{ sourceLabel(r) }}</td>
              <td class="small muted">{{ r.by ?? '' }}</td>
            </tr>
          </tbody>
        </table>
      </details>
    </div>

    <div v-if="data.history.length > 1" class="card" data-tour="market-chart">
      <h2 class="mt-0">{{ t('market.chart.title') }}</h2>
      <MarketChart :history="data.history" />
    </div>

    <div v-if="exchange.length" class="card" data-tour="market-exchange">
      <h2 class="mt-0">{{ t('market.exchange') }}</h2>
      <p v-if="data.syncedAt" class="muted small">{{ t('market.syncedAt', { time: timeWithAge(data.syncedAt), by: data.syncedBy ?? '?' }) }}</p>
      <div class="table-wrap flat fit">
        <table class="data">
          <thead>
            <tr>
              <th>{{ t('market.resource') }}</th>
              <th class="num">{{ t('market.average') }}</th>
              <th class="num">{{ t('market.change') }}</th>
              <th class="num">{{ t('market.available') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="x in exchange" :key="x.res">
              <td>{{ resName(x.res) }}</td>
              <td class="num">{{ fmt(x.average, 2) }}</td>
              <td class="num">{{ percent(x.change) }}</td>
              <td class="num">{{ fmt(x.available) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="muted small note">{{ t('market.exchangeHint') }}</p>
    </div>

    <Section v-if="data.trades.length" data-tour="market-trades" :title="t('market.trades')" :count="data.trades.length" store-key="market.trades" :default-open="false">
      <p class="muted small mt-0">{{ t('market.tradesHint') }}</p>
      <div class="table-wrap flat fit">
        <table v-stack="3" class="data">
          <thead>
            <tr>
              <th>{{ t('market.date') }}</th>
              <th class="num">{{ t('market.give') }}</th>
              <th />
              <th class="num">{{ t('market.want') }}</th>
              <th class="num">{{ t('market.ratio') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="x in data.trades" :key="`${x.time}-${x.give.res}-${x.give.amount}-${x.want.amount}`">
              <td class="small nowrap">{{ dateTime(x.time) }}</td>
              <td class="num">{{ fmt(x.give.amount) }} {{ resName(x.give.res) }}</td>
              <td class="faint"><Icon name="arrowRight" :size="12" /></td>
              <td class="num">{{ fmt(x.want.amount) }} {{ resName(x.want.res) }}</td>
              <td v-if="x.bank" class="num muted">{{ fmt(ratio(x), 2) }} ({{ t('market.bank') }})</td>
              <td v-else class="num" :class="tone(x)">{{ fmt(ratio(x), 2) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </Section>
  </template>
</template>

<style scoped>
.rate { font-size: 22px; margin: 4px 0; }
.set { margin-top: 12px; gap: 10px; }
.set input { width: 90px; }
.history { margin-top: 12px; }
.history table { margin-top: 6px; }
.fit { width: fit-content; max-width: 100%; }
.fit table { width: auto; }
.note { margin: 8px 0 0; max-width: 70ch; }
</style>
