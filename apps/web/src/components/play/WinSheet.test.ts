import { mount } from '@vue/test-utils';
import type { MountingOptions } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';

import { EXAMPLE5_CODE, boardFromCode, themeGlobal } from '../board/testHelpers';
import { useDailyStore } from '../../stores/dailyStore';
import { useGameStore } from '../../stores/gameStore';
import type { GameSource } from '../../stores/gameStore';
import WinSheet from './WinSheet.vue';
import SolvedBar from './SolvedBar.vue';

const MONDAY = '2027-01-04';
const TUESDAY = '2027-01-05';

/** Loads a finished game and returns the mount options; `today` is the fake device date. */
function finishedGame(options: { source: GameSource; today: string }): {
  global: NonNullable<MountingOptions<unknown>['global']>;
  attachTo: HTMLElement;
} {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(`${options.today}T12:00:00`));
  const pinia = createPinia();
  setActivePinia(pinia);
  const game = useGameStore();
  game.load(options.source, boardFromCode(EXAMPLE5_CODE));
  game.elapsedMs = 272_000;
  game.hintsUsed = 2;
  game.checksUsed = 1;
  if (options.source.kind === 'daily') {
    useDailyStore().recordWin({
      date: options.source.date,
      completedAt: Date.now(),
      timeMs: game.elapsedMs,
      hintsUsed: 2,
      checksUsed: 1,
    });
  }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:rest(.*)*', component: { template: '<p></p>' } }],
  });
  return { global: { ...themeGlobal, plugins: [pinia, router] }, attachTo: document.body };
}

function mountSheet(source: GameSource, today: string, shareNotice: string | null = null) {
  return mount(WinSheet, { props: { shareNotice }, ...finishedGame({ source, today }) });
}

function mountBar(source: GameSource, today: string) {
  return mount(SolvedBar, finishedGame({ source, today }));
}

const CODE_SOURCE: GameSource = { kind: 'code', code: EXAMPLE5_CODE };

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = '';
});

afterEach(() => {
  vi.useRealTimers();
});

function dialogText(): string {
  return document.querySelector('dialog')?.textContent?.replace(/\s+/g, ' ') ?? '';
}

function buttonNames(): string[] {
  return [...document.querySelectorAll('dialog button')].map((button) =>
    (button.textContent ?? '').trim(),
  );
}

describe('WinSheet for a code puzzle', () => {
  it('shows the heading, the meta line and the time, hints and checks', () => {
    mountSheet(CODE_SOURCE, MONDAY);

    const dialog = document.querySelector('dialog');
    expect(dialog?.getAttribute('aria-labelledby')).toBe('win-sheet-title');
    expect(dialog?.querySelector('h2')?.textContent?.trim()).toBe('Solved!');
    expect(dialog?.querySelector('.win-meta')?.textContent).toBe('5×5');
    const stats = [...document.querySelectorAll('dl > div')].map((tile) => ({
      name: tile.querySelector('dt')?.textContent,
      value: tile.querySelector('dd')?.textContent,
    }));
    expect(stats).toEqual([
      { name: 'Time', value: '4:32' },
      { name: 'Hints', value: '2' },
      { name: 'Checks', value: '1' },
    ]);
  });

  it('has no streak or week strip, and offers the right actions', () => {
    mountSheet(CODE_SOURCE, MONDAY);

    expect(document.querySelector('ol[aria-label="This week"]')).toBeNull();
    expect(buttonNames()).toEqual([
      'Share puzzle',
      'New puzzle',
      "Today's daily",
      'Look at the solved board',
    ]);
  });

  it('asks to close from "Look at the solved board"', () => {
    const wrapper = mountSheet(CODE_SOURCE, MONDAY);

    const link = [...document.querySelectorAll('dialog button')].find(
      (button) => button.textContent?.trim() === 'Look at the solved board',
    );
    link?.dispatchEvent(new Event('click'));

    expect(wrapper.emitted('close')).toHaveLength(1);
  });

  it('shows the share notice as a status inside the sheet', () => {
    mountSheet(CODE_SOURCE, MONDAY, 'Link copied!');

    const status = document.querySelector('dialog [role="status"]');
    expect(status?.textContent?.trim()).toBe('Link copied!');
  });

  it('shows no status when nothing was shared', () => {
    mountSheet(CODE_SOURCE, MONDAY);

    expect(document.querySelector('dialog [role="status"]')).toBeNull();
  });
});

describe("WinSheet for today's daily", () => {
  beforeEach(() => {
    mountSheet({ kind: 'daily', date: MONDAY }, MONDAY);
  });

  it('shows the daily meta line, the streak and a week strip with today marked', () => {
    expect(document.querySelector('.win-meta')?.textContent).toMatch(
      /^Daily #29 · Mon 4 Jan · 6×6 · Easy$/,
    );
    expect(dialogText()).toContain('1-day streak');
    const days = [...document.querySelectorAll('ol[aria-label="This week"] > li')];
    expect(days.map((day) => day.getAttribute('aria-label'))).toEqual([
      'Monday, today: solved',
      'Tuesday: not yet',
      'Wednesday: not yet',
      'Thursday: not yet',
      'Friday: not yet',
      'Saturday: not yet',
      'Sunday: not yet',
    ]);
  });

  it('offers Share result first, and no way back to the daily it is on', () => {
    expect(buttonNames()).toEqual([
      'Share result',
      'Share puzzle',
      'New puzzle',
      'Look at the solved board',
    ]);
  });
});

describe('WinSheet for an archive daily', () => {
  it("offers Today's daily and marks no today in a past week", () => {
    mountSheet({ kind: 'daily', date: MONDAY }, TUESDAY);

    expect(buttonNames()).toContain("Today's daily");
    const days = [...document.querySelectorAll('ol[aria-label="This week"] > li')];
    expect(days.map((day) => day.getAttribute('aria-label'))).toEqual([
      'Monday: solved later, not on the day',
      'Tuesday, today: not yet',
      'Wednesday: not yet',
      'Thursday: not yet',
      'Friday: not yet',
      'Saturday: not yet',
      'Sunday: not yet',
    ]);
  });
});

describe('SolvedBar', () => {
  it('says how long a code puzzle took and offers Share puzzle', async () => {
    const wrapper = mountBar(CODE_SOURCE, MONDAY);

    expect(wrapper.text()).toContain('Solved in 4:32');
    expect(wrapper.text()).not.toContain('streak');
    const share = wrapper.findAll('button')[0];
    expect(share?.text()).toBe('Share puzzle');
    await share?.trigger('click');
    expect(wrapper.emitted('sharePuzzle')).toHaveLength(1);
    expect(wrapper.findAll('button').map((button) => button.text())).toEqual([
      'Share puzzle',
      'New puzzle',
    ]);
  });

  it('adds the streak for a daily and offers Share result', async () => {
    const wrapper = mountBar({ kind: 'daily', date: MONDAY }, MONDAY);

    expect(wrapper.text()).toContain('Solved in 4:32 · 1-day streak');
    const share = wrapper.findAll('button')[0];
    expect(share?.text()).toBe('Share result');
    await share?.trigger('click');
    expect(wrapper.emitted('shareResult')).toHaveLength(1);
  });
});
