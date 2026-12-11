import { Mark, buildBoard, parsePuzzleFile } from '@game/engine';
import type { Board, Step } from '@game/engine';
import { describe, expect, it } from 'vitest';

import { balloonsTheme } from '../themes/balloons';
import { plainTheme } from '../themes/plain';
import example5Json from '../../../../packages/engine/test/fixtures/example5.json';
import {
  applyLabel,
  checkToastMs,
  checkToastText,
  hintSheetText,
  mistakesOf,
} from './hintSheetText';
import type { HintView } from './hintSheetText';

const parsed = parsePuzzleFile(example5Json);
if (!parsed.ok) {
  throw new Error('example5 fixture is not a valid puzzle');
}
const board: Board = buildBoard(parsed.value.puzzle);

function stepOf(...values: Mark[]): Step {
  return {
    technique: 'line-saturation',
    level: 1,
    lines: [3],
    decisions: values.map((value, index) => ({ piece: index, value })),
    detail: { need: 1, cap: 3, kept: 0, removedCount: values.length },
  };
}

describe('applyLabel', () => {
  it('names the remove word when every decision removes', () => {
    const { decisions } = stepOf(Mark.REMOVED, Mark.REMOVED);

    expect(applyLabel(decisions, balloonsTheme.strings)).toBe('Pop it for me');
    expect(applyLabel(decisions, plainTheme.strings)).toBe('Remove it for me');
  });

  it('says "Keep it for me" when every decision keeps', () => {
    const { decisions } = stepOf(Mark.KEPT);

    expect(applyLabel(decisions, balloonsTheme.strings)).toBe('Keep it for me');
    expect(applyLabel(decisions, plainTheme.strings)).toBe('Keep it for me');
  });

  it('says "Do it for me" when the decisions are mixed', () => {
    const { decisions } = stepOf(Mark.REMOVED, Mark.KEPT);

    expect(applyLabel(decisions, balloonsTheme.strings)).toBe('Do it for me');
  });
});

describe('hintSheetText', () => {
  it('words a logical step with the step explanation and an apply action', () => {
    const hint: HintView = { kind: 'step', step: stepOf(Mark.REMOVED), shownPieceId: null };

    const text = hintSheetText(hint, board, balloonsTheme.strings);

    expect(text.title).toBe('Next step');
    expect(text.body).toContain('Row 4');
    expect(text.action).toEqual({ kind: 'apply', label: 'Pop it for me' });
  });

  it('words a mistake that is not shown yet, with a "Show me" action', () => {
    const hint: HintView = { kind: 'mistake', step: null, shownPieceId: null };

    expect(hintSheetText(hint, board, balloonsTheme.strings)).toEqual({
      title: "There's a mistake",
      body: "One of your marks doesn't match the solution. Want to see which one?",
      action: { kind: 'reveal', label: 'Show me' },
    });
  });

  it('words a shown mistake with the theme word and a 1-based place, and no main action', () => {
    const hint: HintView = { kind: 'mistake', step: null, shownPieceId: 1 };

    const balloons = hintSheetText(hint, board, balloonsTheme.strings);
    const plain = hintSheetText(hint, board, plainTheme.strings);

    expect(balloons.title).toBe('Here it is');
    expect(balloons.body).toMatch(
      /^Your mark on the balloon at rows? \d( to \d)?, columns? \d( to \d)? is wrong\. Change it, or undo back to before it\.$/,
    );
    expect(plain.body).toContain('Your mark on the piece at');
    expect(balloons.action).toBeNull();
  });

  it('words the no-step outcome with a "Check" action', () => {
    const hint: HintView = { kind: 'stuck', step: null, shownPieceId: null };

    expect(hintSheetText(hint, board, plainTheme.strings)).toEqual({
      title: 'No simple step found',
      body: 'Nothing can be worked out from one row or column right now. Check your marks for mistakes instead.',
      action: { kind: 'check', label: 'Check' },
    });
  });
});

describe('check toast', () => {
  it('says "No mistakes so far" for 2.2 s', () => {
    expect(checkToastText(0)).toBe('No mistakes so far');
    expect(checkToastMs(0)).toBe(2200);
  });

  it('counts the mistakes for 2.6 s', () => {
    expect(checkToastText(1)).toBe('1 mistake found');
    expect(checkToastText(3)).toBe('3 mistakes found');
    expect(checkToastMs(3)).toBe(2600);
    expect(mistakesOf(2)).toBe('2 mistakes');
  });
});
