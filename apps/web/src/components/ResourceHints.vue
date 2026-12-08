<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import type { Schema } from '../apiTypes';
import { fmtSigned, name, timeWithAge } from '../format';

/** Badges of a spy report: what happened to the resources since the report before (server `resourceChange`). */
const props = defineProps<{ change: Schema<'ResourceChange'> | undefined }>();
const { t } = useI18n();

const RESOURCES = ['901', '902', '903'] as const;
const title = (hint: string) => {
  const c = props.change!;
  const diff = RESOURCES.filter((r) => c.diff[r]).map((r) => `${name(r)} ${fmtSigned(c.diff[r])}`).join(', ');
  return [t(`resourceHints.${hint}Title`), t('resourceHints.diff', { time: timeWithAge(c.since), diff }), ...(hint === 'arrival' ? [] : [t('resourceHints.caveat')])].join('\n');
};
</script>

<template>
  <span v-for="h in change?.hints ?? []" :key="h" class="badge rh" :class="h" :title="title(h)">{{ t(`resourceHints.${h}`) }}</span>
</template>

<style scoped>
.rh { margin-right: 4px; white-space: nowrap; }
.rh.deuterium, .rh.spent { color: var(--warn); }
.rh.arrival { color: var(--pos); }
</style>
