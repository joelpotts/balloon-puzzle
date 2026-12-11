import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';

import { themeGlobal } from '../components/board/testHelpers';
import HelpView from './HelpView.vue';

vi.mock('../engine/useEngineWorker', () => ({
  useEngineWorker: () => ({ generate: vi.fn(), cancel: vi.fn() }),
}));

enableAutoUnmount(afterEach);

const scrollIntoView = vi.fn();

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = '';
  scrollIntoView.mockClear();
  window.HTMLElement.prototype.scrollIntoView = scrollIntoView;
});

async function mountHelp(path = '/help') {
  const pinia = createPinia();
  setActivePinia(pinia);
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/help', component: HelpView }],
  });
  await router.push(path);
  const wrapper = mount(HelpView, {
    global: { ...themeGlobal, plugins: [pinia, router] },
    attachTo: document.body,
  });
  await flushPromises();
  return { wrapper, router };
}

function chip(wrapper: VueWrapper, name: string) {
  const link = wrapper.findAll('nav[aria-label="On this page"] a').find((a) => a.text() === name);
  if (link === undefined) {
    throw new Error(`No chip named ${name}`);
  }
  return link;
}

describe('HelpView', () => {
  it('has the page title, the in-page chips and the sections in order', async () => {
    const { wrapper } = await mountHelp();

    expect(wrapper.get('h1').text()).toBe('How to play');
    expect(wrapper.findAll('nav a').map((link) => link.text())).toEqual([
      'Tutorial',
      'Rules',
      'Keyboard',
      'Credits',
      'About',
    ]);
    expect(wrapper.findAll('section[id]').map((section) => section.attributes('id'))).toEqual([
      'tutorial',
      'rules',
      'keys',
      'credits',
      'about',
    ]);
  });

  it('scrolls to a section and focuses its heading without changing the route', async () => {
    const { wrapper, router } = await mountHelp();

    await chip(wrapper, 'Rules').trigger('click');

    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    expect(document.activeElement?.id).toBe('rules-title');
    expect(router.currentRoute.value.fullPath).toBe('/help');
  });

  it('focuses the summary of the collapsed keyboard card', async () => {
    const { wrapper } = await mountHelp();

    await chip(wrapper, 'Keyboard').trigger('click');

    expect(document.activeElement?.id).toBe('keys-title');
    expect(wrapper.get('details').attributes('open')).toBeUndefined();
  });

  it('lands on the tutorial heading for a #tutorial deep link', async () => {
    await mountHelp('/help#tutorial');

    expect(scrollIntoView).toHaveBeenCalled();
    expect(document.activeElement?.id).toBe('tutorial-title');
  });

  it('ignores a hash that is not a section', async () => {
    await mountHelp('/help#nothing');

    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it('holds every keyboard shortcut inside the collapsed card', async () => {
    const { wrapper } = await mountHelp();

    expect(wrapper.get('details summary').text()).toBe('Keyboard shortcuts');
    expect(wrapper.get('details').findAll('kbd').length).toBeGreaterThanOrEqual(12);
  });
});
