import { buildBoard, nextStep, parsePuzzleFile, solveLogically } from '@game/engine';
import type { Board, Step, TechniqueId } from '@game/engine';
import { describe, expect, it } from 'vitest';

import { balloonsTheme } from '../themes/balloons';
import { plainTheme } from '../themes/plain';
import bandSumStateJson from '../../../../packages/engine/test/fixtures/techniques/bandSumState.json';
import contradictionJson from '../../../../packages/engine/test/fixtures/techniques/contradiction.json';
import example5Json from '../../../../packages/engine/test/fixtures/example5.json';
import lineFitJson from '../../../../packages/engine/test/fixtures/techniques/lineFit.json';
import pairOverlapJson from '../../../../packages/engine/test/fixtures/techniques/pairOverlap.json';
import pairSubsetJson from '../../../../packages/engine/test/fixtures/techniques/pairSubset.json';
import tripleWindowJson from '../../../../packages/engine/test/fixtures/techniques/tripleWindow.json';
import { explain } from './explain';
import { HINT_TECHNIQUES } from './nextHint';

const { strings } = balloonsTheme;

function loadBoard(json: unknown): Board {
  const parsed = parsePuzzleFile(json);
  if (!parsed.ok) {
    throw new Error(`fixture is not a valid puzzle: ${parsed.error.code}`);
  }
  return buildBoard(parsed.value.puzzle);
}

/** The steps a hint-following player sees from an empty board. */
function hintSteps(board: Board): Step[] {
  return solveLogically(board, { enabled: HINT_TECHNIQUES }).steps;
}

function firstStepOf(board: Board, technique: TechniqueId): Step {
  const step = hintSteps(board).find((candidate) => candidate.technique === technique);
  if (step === undefined) {
    throw new Error(`the fixture has no ${technique} step`);
  }
  return step;
}

