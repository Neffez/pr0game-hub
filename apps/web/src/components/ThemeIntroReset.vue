<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { api, readError, session } from '../api';
import type { ApiResponse } from '../apiTypes';

/**
 * Admin panel: show a user the one-time introduction of the new look again (ThemeIntro), e.g. to try it out. It
 * comes on their next page load; for the admin's own account right away.
 */
const { t } = useI18n();
type Users = ApiResponse<'/api/admin/users'>['users'];
const users = ref<Users>([]);
const picked = ref<number | null>(session.me?.user?.id ?? null);
const msg = ref('');
const error = ref('');
const user = computed(() => users.value.find((u) => u.id === picked.value) ?? null);

async function load() {
  try {
    users.value = (await api<ApiResponse<'/api/admin/users'>>('/admin/users')).users;
  } catch (e) {
    error.value = readError(e);
  }
}
onMounted(load);

async function reset() {
  const u = user.value;
  if (!u) return;
  msg.value = error.value = '';
  try {
    await api(`/admin/users/${u.id}/theme-intro`, { body: {} });
    u.themeAsked = false;
    const me = session.me?.user;
    if (me && me.id === u.id) {
      me.themeAsked = false;
      msg.value = t('admin.themeIntro.doneSelf');
    } else msg.value = t('admin.themeIntro.done', { name: u.username });
  } catch (e) {
    error.value = readError(e);
  }
}

const status = (u: Users[number]) => (u.themeAsked ? t(`account.themes.${u.theme}`) : t('admin.themeIntro.open'));
</script>

<template>
  <div class="row">
    <select v-model="picked" :aria-label="t('admin.themeIntro.user')">
      <option v-for="u in users" :key="u.id" :value="u.id">{{ u.username }} · {{ status(u) }}</option>
    </select>
    <button type="button" :disabled="!user || !user.themeAsked" @click="reset">{{ t('admin.themeIntro.reset') }}</button>
  </div>
  <p v-if="msg" class="ok small">{{ msg }}</p>
  <p v-if="error" class="error small">{{ error }}</p>
</template>
