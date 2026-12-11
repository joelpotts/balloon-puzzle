import { flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';

import { Mark } from '@game/engine';
import type { Step } from '@game/engine';

import { WRONG_MOVE_TEXT, WRONG_MOVE_UNDO_MS } from '../../help/useTutorial';
import { tutorialPlan } from '../../help/tutorialFlow';
import { loadTutorialPuzzle } from '../../help/tutorialPuzzle';
import { themeGlobal } from '../board/testHelpers';
import TutorialBoard from './TutorialBoard.vue';

const engine = vi.hoisted(() => ({ generate: null as ReturnType<typeof vi.fn> | null }));

vi.mock('../../engine/useEngineWorker', () => ({
  useEngineWorker: () => ({ generate: engine.generate, cancel: vi.fn() }),
}));

const { board, solution } = loadTutorialPuzzle();
const plan = tutorialPlan(board);
const GENERATED_CODE = 'AQUFEBEAGACANCFCNDIt';

function piece(wrapper: VueWrapper, pieceId: number) {
  return wrapper.get(`[data-piece-id="${pieceId}"]`);
}

/** Makes a step's moves the way the prompt says: click to remove, right-click to keep. */
async function playStep(wrapper: VueWrapper, step: Step): Promise<void> {
  for (const { piece: pieceId, value } of step.decisions) {
    await piece(wrapper, pieceId).trigger(value === Mark.KEPT ? 'contextmenu' : 'click');
  }
}

async function mountTutorial(): Promise<VueWrapper> {
  const pinia = createPinia();
  setActivePinia(pinia);
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<div />' } },
      { path: '/p/:code', component: { template: '<div />' } },
    ],
  });
  await router.push('/');
  return mount(TutorialBoard, {
    global: { ...themeGlobal, plugins: [pinia, router] },
    attachTo: document.body,
  });
}

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = '';
  engine.generate = vi.fn().mockResolvedValue({
    code: GENERATED_CODE,
    solution: '01101001001011',
    grade: { tier: 'easy', score: 1 },
  });
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('TutorialBoard', () => {
  it('opens on step 1 with the first step explained and its pieces highlighted', async () => {
    const wrapper = await mountTutorial();
    const [first] = plan;

    expect(wrapper.get('.tutorial-count').text()).toBe(`Step 1 of ${plan.length}`);
    expect(wrapper.get('.tutorial-prompt').text()).toMatch(/^(Row|Column) \d/);
    for (const { piece: pieceId } of first?.decisions ?? []) {
      expect(piece(wrapper, pieceId).attributes('aria-label')).toContain('part of the hint');
    }
  });

  it('shows one progress segment per step, the open one in accent', async () => {
    const wrapper = await mountTutorial();
    const [first] = plan;

    expect(wrapper.findAll('.tutorial-segment')).toHaveLength(plan.length);
    expect(wrapper.findAll('.tutorial-segment--current')).toHaveLength(1);
    expect(wrapper.get('.tutorial-bar').attributes('aria-hidden')).toBe('true');

    await playStep(wrapper, first!);

    expect(wrapper.findAll('.tutorial-segment--done')).toHaveLength(1);
    expect(wrapper.get('.tutorial-count').text()).toBe(`Step 2 of ${plan.length}`);
  });

  it('says how to make the move with touch, mouse and keyboard', async () => {
    const wrapper = await mountTutorial();
    const list = wrapper.get('ul.tutorial-inputs');

    expect(list.attributes('aria-label')).toMatch(/^How to (remove|keep) it$/);
    expect(list.findAll('li').map((item) => item.find('span').text())).toEqual([
      'Touch',
      'Mouse',
      'Keyboard',
    ]);
    expect(wrapper.get('.tutorial-prompt strong').text()).toMatch(/thick ring/);
  });

  it('takes back a wrong move after saying "Not quite, try again."', async () => {
    const wrapper = await mountTutorial();
    const keptPiece = solution.indexOf(true);

    await piece(wrapper, keptPiece).trigger('click');

    expect(wrapper.get('.tutorial-feedback').text()).toBe(WRONG_MOVE_TEXT);
    expect(piece(wrapper, keptPiece).attributes('aria-label')).toContain('removed');

    vi.advanceTimersByTime(WRONG_MOVE_UNDO_MS);
    await flushPromises();

    expect(piece(wrapper, keptPiece).attributes('aria-label')).toContain('undecided');
    expect(wrapper.get('.tutorial-feedback').text()).toBe('');
  });

  it('ignores a second move while a wrong one is still on the board', async () => {
    const wrapper = await mountTutorial();
    const keptPiece = solution.indexOf(true);
    const removedPiece = solution.indexOf(false);

    await piece(wrapper, keptPiece).trigger('click');
    await piece(wrapper, removedPiece).trigger('click');

    expect(piece(wrapper, removedPiece).attributes('aria-label')).toContain('undecided');
  });

  it('ends with "You\'ve got it!" and a button that starts a 6×6 easy puzzle', async () => {
    const wrapper = await mountTutorial();

    for (const step of plan) {
      await playStep(wrapper, step);
    }

    expect(wrapper.get('.tutorial-done').text()).toBe("You've got it!");
    const cta = wrapper.findAll('button').find((button) => button.text().includes('6×6 easy'));
    await cta?.trigger('click');
    await flushPromises();
    expect(engine.generate).toHaveBeenCalledWith(expect.any(String), { size: 6, tier: 'easy' });
  });

  it('never writes anything to localStorage', async () => {
    const wrapper = await mountTutorial();

    await piece(wrapper, solution.indexOf(true)).trigger('click');
    vi.advanceTimersByTime(WRONG_MOVE_UNDO_MS);
    for (const step of plan) {
      await playStep(wrapper, step);
    }
    vi.advanceTimersByTime(1000);

    expect(localStorage.length).toBe(0);
  });

  it('starts over from an empty board', async () => {
    const wrapper = await mountTutorial();
    const [first] = plan;
    await playStep(wrapper, first!);

    await wrapper
      .findAll('button')
      .find((button) => button.text() === 'Start over')
      ?.trigger('click');

    for (const { piece: pieceId } of first?.decisions ?? []) {
      expect(piece(wrapper, pieceId).attributes('aria-label')).not.toMatch(/removed|kept/);
    }
  });
});
