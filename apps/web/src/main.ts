import { createPinia } from 'pinia';
import { createApp } from 'vue';

import App from './App.vue';
import { migrate } from './persistence/storage';
import { registerServiceWorker } from './pwa/appUpdate';
import { initInstallPrompt } from './pwa/installPrompt';
import { createAppRouter } from './router';
import './styles/global.css';

// No migrations yet: schema 0 is the first version.
migrate([]);

// Before anything renders: the browser can fire `beforeinstallprompt` before Settings is opened.
initInstallPrompt();

createApp(App).use(createPinia()).use(createAppRouter()).mount('#app');

registerServiceWorker();
