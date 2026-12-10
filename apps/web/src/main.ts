import { createPinia } from 'pinia';
import { createApp } from 'vue';

import App from './App.vue';
import { migrate } from './persistence/storage';
import { registerServiceWorker } from './pwa/appUpdate';
import { createAppRouter } from './router';
import './styles/global.css';

// No migrations yet: schema 0 is the first version.
migrate([]);

createApp(App).use(createPinia()).use(createAppRouter()).mount('#app');

registerServiceWorker();
