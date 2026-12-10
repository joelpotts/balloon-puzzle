import { createRouter, createWebHashHistory } from 'vue-router';
import type { RouteRecordRaw, Router } from 'vue-router';

import HelpView from './views/HelpView.vue';
import NewPuzzleView from './views/NewPuzzleView.vue';
import PlayView from './views/PlayView.vue';
import SettingsView from './views/SettingsView.vue';
import StatsView from './views/StatsView.vue';

/**
 * Routes from PLAN §6.1, plus a catch-all that sends unknown URLs to today's daily. `#/` is
 * today's daily; `#/daily` is an old link and share-text target, so it redirects there.
 */
export const routes: RouteRecordRaw[] = [
  { path: '/', name: 'home', component: PlayView },
  { path: '/daily', name: 'daily', redirect: '/' },
  { path: '/daily/:date', name: 'dailyDate', component: PlayView },
  { path: '/new', name: 'newPuzzle', component: NewPuzzleView },
  { path: '/p/:code', name: 'puzzle', component: PlayView },
  { path: '/stats', name: 'stats', component: StatsView },
  { path: '/help', name: 'help', component: HelpView },
  { path: '/settings', name: 'settings', component: SettingsView },
  { path: '/:pathMatch(.*)*', name: 'notFound', redirect: '/' },
];

// The component gallery exists only in development builds: `import.meta.env.DEV` is a constant
// `false` in `vite build`, so the route and its import are dropped from the bundle.
if (import.meta.env.DEV) {
  routes.unshift({
    path: '/dev/components',
    name: 'devComponents',
    component: () => import('./views/dev/ComponentGallery.vue'),
  });
}

/** Creates the app router. Hash history works on any static host. */
export function createAppRouter(): Router {
  return createRouter({ history: createWebHashHistory(), routes });
}
