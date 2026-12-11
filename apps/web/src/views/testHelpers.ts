import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, vi } from 'vitest';

import { EXAMPLE5_CODE, themeGlobal } from '../components/board/testHelpers';
import { DESKTOP_QUERY } from '../composables/useMediaQuery';
import PlayView from './PlayView.vue';

// Every view mounted here is unmounted after its test. A view left mounted keeps its game timer
// ticking, and a tick after the test environment is torn down throws "document is not defined".
enableAutoUnmount(afterEach);

const originalMatchMedia = window.matchMedia.bind(window);
afterEach(() => {
  window.matchMedia = originalMatchMedia;
});

/** Makes the desktop layout query match (or not) for the next mount; happy-dom is 1024 px wide. */
export function setDesktopViewport(isDesktop: boolean): void {
  window.matchMedia = ((query: string) => ({
    matches: query === DESKTOP_QUERY ? isDesktop : false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia;
}

/**
 * Mounts the play view on a puzzle code and waits for the worker's analysis. The test file must
 * mock `useEngineWorker` itself (`vi.mock` is hoisted per file): happy-dom has no Worker. The
 * screen is a phone unless `desktop` is set (BP-50).
 */
export async function mountPlayView(
  code: string = EXAMPLE5_CODE,
  { desktop = false }: { desktop?: boolean } = {},
): Promise<VueWrapper> {
  setDesktopViewport(desktop);
  const pinia = createPinia();
  setActivePinia(pinia);
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/p/:code', component: PlayView }],
  });
  await router.push(`/p/${code}`);
  const wrapper = mount(PlayView, {
    global: { ...themeGlobal, plugins: [pinia, router] },
    attachTo: document.body,
  });
  await flushPromises();
  return wrapper;
}
