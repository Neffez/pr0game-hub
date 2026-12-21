<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { THEMES, type Theme } from '../theme';

/**
 * The two looks side by side as small mock-ups (drawn in their own colours, whatever the page shows now). With
 * `v-model` the tiles are a choice (sign-up); without it they only illustrate (introduction of the new look).
 */
const props = defineProps<{ modelValue?: Theme }>();
const emit = defineEmits<{ 'update:modelValue': [Theme] }>();
const { t } = useI18n();
const selectable = () => props.modelValue !== undefined;
</script>

<template>
  <div class="theme-preview" :role="selectable() ? 'radiogroup' : undefined" :aria-label="t('account.theme')">
    <component
      :is="selectable() ? 'button' : 'div'"
      v-for="v in THEMES"
      :key="v"
      :type="selectable() ? 'button' : undefined"
      class="tp-tile"
      :class="[`tp-${v}`, { selected: modelValue === v, selectable: selectable() }]"
      :role="selectable() ? 'radio' : undefined"
      :aria-checked="selectable() ? modelValue === v : undefined"
      @click="selectable() && emit('update:modelValue', v)"
    >
      <span class="tp-screen" aria-hidden="true">
        <span class="tp-side"><span class="tp-brand">pr0 <i>Hub</i></span><span class="tp-nav" /><span class="tp-nav on" /><span class="tp-nav" /></span>
        <span class="tp-main">
          <span class="tp-title">{{ t('themeIntro.sample') }}</span>
          <span class="tp-card"><span class="tp-num">1.337</span><span class="tp-line" /><span class="tp-line short" /><span class="tp-btn" /></span>
        </span>
      </span>
      <span class="tp-label">{{ t(`account.themes.${v}`) }}</span>
    </component>
  </div>
</template>

<style scoped>
.theme-preview { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
/* as a <button> the tile would shrink to its content inside the grid */
.tp-tile { display: flex; flex-direction: column; align-items: stretch; gap: 6px; width: 100%; min-width: 0; padding: 0; border: 0; background: none; color: var(--text); text-align: center; font: inherit; }
.tp-tile.selectable { cursor: pointer; }
.tp-screen {
  display: flex; height: 112px; overflow: hidden; border-radius: 8px; border: 2px solid var(--border);
  font-size: 9px; line-height: 1.2; text-align: left; transition: border-color .15s, box-shadow .15s;
}
.tp-tile.selectable:hover .tp-screen { border-color: var(--border-strong); }
.tp-tile.selected .tp-screen { border-color: var(--accent); box-shadow: 0 0 0 1px var(--accent); }
.tp-label { display: block; width: 100%; font-size: 13px; font-weight: 600; text-align: center; }
.tp-tile.selected .tp-label { color: var(--accent); }
.tp-side { display: flex; flex-direction: column; gap: 5px; width: 34%; min-width: 0; padding: 7px 6px; overflow: hidden; }
.tp-brand { font-size: 8.5px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: clip; }
.tp-brand i { font-style: normal; }
.tp-nav { height: 6px; border-radius: 3px; }
.tp-main { flex: 1; display: flex; flex-direction: column; gap: 6px; padding: 7px 8px; min-width: 0; }
.tp-title { font-weight: 700; font-size: 11px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tp-card { display: flex; flex-direction: column; gap: 5px; padding: 6px 7px; border-radius: 6px; }
.tp-num { font-size: 13px; font-weight: 600; }
.tp-line { height: 4px; border-radius: 2px; width: 90%; }
.tp-line.short { width: 55%; }
.tp-btn { width: 36px; height: 10px; border-radius: 3px; margin-top: 2px; }

/* tile classes are prefixed: `space` alone would also match the page's own look on <html> */
/* classic: the hub's familiar colours and system fonts */
.tp-classic .tp-screen { background: #0d1117; color: #e6edf3; font-family: 'Inter', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; }
.tp-classic .tp-side { background: #151b23; border-right: 1px solid #283241; }
.tp-classic .tp-brand i { color: #f2683c; }
.tp-classic .tp-nav { background: #283241; }
.tp-classic .tp-nav.on { background: rgba(242, 104, 60, .35); }
.tp-classic .tp-card { background: #151b23; border: 1px solid #283241; }
.tp-classic .tp-num { font-family: 'JetBrains Mono', ui-monospace, Menlo, Consolas, monospace; }
.tp-classic .tp-line { background: #283241; }
.tp-classic .tp-btn { background: #f2683c; }

/* space: the tools' look with glow, stars and its own fonts */
.tp-space .tp-screen {
  color: #f4f4f6; font-family: 'Exo 2', system-ui, sans-serif;
  background:
    radial-gradient(1px 1px at 20% 30%, rgba(255,255,255,.7), transparent),
    radial-gradient(1px 1px at 70% 15%, rgba(255,255,255,.5), transparent),
    radial-gradient(1px 1px at 85% 75%, rgba(255,255,255,.6), transparent),
    radial-gradient(120% 60% at 50% -10%, rgba(255, 70, 30, .28), transparent 70%),
    #06060a;
}
.tp-space .tp-side { background: rgba(10, 10, 16, .85); border-right: 1px solid #22222d; }
.tp-space .tp-brand, .tp-space .tp-title { font-family: 'Orbitron', 'Exo 2', sans-serif; letter-spacing: .02em; }
.tp-space .tp-brand { font-size: 7.5px; }
.tp-space .tp-brand i { color: #ff5a2e; text-shadow: 0 0 6px rgba(255, 59, 31, .7); }
.tp-space .tp-nav { background: #22222d; }
.tp-space .tp-nav.on { background: rgba(255, 59, 31, .45); box-shadow: 0 0 6px rgba(255, 59, 31, .5); }
.tp-space .tp-card { background: linear-gradient(180deg, rgba(20, 20, 30, .9), rgba(10, 10, 16, .9)); border: 1px solid #22222d; }
.tp-space .tp-num { font-family: 'Chakra Petch', monospace; }
.tp-space .tp-line { background: #22222d; }
.tp-space .tp-btn { background: linear-gradient(180deg, #ff5a2e, #ff3b1f); box-shadow: 0 0 8px rgba(255, 59, 31, .6); }
</style>