describe('explain', () => {
  const example5 = loadBoard(example5Json);
  const exampleSteps = hintSteps(example5);

  it('explains line-empty-full for a full line', () => {
    const board = loadBoard(contradictionJson);

    expect(explain(firstStepOf(board, 'line-empty-full'), board, strings)).toMatchInlineSnapshot(
      `"Row 3 needs all 5 squares, so every balloon in it must be kept."`,
    );
  });

  it('explains line-empty-full for a line that needs 0', () => {
    const step: Step = {
      technique: 'line-empty-full',
      level: 1,
      lines: [2],
      decisions: [
        { piece: 6, value: 1 },
        { piece: 7, value: 1 },
      ],
      detail: { target: 0, count: 2 },
    };

    expect(explain(step, example5, strings)).toMatchInlineSnapshot(
      `"Row 3 needs 0 squares, so every balloon in it must be popped."`,
    );
  });

  it('explains line-saturation when a piece is too big for the need (example5, first step)', () => {
    expect(explain(exampleSteps[0]!, example5, strings)).toMatchInlineSnapshot(
      `"Row 4 needs 1 more square, but this balloon covers 3 of them, so it must be popped."`,
    );
  });

  it('explains line-saturation when the undecided pieces are all needed', () => {
    expect(explain(exampleSteps[1]!, example5, strings)).toMatchInlineSnapshot(
      `"Column 3 needs 4 more squares and the undecided balloons cover exactly 4, so they must all be kept."`,
    );
  });

  it('explains line-saturation when the line already has what it needs', () => {
    expect(explain(exampleSteps[2]!, example5, strings)).toMatchInlineSnapshot(
      `"Column 2 already has its 3 squares from kept balloons, so the rest must be popped."`,
    );
  });

  it('explains line-fit', () => {
    const board = loadBoard(lineFitJson);

    expect(explain(firstStepOf(board, 'line-fit'), board, strings)).toMatchInlineSnapshot(
      `"Column 1 needs 2 more squares from balloons covering 2 and 1 squares. No way of making 2 squares uses the balloon covering 1 square, so it must be popped. Every way of making 2 squares uses the balloon covering 2 squares, so it must be kept."`,
    );
  });

  it('explains pair-subset', () => {
    const board = loadBoard(pairSubsetJson);

    expect(explain(firstStepOf(board, 'pair-subset'), board, strings)).toMatchInlineSnapshot(
      `"Every undecided balloon in column 2 is also in column 1. Column 1 needs 2 more squares and column 2 needs 2, so the other balloon in column 1 must cover exactly 0 squares. That means this balloon must be popped."`,
    );
  });

  it('explains pair-overlap for parallel lines', () => {
    const board = loadBoard(pairOverlapJson);

    expect(explain(firstStepOf(board, 'pair-overlap'), board, strings)).toMatchInlineSnapshot(
      `"Row 1 needs 1 more square and row 2 needs 3. The 2 balloons they share can cover exactly 1 square of that. So 2 balloons must be popped and 2 must be kept."`,
    );
  });

  it('explains pair-overlap for a row and a column with the generic window text', () => {
    const step: Step = {
      technique: 'pair-overlap',
      level: 3,
      lines: [1, 7],
      decisions: [{ piece: 3, value: 2 }],
      detail: { needs: [2, 1], groupSizes: [1, 2], groupPieces: [3, 4, 5] },
    };

    expect(explain(step, example5, strings)).toMatchInlineSnapshot(
      `"Look at row 2 and column 3 together. They still need 2 and 1 squares from the 3 undecided balloons that touch them, and every way of doing that ends the same: this balloon must be kept."`,
    );
  });

  it('explains triple-window', () => {
    const board = loadBoard(tripleWindowJson);

    expect(explain(firstStepOf(board, 'triple-window'), board, strings)).toMatchInlineSnapshot(
      `"Look at row 1, row 2 and column 4 together. They still need 2, 2 and 2 squares from the 6 undecided balloons that touch them, and every way of doing that ends the same: this balloon must be kept."`,
    );
  });

  it('explains band-sum', () => {
    const board = loadBoard(bandSumStateJson);
    // The state the default techniques cannot advance (see the engine's bandSum.test.ts).
    const stuck = solveLogically(board);
    const bandStep = nextStep(board, stuck.marks, { enabled: ['band-sum'] });

    expect(bandStep?.technique).toBe('band-sum');
    expect(explain(bandStep!, board, strings)).toMatchInlineSnapshot(
      `"Taking rows 6 to 9 together, they still need 8 squares. The undecided balloons in them cover 1 or 2 of those squares each, and every way of adding up ends the same: this balloon must be popped."`,
    );
  });

  it('explains contradiction when the assumption was "kept"', () => {
    const board = loadBoard(contradictionJson);

    expect(explain(firstStepOf(board, 'contradiction'), board, strings)).toMatchInlineSnapshot(
      `"Suppose this balloon were kept. Then, following the simple steps from there, row 5 could not reach its target. So it must be popped."`,
    );
  });

  it('explains contradiction when the assumption was "removed"', () => {
    const step: Step = {
      technique: 'contradiction',
      level: 5,
      lines: [3],
      assumption: { piece: 2, value: 1 },
      decisions: [{ piece: 2, value: 2 }],
      detail: { chainLength: 0, brokenLine: 3, chainPieces: [] },
    };

    expect(explain(step, example5, strings)).toMatchInlineSnapshot(
      `"Suppose this balloon were popped. Then row 4 could not reach its target. So it must be kept."`,
    );
  });

  it('uses the theme words and numbers lines from 1', () => {
    const text = explain(exampleSteps[0]!, example5, plainTheme.strings);

    expect(text).toContain('Row 4');
    expect(text).toContain('removed');
    expect(text).not.toMatch(/balloon|pop/i);
  });

  it('returns the example from PLAN §3.3: the first hint is row 4, the second column 3', () => {
    expect(exampleSteps[0]?.lines).toEqual([3]);
    expect(exampleSteps[0]?.decisions).toEqual([{ piece: 9, value: 1 }]);
    expect(exampleSteps[1]?.lines).toEqual([7]);
    expect(exampleSteps[1]?.decisions.map(({ piece }) => piece)).toEqual([1, 7, 12]);
  });
});
