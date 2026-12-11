import { flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';

import { createInlineEngineClient } from '../engine/inlineEngine';
import type * as EngineWorkerModule from '../engine/useEngineWorker';
import { EngineWorkerError } from '../engine/useEngineWorker';
import type { EngineClient } from '../engine/useEngineWorker';
import { clearGeneratedDailies } from './dailyPuzzles';
import { useDailyPuzzle } from './useDailyPuzzle';
import type { UseDailyPuzzle } from './useDailyPuzzle';

const engine = vi.hoisted(() => ({ client: null as EngineClient | null }));

vi.mock('../engine/useEngineWorker', async (importOriginal) => {
  const original = await importOriginal<typeof EngineWorkerModule>();
  return { ...original, useEngineWorker: () => engine.client };
});

const MONDAY = '2027-01-04';

function requireClient(): EngineClient {
  if (engine.client === null) {
    throw new Error('test engine client is not set up');
  }
  return engine.client;
}

const mounted: VueWrapper[] = [];

async function mountDaily(): Promise<UseDailyPuzzle> {
  const pinia = createPinia();
  setActivePinia(pinia);
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/', name: 'home', component: { template: '<p></p>' } }],
  });
  await router.push('/');
  let daily: UseDailyPuzzle | null = null;
  const Harness = defineComponent({
    setup() {
      daily = useDailyPuzzle();
      return () => null;
    },
  });
  mounted.push(mount(Harness, { global: { plugins: [pinia, router] } }));
  await flushPromises();
  if (daily === null) {
    throw new Error('The harness did not run');
  }
  return daily;
}

beforeEach(() => {
  engine.client = createInlineEngineClient();
  localStorage.clear();
  clearGeneratedDailies();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(`${MONDAY}T12:00:00`));
});

afterEach(() => {
  for (const wrapper of mounted.splice(0)) {
    wrapper.unmount();
  }
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('useDailyPuzzle failure reason', () => {
  it('has no failure when the daily is made', async () => {
    const daily = await mountDaily();

    expect(daily.status.value).toBe('ready');
    expect(daily.failure.value).toBeNull();
  });

  it.each([
    ['TIMEOUT', 'TIMEOUT'],
    ['CANCELLED', 'CANCELLED'],
    ['WORKER_ERROR', 'ERROR'],
    ['GENERATION_FAILED', 'ERROR'],
  ])('keeps a %s rejection as the reason %s', async (code, reason) => {
    vi.spyOn(requireClient(), 'generate').mockRejectedValueOnce(new EngineWorkerError(code, 'x'));

    const daily = await mountDaily();

    expect(daily.status.value).toBe('unavailable');
    expect(daily.failure.value).toBe(reason);
  });

  it('treats a rejection that is not a worker error as an error', async () => {
    vi.spyOn(requireClient(), 'generate').mockRejectedValueOnce('boom');

    const daily = await mountDaily();

    expect(daily.failure.value).toBe('ERROR');
  });

  it('clears the reason when the player tries again', async () => {
    vi.spyOn(requireClient(), 'generate').mockRejectedValueOnce(
      new EngineWorkerError('TIMEOUT', 'x'),
    );
    const daily = await mountDaily();

    daily.retry();
    await flushPromises();

    expect(daily.status.value).toBe('ready');
    expect(daily.failure.value).toBeNull();
  });
});
