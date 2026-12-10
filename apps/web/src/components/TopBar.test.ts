import { mount } from '@vue/test-utils';
import { ref } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import { beforeEach, describe, expect, it } from 'vitest';

import { THEME_KEY } from '../composables/useTheme';
import { balloonsTheme } from '../themes/balloons';
import type { Theme } from '../themes/types';
import { setUpMotion } from './ui/uiTestHelpers';
import TopBar from './TopBar.vue';

const STUB = { template: '<div />' };

/** A router with the app's route names, so `aria-current` follows the real routes. */
function makeRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'home', component: STUB },
      { path: '/daily/:date', name: 'dailyDate', component: STUB },
      { path: '/new', name: 'newPuzzle', component: STUB },
      { path: '/p/:code', name: 'puzzle', component: STUB },
      { path: '/stats', name: 'stats', component: STUB },
      { path: '/help', name: 'help', component: STUB },
      { path: '/settings', name: 'settings', component: STUB },
    ],
  });
}

async function mountAt(path: string) {
  const router = makeRouter();
  await router.push(path);
  await router.isReady();
  const theme = ref<Theme | null>(balloonsTheme);
  return mount(TopBar, {
    global: {
      plugins: [router],
      provide: { [THEME_KEY as symbol]: theme },
    },
  });
}

/** The names of the links carrying `aria-current`, in the top bar. */
function currentLinkNames(wrapper: ReturnType<typeof mount>): string[] {
  return wrapper
    .findAll('a[aria-current="page"]')
    .map((link) => link.attributes('aria-label') ?? '');
}

describe('TopBar', () => {
  beforeEach(() => {
    setUpMotion();
  });

  it.each([
    // Home is both the title link and the desktop "Today" link.
    ['/', ["Balloons, today's daily", 'Today']],
    ['/new', ['New puzzle']],
    ['/stats', ['Stats']],
    ['/help', ['Help']],
    ['/settings', ['Settings']],
  ])('marks only the link for %s as current', async (path, expectedNames) => {
    const wrapper = await mountAt(path);

    expect(currentLinkNames(wrapper)).toEqual(expectedNames);
  });

  it.each(['/daily/2026-12-10', '/p/AQUFEBEAGACANCFCNDIt'])(
    'marks no link as current on %s',
    async (path) => {
      const wrapper = await mountAt(path);

      expect(currentLinkNames(wrapper)).toEqual([]);
    },
  );

  it('names every icon link', async () => {
    const wrapper = await mountAt('/');
    const names = wrapper.findAll('nav a').map((link) => link.attributes('aria-label'));

    expect(names).toEqual(['Today', 'New puzzle', 'Stats', 'Help', 'Settings']);
  });

  it("names the title link with the theme's app title and today's daily", async () => {
    const wrapper = await mountAt('/new');
    const titleLink = wrapper.get('header > a');

    expect(titleLink.attributes('href')).toBe('/');
    expect(titleLink.attributes('aria-label')).toBe(
      `${balloonsTheme.strings.appTitle}, today's daily`,
    );
  });

  it('draws the logo of the active theme', async () => {
    const wrapper = await mountAt('/');

    expect(wrapper.find('.balloon-logo').exists()).toBe(true);
  });
});
