import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { themeGlobal } from '../components/board/testHelpers';
import { SETTINGS_KEY } from '../persistence/storage';
import { initInstallPrompt, resetInstallPrompt } from '../pwa/installPrompt';
import type { InstallEnvironment } from '../pwa/installPrompt';
import { useSettingsStore } from '../stores/settingsStore';
import SettingsView from './SettingsView.vue';

enableAutoUnmount(afterEach);
afterEach(resetInstallPrompt);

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

describe('SettingsView install card', () => {
  const FIREFOX = 'Mozilla/5.0 (X11; Linux x86_64; rv:130.0) Gecko/20100101 Firefox/130.0';
  const IPHONE =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
  const MAC_SAFARI =
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15';

  function startInstall(userAgent: string, standalone = false): EventTarget {
    const target = new EventTarget();
    const env: InstallEnvironment = {
      target,
      matchMedia: () => ({ matches: standalone }),
      navigatorStandalone: undefined,
      userAgentInfo: { userAgent, maxTouchPoints: 0 },
    };
    initInstallPrompt(env);
    return target;
  }

  function installHeading(wrapper: Awaited<ReturnType<typeof mountView>>) {
    return wrapper.findAll('h2').find((heading) => heading.text() === 'Install the app');
  }

  it('sits directly above Your data, named by its heading', async () => {
    startInstall(FIREFOX);
    const wrapper = await mountView();

    const headings = wrapper.findAll('h2').map((heading) => heading.text());
    expect(headings.indexOf('Install the app')).toBe(headings.indexOf('Your data') - 1);
    const section = wrapper.get('[aria-labelledby="settings-install-h"]');
    expect(section.text()).toContain(
      'Play offline and open it from your home screen, like any other app.',
    );
  });

  it('offers an Install button that prompts when the browser allows it', async () => {
    const target = startInstall(FIREFOX);
    const prompt = vi.fn(() => Promise.resolve());
    target.dispatchEvent(
      Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
        prompt,
        userChoice: Promise.resolve({ outcome: 'accepted' }),
      }),
    );
    const wrapper = await mountView();

    const install = wrapper.findAll('button').find((button) => button.text() === 'Install');
    await install?.trigger('click');
    await flushPromises();

    expect(prompt).toHaveBeenCalledOnce();
    // The event is single-use, so the card falls back to the instructions afterwards.
    expect(wrapper.findAll('button').some((button) => button.text() === 'Install')).toBe(false);
  });

  it.each([
    ['iPhone', IPHONE, 'In Safari, tap Share, then Add to Home Screen.'],
    ['Safari on a Mac', MAC_SAFARI, 'In Safari, choose File, then Add to Dock.'],
    [
      'Firefox',
      FIREFOX,
      "Use your browser's menu to install this app. In Chrome or Edge, look for Install in the address bar or menu.",
    ],
  ])('shows the instructions for %s when there is no prompt', async (_name, agent, text) => {
    startInstall(agent);
    const wrapper = await mountView();

    expect(wrapper.get('[aria-labelledby="settings-install-h"]').text()).toContain(text);
    expect(wrapper.findAll('button').some((button) => button.text() === 'Install')).toBe(false);
  });

  it('is hidden when the app already runs installed', async () => {
    startInstall(FIREFOX, true);
    const wrapper = await mountView();

    expect(installHeading(wrapper)).toBeUndefined();
    expect(wrapper.text()).not.toContain('home screen');
  });
});
