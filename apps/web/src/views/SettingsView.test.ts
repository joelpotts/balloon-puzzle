import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SETTINGS_KEY } from '../persistence/storage';
import { useSettingsStore } from '../stores/settingsStore';
import SettingsView from './SettingsView.vue';

const reload = vi.fn();

beforeEach(() => {
  localStorage.clear();
  reload.mockClear();
  vi.stubGlobal('location', { ...window.location, reload });
  setActivePinia(createPinia());
});

function mountView() {
  return mount(SettingsView, { attachTo: document.body });
}

describe('SettingsView', () => {
  it('persists a changed setting to storage', async () => {
    const wrapper = mountView();

    await wrapper.get('input[name="setting-input-mode"][value="cycle"]').setValue();
    await wrapper.get('#setting-theme').setValue('plain');

    const stored: unknown = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? 'null');
    expect(stored).toMatchObject({ inputMode: 'cycle', themeId: 'plain' });
  });

  it('shows the stored settings after a reload', () => {
    useSettingsStore().settings.showTimer = false;
    setActivePinia(createPinia());

    const wrapper = mountView();

    const checkboxes = wrapper.findAll<HTMLInputElement>('input[type="checkbox"]');
    expect(checkboxes[1]?.element.checked).toBe(false);
  });

  it('clears every bp: key and reloads only after confirming', async () => {
    localStorage.setItem('bp:v1:game:abc', '{}');
    localStorage.setItem('other', 'keep');
    const wrapper = mountView();

    await wrapper.get('button').trigger('click');
    expect(localStorage.getItem('bp:v1:game:abc')).not.toBeNull();
    await wrapper.findAll('dialog button')[0]?.trigger('click');

    expect(localStorage.getItem('bp:v1:game:abc')).toBeNull();
    expect(localStorage.getItem('other')).toBe('keep');
    expect(reload).toHaveBeenCalledOnce();
  });
});
