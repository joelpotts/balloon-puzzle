import { enableAutoUnmount, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';

import { useSettingsStore } from '../../stores/settingsStore';
import { themeGlobal } from '../board/testHelpers';
import TutorialBoard from './TutorialBoard.vue';

vi.mock('../../engine/useEngineWorker', () => ({
  useEngineWorker: () => ({ generate: vi.fn(), cancel: vi.fn() }),
}));

enableAutoUnmount(afterEach);

beforeEach(() => {
  localStorage.clear();
});

function mountTutorial() {
  const pinia = createPinia();
  setActivePinia(pinia);
  const router = createRouter({ history: createMemoryHistory(), routes: [] });
  return mount(TutorialBoard, { global: { ...themeGlobal, plugins: [pinia, router] } });
}

describe('TutorialBoard board display settings', () => {
  it('shows grid lines by default', () => {
    const wrapper = mountTutorial();

    expect(wrapper.find('.board-lines').exists()).toBe(true);
  });

  it('drops the grid lines when the setting is off', async () => {
    const wrapper = mountTutorial();

    useSettingsStore().settings.showGrid = false;
    await wrapper.vm.$nextTick();

    expect(wrapper.find('.board-lines').exists()).toBe(false);
  });
});
