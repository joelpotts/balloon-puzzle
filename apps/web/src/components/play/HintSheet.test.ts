import { Mark, buildBoard, parsePuzzleFile } from '@game/engine';
import type { Board, Step } from '@game/engine';
import { mount } from '@vue/test-utils';
import { ref } from 'vue';
import { beforeEach, describe, expect, it } from 'vitest';

import { THEME_KEY } from '../../composables/useTheme';
import type { HintView } from '../../hints/hintSheetText';
import { balloonsTheme } from '../../themes/balloons';
import { plainTheme } from '../../themes/plain';
import type { Theme } from '../../themes/types';
import example5Json from '../../../../../packages/engine/test/fixtures/example5.json';
import { setUpMotion } from '../ui/uiTestHelpers';
import HintSheet from './HintSheet.vue';

const parsed = parsePuzzleFile(example5Json);
if (!parsed.ok) {
  throw new Error('example5 fixture is not a valid puzzle');
}
const board: Board = buildBoard(parsed.value.puzzle);

const removeStep: Step = {
  technique: 'line-saturation',
  level: 1,
  lines: [3],
  decisions: [{ piece: 9, value: Mark.REMOVED }],
  detail: { need: 1, cap: 3, kept: 0, removedCount: 1 },
};

const STEP_HINT: HintView = { kind: 'step', step: removeStep, shownPieceId: null };
const MISTAKE_HINT: HintView = { kind: 'mistake', step: null, shownPieceId: null };
const SHOWN_HINT: HintView = { kind: 'mistake', step: null, shownPieceId: 1 };
const STUCK_HINT: HintView = { kind: 'stuck', step: null, shownPieceId: null };

function mountSheet(hint: HintView, theme: Theme = balloonsTheme, card = false) {
  return mount(HintSheet, {
    props: { hint, board, card },
    attachTo: document.body,
    global: { provide: { [THEME_KEY as symbol]: ref<Theme | null>(theme) } },
  });
}

function buttonNames(wrapper: ReturnType<typeof mountSheet>): string[] {
  return wrapper
    .findAll('button')
    .map((button) => button.attributes('aria-label') ?? button.text());
}

beforeEach(() => {
  setUpMotion();
  document.body.innerHTML = '';
});

describe('HintSheet', () => {
  it('is a region named "Hint" with the outcome title as its heading', () => {
    const wrapper = mountSheet(STEP_HINT);

    expect(wrapper.get('section').attributes('aria-label')).toBe('Hint');
    expect(wrapper.get('h2').text()).toBe('Next step');
  });

  it('shows a logical step with the explanation, the apply label and "Got it"', () => {
    const wrapper = mountSheet(STEP_HINT);

    expect(wrapper.get('p').text()).toContain('Row 4');
    expect(buttonNames(wrapper)).toEqual(['Close hint', 'Pop it for me', 'Got it']);
  });

  it('uses the plain theme word in the apply label', () => {
    const wrapper = mountSheet(STEP_HINT, plainTheme);

    expect(buttonNames(wrapper)).toContain('Remove it for me');
  });

  it('shows an unrevealed mistake with "Show me" and "Got it"', () => {
    const wrapper = mountSheet(MISTAKE_HINT);

    expect(wrapper.get('h2').text()).toBe("There's a mistake");
    expect(buttonNames(wrapper)).toEqual(['Close hint', 'Show me', 'Got it']);
  });

  it('shows a revealed mistake with only "Got it"', () => {
    const wrapper = mountSheet(SHOWN_HINT);

    expect(wrapper.get('h2').text()).toBe('Here it is');
    expect(wrapper.get('p').text()).toContain('Your mark on the balloon at');
    expect(buttonNames(wrapper)).toEqual(['Close hint', 'Got it']);
  });

  it('shows the no-step outcome with "Check" and "Got it"', () => {
    const wrapper = mountSheet(STUCK_HINT);

    expect(wrapper.get('h2').text()).toBe('No simple step found');
    expect(buttonNames(wrapper)).toEqual(['Close hint', 'Check', 'Got it']);
  });

  it('emits the action for each main button', async () => {
    const step = mountSheet(STEP_HINT);
    const mistake = mountSheet(MISTAKE_HINT);
    const stuck = mountSheet(STUCK_HINT);

    await step.get('.hint-sheet__action').trigger('click');
    await mistake.get('.hint-sheet__action').trigger('click');
    await stuck.get('.hint-sheet__action').trigger('click');

    expect(step.emitted('apply')).toHaveLength(1);
    expect(mistake.emitted('reveal')).toHaveLength(1);
    expect(stuck.emitted('check')).toHaveLength(1);
  });

  it('closes from "Got it", the close button and Escape', async () => {
    const wrapper = mountSheet(STUCK_HINT);

    await wrapper.get('.hint-sheet__dismiss').trigger('click');
    await wrapper.get('[aria-label="Close hint"]').trigger('click');
    await wrapper.get('section').trigger('keydown', { key: 'Escape' });

    expect(wrapper.emitted('close')).toHaveLength(3);
  });

  it('moves focus to its first button when it opens', async () => {
    const wrapper = mountSheet(STEP_HINT);

    await wrapper.vm.$nextTick();
    await wrapper.vm.$nextTick();

    expect(document.activeElement?.textContent).toContain('Pop it for me');
  });
});

describe('HintSheet as a desktop card', () => {
  it('has the same content, buttons and name as the docked sheet', () => {
    const wrapper = mountSheet(STEP_HINT, balloonsTheme, true);

    expect(wrapper.get('section').classes()).toContain('hint-sheet--card');
    expect(wrapper.get('section').attributes('aria-label')).toBe('Hint');
    expect(buttonNames(wrapper)).toEqual(['Close hint', 'Pop it for me', 'Got it']);
  });

  it('closes on Escape and moves focus to its first button, as the sheet does', async () => {
    const wrapper = mountSheet(STEP_HINT, balloonsTheme, true);

    await wrapper.vm.$nextTick();
    await wrapper.vm.$nextTick();
    await wrapper.get('section').trigger('keydown', { key: 'Escape' });

    expect(document.activeElement?.textContent).toContain('Pop it for me');
    expect(wrapper.emitted('close')).toHaveLength(1);
  });

  it('does not report a height: a card in the page does not cover the toast', () => {
    const wrapper = mountSheet(STEP_HINT, balloonsTheme, true);

    expect(wrapper.emitted('resize')).toBeUndefined();
  });
});
