import { describe, expect, it } from 'vitest';

import type { Marks, Step } from '@game/engine';
import { Mark, computeTargets, countSolutions, solveLogically } from '@game/engine';

import {
  completedStepCount,
  isWrongMark,
  nextTutorialStep,
  remainingOfStep,
  stepInstruction,
  stepNeedsKeep,
  tutorialPlan,
  TUTORIAL_TECHNIQUES,
} from './tutorialFlow';
import { balloonsTheme } from '../themes/balloons';
import { plainTheme } from '../themes/plain';
import { loadTutorialPuzzle } from './tutorialPuzzle';

const { board, solution } = loadTutorialPuzzle();

describe('tutorial puzzle', () => {
  it('is a 4×4 board with 6 to 8 pieces', () => {
    expect(board.puzzle.size).toBe(4);
    expect(board.puzzle.pieces.length).toBeGreaterThanOrEqual(6);
    expect(board.puzzle.pieces.length).toBeLessThanOrEqual(8);
  });

  it('has a 1×3 or 2×2 piece', () => {
    const hasBigPiece = board.puzzle.pieces.some(
      ({ width, height }) =>
        (width === 2 && height === 2) ||
        (width === 3 && height === 1) ||
        (width === 1 && height === 3),
    );

    expect(hasBigPiece).toBe(true);
  });

  it('has exactly one solution, and it is the stored one', () => {
    const result = countSolutions(board, 2);

    expect(result.count).toBe(1);
    expect(result.exhausted).toBe(true);
    expect(result.solutions[0]).toEqual(solution);
  });

  it('has targets that match its solution', () => {
    const { rows, cols } = computeTargets(board, solution);

    expect(rows).toEqual(board.puzzle.rowTargets);
    expect(cols).toEqual(board.puzzle.colTargets);
  });

  it('is solved by T1 and T2 alone', () => {
    const result = solveLogically(board, { enabled: TUTORIAL_TECHNIQUES });

    expect(result.status).toBe('solved');
    expect(result.steps.every(({ level }) => level === 1)).toBe(true);
  });

  it('takes 3 to 5 guided steps, removing and keeping pieces', () => {
    const plan = tutorialPlan(board);
    const values = plan.flatMap((step) => step.decisions.map(({ value }) => value));

    expect(plan.length).toBeGreaterThanOrEqual(3);
    expect(plan.length).toBeLessThanOrEqual(5);
    expect(values).toContain(Mark.REMOVED);
    expect(values).toContain(Mark.KEPT);
  });
});

describe('tutorial flow', () => {
  const emptyMarks: Marks = board.puzzle.pieces.map(() => Mark.UNKNOWN);

  it('starts with the first step of the plan', () => {
    expect(nextTutorialStep(board, emptyMarks)).toEqual(tutorialPlan(board)[0]);
  });

  it('follows every step to the end and then has no step left', () => {
    const marks = [...emptyMarks];
    for (const step of tutorialPlan(board)) {
      expect(nextTutorialStep(board, marks)).toEqual(step);
      for (const { piece, value } of step.decisions) {
        marks[piece] = value;
      }
    }

    expect(nextTutorialStep(board, marks)).toBeNull();
    expect(completedStepCount(tutorialPlan(board), marks)).toBe(tutorialPlan(board).length);
  });

  it('counts a step as completed only when all its pieces carry the decided mark', () => {
    const plan = tutorialPlan(board);
    const [first] = plan;
    const marks = [...emptyMarks];

    expect(completedStepCount(plan, marks)).toBe(0);
    for (const { piece, value } of first?.decisions ?? []) {
      marks[piece] = value;
    }
    expect(completedStepCount(plan, marks)).toBe(1);
  });

  it('keeps only the undecided pieces of a step, and nothing once all are decided', () => {
    const step = tutorialPlan(board).find(({ decisions }) => decisions.length > 1);
    const [first, ...others] = step?.decisions ?? [];
    const marks = [...emptyMarks];
    marks[first?.piece ?? 0] = first?.value ?? Mark.UNKNOWN;

    expect(remainingOfStep(step!, marks)?.decisions).toEqual(others);
    for (const { piece, value } of others) {
      marks[piece] = value;
    }
    expect(remainingOfStep(step!, marks)).toBeNull();
  });

  it.each([
    [Mark.REMOVED, true],
    [Mark.KEPT, false],
  ])('calls mark %i on a kept piece wrong: %s', (mark, isWrong) => {
    const keptPiece = solution.indexOf(true);

    expect(isWrongMark(solution, keptPiece, mark)).toBe(isWrong);
  });

  it('never calls clearing a piece wrong', () => {
    expect(isWrongMark(solution, 0, Mark.UNKNOWN)).toBe(false);
  });

  it('needs the keep action only for a step that keeps pieces', () => {
    const [first] = tutorialPlan(board);
    const keepStep = tutorialPlan(board).find((step) => step.decisions[0]?.value === Mark.KEPT);

    expect(stepNeedsKeep(null)).toBe(false);
    expect(stepNeedsKeep(keepStep ?? null)).toBe(true);
    expect(stepNeedsKeep(first ?? null)).toBe(first?.decisions[0]?.value === Mark.KEPT);
  });

  describe('stepInstruction', () => {
    const oneRemove: Step = {
      technique: 'line-saturation',
      lines: [],
      decisions: [{ piece: 0, value: Mark.REMOVED }],
    } as unknown as Step;
    const twoKeeps: Step = {
      technique: 'line-empty-full',
      lines: [],
      decisions: [
        { piece: 0, value: Mark.KEPT },
        { piece: 1, value: Mark.KEPT },
      ],
    } as unknown as Step;

    it('gives a summary and one line per input for a removal, in the theme words', () => {
      expect(stepInstruction(oneRemove, balloonsTheme.strings)).toEqual({
        summary: 'Pop the balloon with the thick ring.',
        touch: 'Tap it. The tool is already on Pop.',
        mouse: 'Click it.',
        keyboard: 'Arrow to it, then press Space.',
      });
    });

    it('uses right-click, K and the keep tool for pieces to keep', () => {
      expect(stepInstruction(twoKeeps, plainTheme.strings)).toEqual({
        summary: 'Mark the pieces with the thick ring as kept.',
        touch: 'Tap each one. The tool is already on Keep.',
        mouse: 'Right-click each one.',
        keyboard: 'Arrow to each one, then press K.',
      });
    });

    it('names each action when a step both removes and keeps', () => {
      const mixed = {
        ...oneRemove,
        decisions: [...oneRemove.decisions, { piece: 1, value: Mark.KEPT }],
      };

      const instruction = stepInstruction(mixed, plainTheme.strings);

      expect(instruction.mouse).toBe('Remove: Click it. Keep: Right-click it.');
      expect(instruction.summary).toBe(
        'Remove the piece with the thick ring. Mark the piece with the thick ring as kept.',
      );
    });
  });
});
