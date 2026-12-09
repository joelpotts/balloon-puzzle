import { createRouter, createWebHashHistory } from 'vue-router';
import type { RouteRecordRaw, Router } from 'vue-router';

import HelpView from './views/HelpView.vue';
import GeneratePuzzleView from './views/GeneratePuzzleView.vue';
import HomeView from './views/HomeView.vue';
import PlayView from './views/PlayView.vue';
import SettingsView from './views/SettingsView.vue';
import StatsView from './views/StatsView.vue';

/** Routes from PLAN §6.1, plus a catch-all that sends unknown URLs home. */
export const routes: RouteRecordRaw[] = [
  { path: '/', name: 'home', component: HomeView },
  { path: '/daily', name: 'daily', component: PlayView },
  { path: '/daily/:date', name: 'dailyDate', component: PlayView },
  // Test route until BP-28 builds the New puzzle screen: `#/p/new?size=12&tier=expert`.
  { path: '/p/new', name: 'generate', component: GeneratePuzzleView },
  { path: '/p/:code', name: 'puzzle', component: PlayView },
  { path: '/stats', name: 'stats', component: StatsView },
  { path: '/help', name: 'help', component: HelpView },
  { path: '/settings', name: 'settings', component: SettingsView },
  { path: '/:pathMatch(.*)*', name: 'notFound', redirect: '/' },
];

/** Creates the app router. Hash history works on any static host. */
export function createAppRouter(): Router {
  return createRouter({ history: createWebHashHistory(), routes });
}
