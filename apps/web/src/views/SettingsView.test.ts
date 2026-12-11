import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { themeGlobal } from '../components/board/testHelpers';
import { SETTINGS_KEY } from '../persistence/storage';
import { useSettingsStore } from '../stores/settingsStore';
import SettingsView from './SettingsView.vue';

enableAutoUnmount(afterEach);

const reload = vi.fn();

beforeEach(() => {
  localStorage.clear();
  reload.mockClear();
  vi.stubGlobal('location', { ...window.location, reload });
  setActivePinia(createPinia());
});

async function mountView() {
  const wrapper = mount(SettingsView, {
    global: { provide: themeGlobal.provide },
    attachTo: document.body,
  });
  await flushPromises();
  return wrapper;
}

function radio(wrapper: Awaited<ReturnType<typeof mountView>>, name: string) {
  return wrapper.findAll('[role="radio"]').find((button) => button.text().startsWith(name));
}

describe('SettingsView', () => {
  it('persists a changed setting to storage', async () => {
    const wrapper = await mountView();

    await radio(wrapper, 'Tap cycles')?.trigger('click');
    await radio(wrapper, 'Plain')?.trigger('click');

    const stored: unknown = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? 'null');
    expect(stored).toMatchObject({ inputMode: 'cycle', themeId: 'plain' });
  });

  it('shows the stored settings after a reload', async () => {
    useSettingsStore().settings.showTimer = false;
    setActivePinia(createPinia());

    const wrapper = await mountView();

    const timer = wrapper
      .findAll('[role="switch"]')
      .find((toggle) => toggle.text().includes('Show timer'));
    expect(timer?.attributes('aria-checked')).toBe('false');
    expect(timer?.text()).toContain('Off');
  });

  it('names each group by its visible heading', async () => {
    const wrapper = await mountView();

    for (const group of wrapper.findAll('[role="radiogroup"]')) {
      const id = group.attributes('aria-labelledby') ?? '';
      expect(wrapper.get(`#${id}`).text().length).toBeGreaterThan(0);
    }
    expect(wrapper.findAll('[role="radiogroup"]')).toHaveLength(3);
  });

  it('writes the theme words into the headings and descriptions', async () => {
    const wrapper = await mountView();

    expect(wrapper.text()).toContain('Words change too: piece, remove, keep.');
    expect(wrapper.text()).toContain('Tapping a piece');
    expect(wrapper.text()).toContain('Piece borders');
    expect(wrapper.text()).toContain('Draw a dark outline round every piece.');
  });

  it('changes the board display settings with the switches', async () => {
    const wrapper = await mountView();

    await wrapper.findAll('[role="switch"]')[0]?.trigger('click');
    await wrapper.findAll('[role="switch"]')[1]?.trigger('click');

    const { settings } = useSettingsStore();
    expect([settings.showGrid, settings.pieceOutlines]).toEqual([false, true]);
  });

  it('shows a preview board that follows both switches and is hidden from screen readers', async () => {
    const wrapper = await mountView();
    const preview = wrapper.get('.board-preview');
    expect(preview.attributes('aria-hidden')).toBe('true');
    expect(preview.find('.board-lines').exists()).toBe(true);

    await wrapper.findAll('[role="switch"]')[0]?.trigger('click');

    expect(preview.find('.board-lines').exists()).toBe(false);
  });

  it('clears every bp: key and reloads only after confirming', async () => {
    localStorage.setItem('bp:v1:game:abc', '{}');
    localStorage.setItem('other', 'keep');
    const wrapper = await mountView();

    await wrapper
      .findAll('button')
      .find((button) => button.text() === 'Clear all data')
      ?.trigger('click');
    expect(localStorage.getItem('bp:v1:game:abc')).not.toBeNull();
    const [cancel, confirm] = wrapper.findAll('dialog button');
    expect(cancel?.text()).toBe('Cancel');
    await confirm?.trigger('click');

    expect(localStorage.getItem('bp:v1:game:abc')).toBeNull();
    expect(localStorage.getItem('other')).toBe('keep');
    expect(reload).toHaveBeenCalledOnce();
  });

  it('keeps the data when the confirm is cancelled', async () => {
    localStorage.setItem('bp:v1:game:abc', '{}');
    const wrapper = await mountView();

    await wrapper
      .findAll('button')
      .find((button) => button.text() === 'Clear all data')
      ?.trigger('click');
    await wrapper.findAll('dialog button')[0]?.trigger('click');

    expect(localStorage.getItem('bp:v1:game:abc')).not.toBeNull();
    expect(wrapper.find('dialog').exists()).toBe(false);
    expect(reload).not.toHaveBeenCalled();
  });
});
