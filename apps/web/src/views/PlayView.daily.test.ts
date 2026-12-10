import { flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import type { Router } from 'vue-router';

import { dailyParams, dailySeed, encodeCode, generate } from '@game/engine';

import { EXAMPLE5_CODE, themeGlobal } from '../components/board/testHelpers';
import { clearGeneratedDailies } from '../daily/dailyPuzzles';
import { createInlineEngineClient } from '../engine/inlineEngine';
import type * as EngineWorkerModule from '../engine/useEngineWorker';
import { EngineWorkerError } from '../engine/useEngineWorker';
import type { EngineClient } from '../engine/useEngineWorker';
import { gameKey } from '../persistence/storage';
import { useGameStore } from '../stores/gameStore';
import PlayView from './PlayView.vue';

const engine = vi.hoisted(() => ({ client: null as EngineClient | null }));

// No Worker in happy-dom: the engine runs inline (the real worker is covered by the E2E tests).
vi.mock('../engine/useEngineWorker', async (importOriginal) => {
  const original = await importOriginal<typeof EngineWorkerModule>();
  return {
    ...original,
    useEngineWorker: () => engine.client,
  };
});

const MONDAY = '2027-01-04';
const TUESDAY = '2027-01-05';
const BEFORE_EPOCH = '2026-12-06';

function requireClient(): EngineClient {
  if (engine.client === null) {
    throw new Error('test engine client is not set up');
  }
  return engine.client;
}

function codeOfDaily(date: string): string {
  const result = generate(dailySeed(date), dailyParams(date));
  if (!result.ok) {
    throw new Error(`The daily of ${date} did not generate`);
  }
  return encodeCode(result.value.puzzle);
}

/** The share code of the puzzle on the board. */
function playedCode(): string {
  const { board } = useGameStore();
  if (board === null) {
    throw new Error('No puzzle is loaded');
  }
  return encodeCode(board.puzzle);
}

function setClock(date: string): void {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(`${date}T12:00:00`));
}

/** Every mounted view, unmounted after each test so that no earlier view keeps saving. */
const mounted: VueWrapper[] = [];

async function mountAt(path: string): Promise<{ wrapper: VueWrapper; router: Router }> {
  const pinia = createPinia();
  setActivePinia(pinia);
  const blank = { template: '<p>blank</p>' };
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'home', component: PlayView },
      { path: '/daily/:date', name: 'dailyDate', component: PlayView },
      { path: '/new', name: 'newPuzzle', component: blank },
    ],
  });
  await router.push(path);
  const wrapper = mount(PlayView, {
    global: { ...themeGlobal, plugins: [pinia, router] },
    attachTo: document.body,
  });
  mounted.push(wrapper);
  await flushPromises();
  return { wrapper, router };
}

beforeEach(() => {
  engine.client = createInlineEngineClient();
  localStorage.clear();
  clearGeneratedDailies();
  document.body.innerHTML = '';
});

afterEach(() => {
  for (const wrapper of mounted.splice(0)) {
    wrapper.unmount();
  }
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('PlayView on the daily routes', () => {
  it("generates today's daily at #/ and shows its date, number, size and tier", async () => {
    setClock(MONDAY);

    const { wrapper } = await mountAt('/');

    expect(useGameStore().source).toEqual({ kind: 'daily', date: MONDAY });
    expect(playedCode()).toBe(codeOfDaily(MONDAY));
    expect(wrapper.get('.play-header__label').text()).toBe('Daily #29');
    expect(wrapper.get('h1').text()).toBe('Mon 4 Jan');
    expect(wrapper.get('.play-chips').text()).toContain('6×6 · Easy');
    expect(wrapper.get('.play-chips').text()).toContain('0-day streak');
  });

  it('loads the daily with its solution, so Check and Hint work', async () => {
    setClock(MONDAY);

    await mountAt('/');

    expect(useGameStore().solution).not.toBeNull();
  });

  it('opens an archive date at #/daily/:date', async () => {
    setClock(TUESDAY);

    const { wrapper } = await mountAt(`/daily/${MONDAY}`);

    expect(useGameStore().source).toEqual({ kind: 'daily', date: MONDAY });
    expect(wrapper.get('.play-header__label').text()).toBe('Daily #29');
  });

  it.each([
    ['a future date', TUESDAY],
    ['a date before the first daily', BEFORE_EPOCH],
    ['a malformed date', 'tomorrow'],
  ])('redirects %s to #/', async (_name, date) => {
    setClock(MONDAY);

    const { router } = await mountAt(`/daily/${date}`);

    expect(router.currentRoute.value.path).toBe('/');
    expect(useGameStore().source).toEqual({ kind: 'daily', date: MONDAY });
  });

  it('resumes the puzzle stored in a daily save without generating', async () => {
    setClock(MONDAY);
    localStorage.setItem(
      gameKey(`daily-${MONDAY}`),
      JSON.stringify({
        marks: '10000000000000',
        history: { past: [[{ piece: 0, from: 0, to: 1 }]], future: [] },
        elapsedMs: 5000,
        hintsUsed: 0,
        checksUsed: 0,
        savedAt: 1,
        code: EXAMPLE5_CODE,
      }),
    );
    const generateSpy = vi.spyOn(requireClient(), 'generate');

    await mountAt('/');

    expect(generateSpy).not.toHaveBeenCalled();
    expect(playedCode()).toBe(EXAMPLE5_CODE);
    expect(useGameStore().marks[0]).toBe(1);
    expect(useGameStore().analysis.status).toBe('unique');
  });

  it('generates when the stored code is not valid', async () => {
    setClock(MONDAY);
    localStorage.setItem(gameKey(`daily-${MONDAY}`), JSON.stringify({ code: 'broken' }));

    await mountAt('/');

    expect(playedCode()).toBe(codeOfDaily(MONDAY));
  });

  it('offers Retry and a random puzzle when generation fails, and Retry works', async () => {
    setClock(MONDAY);
    vi.spyOn(requireClient(), 'generate').mockRejectedValueOnce(
      new EngineWorkerError('GENERATION_FAILED', 'no puzzle'),
    );

    const { wrapper } = await mountAt('/');

    expect(wrapper.get('[role="alert"]').text()).toBe("Today's puzzle couldn't be made");
    expect(
      wrapper
        .get('.daily-unavailable')
        .findAll('button')
        .map((button) => button.text()),
    ).toEqual(['Retry', 'Play a random puzzle']);
    await wrapper.get('.daily-unavailable button').trigger('click');
    await flushPromises();
    expect(wrapper.find('[data-piece-id="0"]').exists()).toBe(true);
  });

  it('says when the first daily is still ahead and offers no Retry', async () => {
    setClock(BEFORE_EPOCH);

    const { wrapper } = await mountAt('/');

    expect(wrapper.get('[role="alert"]').text()).toMatch(/first daily is on Mon 7 Dec/);
    expect(
      wrapper
        .get('.daily-unavailable')
        .findAll('button')
        .map((button) => button.text()),
    ).toEqual(['Play a random puzzle']);
  });

  it('shows the first-run card above the daily until it is dismissed', async () => {
    setClock(MONDAY);

    const { wrapper } = await mountAt('/');
    expect(wrapper.find('.first-run-card').exists()).toBe(true);
    await wrapper.get('.first-run-dismiss').trigger('click');

    expect(wrapper.find('.first-run-card').exists()).toBe(false);
  });
});
