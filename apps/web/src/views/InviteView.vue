<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { api, loadMe, readError, session } from '../api';
import ThemePreview from '../components/ThemePreview.vue';
import { currentLang } from '../i18n';
import { applyTheme, theme as shownTheme, type Theme } from '../theme';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const token = String(route.params.token);
const info = ref<{
  group: { name: string; universe: string } | null;
  role: string;
  member?: { name: string };
  recovery?: boolean;
  username?: string;
} | null>(null);
const username = ref('');
const password = ref('');
const error = ref('');
/** look of the new account: shown right away as a preview, stored with the account */
const look = ref<Theme>(shownTheme.value);
function pickLook(v: Theme) {
  look.value = v;
  applyTheme(v);
}

const wrongAccount = computed(
  () => !!info.value?.recovery && !!session.me?.user && session.me.user.username !== info.value?.username,
);

onMounted(async () => {
  try {
    info.value = await api(`/invites/${token}`);
    if (info.value?.member?.name && !info.value.recovery && !session.me?.user) username.value = info.value.member.name;
  } catch (e) {
    error.value = readError(e);
  }
});

async function accept() {
  error.value = '';
  try {
    const recovery = !!info.value?.recovery;
    const body = session.me?.user
      ? recovery
        ? { password: password.value }
        : {}
      : recovery
        ? { password: password.value, lang: currentLang() }
        : { username: username.value, password: password.value, lang: currentLang(), theme: look.value };
    await api(`/invites/${token}/accept`, { body });
    await loadMe();
    router.replace('/');
  } catch (e) {
    error.value = readError(e);
  }
}
</script>

<template>
  <div class="center-box card">
    <h1>{{ info?.recovery ? t('invite.recoverTitle') : t('invite.title') }}</h1>
    <template v-if="info">
      <i18n-t v-if="info.recovery" keypath="invite.recover" tag="p">
        <template #user><b>{{ info.username }}</b></template>
        <template #name><b>{{ info.member?.name ?? info.username }}</b></template>
        <template #group><b>{{ info.group?.name }}</b></template>
        <template #universe>{{ info.group?.universe }}</template>
      </i18n-t>
      <i18n-t v-else-if="info.member" keypath="invite.claim" tag="p">
        <template #name><b>{{ info.member.name }}</b></template>
        <template #group><b>{{ info.group?.name }}</b></template>
        <template #universe>{{ info.group?.universe }}</template>
      </i18n-t>
      <i18n-t v-else keypath="invite.invited" tag="p">
        <template #group><b>{{ info.group?.name }}</b></template>
        <template #universe>{{ info.group?.universe }}</template>
      </i18n-t>
      <form @submit.prevent="accept">
        <template v-if="info.recovery">
          <p v-if="wrongAccount" class="warn">{{ t('invite.recoverWrongUser', { user: session.me!.user!.username }) }}</p>
          <template v-else>
            <label>{{ t('invite.passwordHint') }}</label>
            <input v-model="password" type="password" autocomplete="new-password" />
          </template>
        </template>
        <template v-else-if="!session.me?.user">
          <label>{{ t('common.username') }}</label>
          <input v-model="username" autocomplete="username" />
          <label>{{ t('invite.passwordHint') }}</label>
          <input v-model="password" type="password" autocomplete="new-password" />
          <label>{{ t('invite.theme') }}</label>
          <ThemePreview class="invite-theme" :model-value="look" @update:model-value="pickLook" />
          <p class="muted small invite-theme-hint">{{ t('themeIntro.hint') }}</p>
        </template>
        <p v-else class="muted">{{
          info.member
            ? t('invite.claimMerge', { user: session.me.user.username, name: info.member.name })
            : t('invite.addToAccount', { name: session.me.user.username })
        }}</p>
        <button class="primary" type="submit" :disabled="wrongAccount">{{
          info.recovery ? t('invite.resetPassword') : t('invite.join')
        }}</button>
      </form>
    </template>
    <div v-if="error" class="error">{{ error }}</div>
  </div>
</template>

<style scoped>
.invite-theme { margin: 6px 0 4px; }
.invite-theme-hint { margin: 0 0 12px; }
</style>
