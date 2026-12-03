import { computed, ref } from 'vue';
import { uniApi } from './api';
import type { ApiResponse, Schema } from './apiTypes';

/** A planet or moon on the member's own farm list (server: routes/farmMarks.ts). */
export type FarmMark = Schema<'FarmMark'>;

const marks = ref<FarmMark[]>([]);
const keyOf = (g: number, s: number, p: number, type: string) => `${g}:${s}:${p}:${type}`;
const byKey = computed(() => new Map(marks.value.map((m) => [keyOf(m.g, m.s, m.p, m.planet_type), m])));

/** The member's farm list (loaded by the layout, kept up to date by live events). */
export const farmMarks = computed(() => marks.value);

export async function loadFarmMarks(uni: string) {
  try {
    marks.value = await uniApi<ApiResponse<'/api/{uni}/farm-marks'>>(uni, '/farm-marks');
  } catch {
    /* kept until the next reload */
  }
}

export function clearFarmMarks() {
  marks.value = [];
}

export const farmMarkOf = (g: number, s: number, p: number, type: 'planet' | 'moon' | 'debris') => byKey.value.get(keyOf(g, s, p, type)) ?? null;

/** Puts the target on the farm list, or takes it off when it is on it. */
export async function toggleFarmMark(uni: string, g: number, s: number, p: number, type: 'planet' | 'moon') {
  const mark = farmMarkOf(g, s, p, type);
  if (mark) await uniApi(uni, `/farm-marks/${mark.id}`, { method: 'DELETE' });
  else await uniApi(uni, '/farm-marks', { body: { g, s, p, type } });
  await loadFarmMarks(uni);
}
