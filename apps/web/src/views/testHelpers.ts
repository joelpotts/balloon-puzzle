import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach } from 'vitest';

import { EXAMPLE5_CODE, themeGlobal } from '../components/board/testHelpers';
import PlayView from './PlayView.vue';

// Every view mounted here is unmounted after its test. A view left mounted keeps its game timer
// ticking, and a tick after the test environment is torn down throws "document is not defined".
enableAutoUnmount(afterEach);

/**
 * Mounts the play view on a puzzle code and waits for the worker's analysis. The test file must
 * mock `useEngineWorker` itself (`vi.mock` is hoisted per file): happy-dom has no Worker.
 */
export async function mountPlayView(code: string = EXAMPLE5_CODE): Promise<VueWrapper> {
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
