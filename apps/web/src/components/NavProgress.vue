<script setup lang="ts">
import { ref, watch } from 'vue';
import { pendingPath } from '../navProgress';

/** Thin bar at the top while a page loads; shown after a short moment, so quick navigations do not flicker. */
const SHOW_AFTER_MS = 120;
const visible = ref(false);
let timer: ReturnType<typeof setTimeout> | undefined;
watch(pendingPath, (path) => {
  clearTimeout(timer);
  if (path) timer = setTimeout(() => (visible.value = true), SHOW_AFTER_MS);
  else visible.value = false;
});
</script>

<template>
  <div v-if="visible" class="nav-progress" role="progressbar" aria-busy="true"><span /></div>
</template>

<style scoped>
.nav-progress {
  position: fixed;
  inset: 0 0 auto 0;
  height: 3px;
  z-index: 10000;
  overflow: hidden;
  pointer-events: none;
}
.nav-progress span {
  position: absolute;
  inset: 0 auto 0 0;
  width: 40%;
  background: var(--accent);
  box-shadow: 0 0 8px var(--accent);
  animation: nav-progress 1.1s ease-in-out infinite;
}
@keyframes nav-progress {
  from { transform: translateX(-100%); }
  to { transform: translateX(250%); }
}
@media (prefers-reduced-motion: reduce) {
  .nav-progress span { width: 100%; animation: none; opacity: 0.7; }
}
</style>
