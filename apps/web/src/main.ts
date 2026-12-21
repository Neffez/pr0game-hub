import { createApp } from 'vue';
import App from './App.vue';
import { currentLang, i18n, loadLocale } from './i18n';
import { registerWorker } from './push';
import { router } from './router';
import './style.css';
// fonts of the space look, served with the app (no third party behind the login); the browser only fetches a file
// when text uses its family, i.e. in the space look
import '@fontsource/exo-2/latin-400.css';
import '@fontsource/exo-2/latin-500.css';
import '@fontsource/exo-2/latin-600.css';
import '@fontsource/exo-2/latin-700.css';
import '@fontsource/chakra-petch/latin-400.css';
import '@fontsource/chakra-petch/latin-500.css';
import '@fontsource/chakra-petch/latin-600.css';
import '@fontsource/orbitron/latin-600.css';
import '@fontsource/orbitron/latin-700.css';

// the texts of the page language first (a chunk of their own); without them the app still starts
loadLocale(currentLang())
  .catch(() => {})
  .finally(() => createApp(App).use(i18n).use(router).mount('#app'));
registerWorker();
