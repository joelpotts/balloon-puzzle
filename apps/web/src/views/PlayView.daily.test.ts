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
import {
  INSTALL_REMINDER_DISMISSED_KEY,
  INTRO_DISMISSED_KEY,
  gameKey,
} from '../persistence/storage';
import { initInstallPrompt, resetInstallPrompt } from '../pwa/installPrompt';
import { useGameStore } from '../stores/gameStore';
import PlayView from './PlayView.vue';
import { setDesktopViewport } from './testHelpers';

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
  setDesktopViewport(false);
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
  resetInstallPrompt();
});

describe('PlayView on the daily routes', () => {
  it("generates today's daily at #/ and shows its date, number, size and tier", async () => {
    setClock(MONDAY);

    const { wrapper } = await mountAt('/');

    expect(useGameStore().source).toEqual({ kind: 'daily', date: MONDAY });
    expect(playedCode()).toBe(codeOfDaily(MONDAY));
    expect(wrapper.get('.play-title__label').text()).toBe('Daily #29');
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
    expect(wrapper.get('.play-title__label').text()).toBe('Daily #29');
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

  it('offers Try again and a random puzzle when generation fails, and Try again works', async () => {
    setClock(MONDAY);
    vi.spyOn(requireClient(), 'generate').mockRejectedValueOnce(
      new EngineWorkerError('GENERATION_FAILED', 'no puzzle'),
    );

    const { wrapper } = await mountAt('/');

    const card = wrapper.get('[role="alert"]');
    expect(card.get('h2').text()).toBe('Today’s puzzle couldn’t be made');
    expect(card.text()).toContain('Something went wrong while making it.');
    expect(card.findAll('button').map((button) => button.text())).toEqual([
      'Try again',
      'Play a random puzzle6×6 · Easy, your last choice',
    ]);
    // The header still shows while the puzzle is missing.
    expect(wrapper.get('h1').text()).toBe('Mon 4 Jan');
    expect(wrapper.get('.daily-heading').text()).toContain('Daily #29');
    await card.get('button').trigger('click');
    await flushPromises();
    expect(wrapper.find('[data-piece-id="0"]').exists()).toBe(true);
  });

  it.each([
    ['TIMEOUT', 'It took too long on this device. Trying again usually works.'],
    ['CANCELLED', 'You stopped it before it was ready.'],
    ['WORKER_ERROR', 'Something went wrong while making it.'],
  ])('explains a %s failure', async (code, body) => {
    setClock(MONDAY);
    vi.spyOn(requireClient(), 'generate').mockRejectedValueOnce(new EngineWorkerError(code, 'x'));

    const { wrapper } = await mountAt('/');

    expect(wrapper.get('[role="alert"]').text()).toContain(body);
  });

  it('words the failure for an archive date', async () => {
    setClock(TUESDAY);
    vi.spyOn(requireClient(), 'generate').mockRejectedValueOnce(new EngineWorkerError('X', 'x'));

    const { wrapper } = await mountAt(`/daily/${MONDAY}`);

    expect(wrapper.get('[role="alert"] h2').text()).toBe('This puzzle couldn’t be made');
  });

  it('shows the creating card in the page after 150 ms, and Cancel leads to the cancelled text', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
    vi.setSystemTime(new Date(`${MONDAY}T12:00:00`));
    const engineClient = requireClient();
    let rejectGenerate: (error: Error) => void = () => undefined;
    vi.spyOn(engineClient, 'generate').mockReturnValueOnce(
      new Promise((_resolve, reject) => {
        rejectGenerate = reject;
      }),
    );
    vi.spyOn(engineClient, 'cancel').mockImplementation(() => {
      rejectGenerate(new EngineWorkerError('CANCELLED', 'The call was cancelled.'));
    });

    const { wrapper } = await mountAt('/');
    expect(wrapper.find('[role="status"]').exists()).toBe(false);
    await vi.advanceTimersByTimeAsync(150);

    const card = wrapper.get('[role="status"]');
    expect(card.text()).toContain('Making today’s puzzle…');
    expect(wrapper.text()).toContain('Big puzzles can take a few seconds on some phones.');
    expect(wrapper.find('dialog').exists()).toBe(false);
    expect(wrapper.get('h1').text()).toBe('Mon 4 Jan');
    await card.get('button').trigger('click');
    await flushPromises();

    expect(wrapper.find('[role="status"]').exists()).toBe(false);
    expect(wrapper.get('[role="alert"]').text()).toContain('You stopped it before it was ready.');
  });

  it('shows the not-started page, with no date header and no Try again', async () => {
    setClock(BEFORE_EPOCH);

    const { wrapper } = await mountAt('/');

    expect(wrapper.get('h1').text()).toBe('The first daily is on its way');
    expect(wrapper.text()).toContain('Daily puzzles start on Monday 7 December 2026.');
    expect(wrapper.find('.daily-heading').exists()).toBe(false);
    expect(wrapper.findAll('button').map((button) => button.text())).toEqual([
      'Play a random puzzle',
    ]);
  });

  it('shows the first-run card above the daily until it is dismissed', async () => {
    setClock(MONDAY);

    const { wrapper } = await mountAt('/');
    expect(wrapper.find('.first-run-card').exists()).toBe(true);
    expect(wrapper.get('.first-run-card h2').text()).toBe('Learn the game in a minute');
    expect(wrapper.get('.first-run-link').text()).toBe('Start tutorial');
    await wrapper.get('.first-run-dismiss').trigger('click');

    expect(wrapper.find('.first-run-card').exists()).toBe(false);
  });
});

describe('the install reminder on the daily', () => {
  const REMINDER = '.install-reminder';

  function startInstall(isStandalone = false): EventTarget {
    const target = new EventTarget();
    initInstallPrompt({
      target,
      matchMedia: () => ({ matches: isStandalone }),
      navigatorStandalone: undefined,
      userAgentInfo: { userAgent: 'Firefox', maxTouchPoints: 0 },
    });
    return target;
  }

  it('shows above the board once the first-run card is gone', async () => {
    setClock(MONDAY);
    localStorage.setItem(INTRO_DISMISSED_KEY, 'true');
    startInstall();

    const { wrapper } = await mountAt('/');

    expect(wrapper.find(REMINDER).exists()).toBe(true);
    expect(wrapper.get(REMINDER).text()).toContain('Play offline: install it');
  });

  it('waits while the "New here?" card is showing', async () => {
    setClock(MONDAY);
    startInstall();

    const { wrapper } = await mountAt('/');

    expect(wrapper.text()).toContain('New here?');
    expect(wrapper.find(REMINDER).exists()).toBe(false);
  });

  it('is not shown on an archive daily', async () => {
    setClock(TUESDAY);
    localStorage.setItem(INTRO_DISMISSED_KEY, 'true');
    startInstall();

    const { wrapper } = await mountAt(`/daily/${MONDAY}`);

    expect(wrapper.find(REMINDER).exists()).toBe(false);
  });

  it('is hidden when the app is installed', async () => {
    setClock(MONDAY);
    localStorage.setItem(INTRO_DISMISSED_KEY, 'true');
    startInstall(true);

    const { wrapper } = await mountAt('/');

    expect(wrapper.find(REMINDER).exists()).toBe(false);
  });

  it('is hidden after "Not now", and that is stored', async () => {
    setClock(MONDAY);
    localStorage.setItem(INTRO_DISMISSED_KEY, 'true');
    startInstall();
    const { wrapper } = await mountAt('/');

    await wrapper.get(`${REMINDER} button[aria-label="Not now"]`).trigger('click');

    expect(wrapper.find(REMINDER).exists()).toBe(false);
    expect(localStorage.getItem(INSTALL_REMINDER_DISMISSED_KEY)).toBe('true');
  });

  it('stays hidden on the next visit once dismissed, and survives corrupt storage', async () => {
    setClock(MONDAY);
    localStorage.setItem(INTRO_DISMISSED_KEY, 'true');
    localStorage.setItem(INSTALL_REMINDER_DISMISSED_KEY, 'true');
    startInstall();
    expect((await mountAt('/')).wrapper.find(REMINDER).exists()).toBe(false);

    localStorage.setItem(INSTALL_REMINDER_DISMISSED_KEY, '{not json');
    expect((await mountAt('/')).wrapper.find(REMINDER).exists()).toBe(true);
  });

  it('shows the Install button only when the browser offered the prompt', async () => {
    setClock(MONDAY);
    localStorage.setItem(INTRO_DISMISSED_KEY, 'true');
    const target = startInstall();
    const { wrapper } = await mountAt('/');
    const how = wrapper.findAll(`${REMINDER} button`).find((button) => button.text() === 'How?');
    expect(how?.attributes('aria-expanded')).toBe('false');
    await how?.trigger('click');
    expect(how?.attributes('aria-expanded')).toBe('true');
    expect(wrapper.get(REMINDER).text()).toContain("Use your browser's menu");

    const prompt = vi.fn(() => Promise.resolve());
    target.dispatchEvent(
      Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
        prompt,
        userChoice: Promise.resolve({ outcome: 'accepted' }),
      }),
    );
    await flushPromises();
    const install = wrapper
      .findAll(`${REMINDER} button`)
      .find((button) => button.text() === 'Install');
    await install?.trigger('click');

    expect(prompt).toHaveBeenCalledOnce();
  });
});
