<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { api, session } from '../api';
import { applyTheme, type Theme } from '../theme';
import Sheet from './Sheet.vue';
import ThemePreview from './ThemePreview.vue';

/**
 * One-time introduction of the new look for members who have not chosen one yet (`themeAsked` of the account):
 * take it or stay with the classic look. Any answer, closing included (classic), is stored on the account, so it
 * does not come again; the page tours wait until it is answered.
 */
const { t } = useI18n();
const route = useRoute();
const answered = ref(false);
// another account signed in in this tab: its own answer counts
watch(() => session.me?.user?.id, () => (answered.value = false));
// shown again by an admin (own account, admin panel): it comes back right away
watch(() => session.me?.user?.themeAsked, (v) => {
  if (v === false) answered.value = false;
});
const open = computed({
  get: () => !answered.value && !route.meta.public && session.me?.user?.themeAsked === false,
  set: (v) => {
    if (!v) void choose('classic');
  },
});

async function choose(value: Theme) {
  if (answered.value) return;
  answered.value = true;
  applyTheme(value);
  const user = session.me?.user;
  if (user) {
    user.theme = value;
    user.themeAsked = true;
  }
  // not stored (offline): the look applies on this device, the introduction comes again on the next load
  await api('/auth/theme', { body: { theme: value } }).catch(() => {});
}
</script>

<template>
  <Sheet v-model="open" :title="t('themeIntro.title')">
    <p class="ti-text">{{ t('themeIntro.text') }}</p>
    <ThemePreview />
    <p class="muted small ti-hint">{{ t('themeIntro.hint') }}</p>
    <template #footer>
      <button type="button" @click="choose('classic')">{{ t('themeIntro.keep') }}</button>
      <button type="button" class="primary" @click="choose('space')">{{ t('themeIntro.take') }}</button>
    </template>
  </Sheet>
</template>

<style scoped>
.ti-text { margin: 0 0 12px; }
.ti-hint { margin: 12px 0 0; }
</style>
