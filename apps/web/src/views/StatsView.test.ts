import { enableAutoUnmount, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';

import { themeGlobal } from '../components/board/testHelpers';
import { dailyParams } from '@game/engine';
import { DAILY_KEY } from '../persistence/storage';
import { difficultyLabel } from '../daily/formatDaily';
import StatsView from './StatsView.vue';

enableAutoUnmount(afterEach);

const RESULTS = {
  '2026-12-07': {
    solved: true,
    timeMs: 61000,
    hintsUsed: 0,
    checksUsed: 0,
    completedOnDay: false,
    number: 1,
  },
  '2026-12-08': {
    solved: true,
    timeMs: 90000,
    hintsUsed: 0,
    checksUsed: 0,
    completedOnDay: true,
    number: 2,
  },
};

function mountView(today: string) {
  vi.setSystemTime(new Date(`${today}T12:00:00`));
  localStorage.setItem(DAILY_KEY, JSON.stringify(RESULTS));
  const pinia = createPinia();
  setActivePinia(pinia);
  const router = createRouter({ history: createMemoryHistory(), routes: [] });
  return mount(StatsView, {
    global: { provide: themeGlobal.provide, plugins: [pinia, router] },
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('StatsView', () => {
  it('shows the streak card and the two tiles', () => {
    const wrapper = mountView('2026-12-10');

    expect(wrapper.get('h1').text()).toBe('Stats');
    expect(wrapper.text()).toContain('Current streak');
    expect(wrapper.get('.streak-card__value').text()).toBe('0 days');
    expect(wrapper.get('.stat-tiles').text()).toContain('Longest streak1 day');
    expect(wrapper.get('.stat-tiles').text()).toContain('Dailies solved2');
  });

  it('gives every day with a puzzle a full label and marks today', () => {
    const wrapper = mountView('2026-12-10');

    const today = wrapper.get('a[aria-label="Thursday 10 December: open, today"]');
    expect(today.attributes('aria-current')).toBe('date');
    expect(today.attributes('href')).toBe('/daily/2026-12-10');
    expect(wrapper.find('a[aria-label="Tuesday 8 December: solved on the day"]').exists()).toBe(
      true,
    );
    expect(wrapper.find('a[aria-label="Monday 7 December: solved later"]').exists()).toBe(true);
    expect(wrapper.find('a[aria-label="Wednesday 9 December: missed"]').exists()).toBe(true);
    expect(wrapper.findAll('[aria-current="date"]')).toHaveLength(1);
  });

  it('leaves days without a puzzle as plain text', () => {
    const wrapper = mountView('2026-12-10');

    expect(wrapper.find('a[aria-label^="Friday 11 December"]').exists()).toBe(false);
    expect(wrapper.text()).toContain('Friday 11 December: no puzzle');
  });

  it('names the month buttons after their target and disables them at the limits', async () => {
    const wrapper = mountView('2027-01-05');
    const previous = wrapper.get('button[aria-label^="Previous month"]');
    const next = wrapper.get('button[aria-label^="Next month"]');

    expect(previous.attributes('aria-label')).toBe('Previous month, December 2026');
    expect(next.attributes('aria-label')).toBe('Next month, not yet');
    expect(next.attributes('disabled')).toBeDefined();

    await previous.trigger('click');

    expect(wrapper.get('h2[aria-live="polite"]').text()).toBe('December 2026');
    expect(wrapper.get('button[aria-label^="Previous month"]').attributes('aria-label')).toBe(
      'Previous month, none before December 2026',
    );
    expect(wrapper.get('button[aria-label^="Next month"]').attributes('aria-label')).toBe(
      'Next month, January 2027',
    );
  });

  it('shows each weekday with its schedule and average time', () => {
    const wrapper = mountView('2026-12-10');

    const rows = wrapper.findAll('.average-list > div');
    expect(rows).toHaveLength(7);
    const expected = [
      '2026-12-07',
      '2026-12-08',
      '2026-12-09',
      '2026-12-10',
      '2026-12-11',
      '2026-12-12',
      '2026-12-13',
    ];
    expected.forEach((date, index) => {
      expect(rows[index]?.text()).toContain(difficultyLabel(dailyParams(date)));
    });
    expect(rows[0]?.text()).toContain('1:01');
    expect(rows[1]?.text()).toContain('1:30');
    expect(rows[2]?.text()).toContain('none');
  });
});
