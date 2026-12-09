import { describe, expect, it } from 'vitest';

import {
  Mark,
  buildBoard,
  countSolutions,
  nextStep,
  parsePuzzleFile,
  solveLogically,
} from '../../../src/index.js';
import type { Board, Marks, Step } from '../../../src/index.js';
import { createContext } from '../../../src/solver/logical.js';
import { bandSum } from '../../../src/solver/techniques/bandSum.js';
import bandSumStateJson from '../../fixtures/techniques/bandSumState.json' with { type: 'json' };
import { singleCellBoard } from '../../helpers/singleCellBoard.js';

const { UNKNOWN, KEPT, REMOVED } = Mark;
const AXIS_ROW = 0;
const AXIS_COL = 1;

function loadBoard(json: unknown): Board {
  const parsed = parsePuzzleFile(json);
  if (!parsed.ok) {
    throw new Error('band-sum fixture must be a valid puzzle file');
  }
  return buildBoard(parsed.value.puzzle);
}

function allUnknown(board: Board): Marks {
  return board.puzzle.pieces.map(() => UNKNOWN);
}

// No unique puzzle of size 3–6 needs band-sum after T1–T5 (scripts/findFixtures.ts finds none),
// so this is a state test: a 9×9 board with two solutions, from a one-off random search over
// kept sets of a fixed tiling, taken where the default solver gets stuck.
describe('band-sum on a state T1–T5 cannot advance', () => {
  const board = loadBoard(bandSumStateJson);
  const stuck = solveLogically(board);

  it('starts from a state where every default technique is stuck', () => {
    expect(stuck.status).toBe('stuck');
    expect(nextStep(board, stuck.marks)).toBeNull();
  });

  it('removes the only one-cell piece in rows 6–9, whose remaining weight is even', () => {
    // Rows 6–9 still need 8 cells, and every other unknown piece has 2 cells in those rows, so
    // piece 16 (1 cell in row 6) would make the total odd.
    const step = bandSum.find(createContext(board, stuck.marks));

    expect(step).toEqual<Step>({
      technique: 'band-sum',
      level: 4,
      lines: [5, 6, 7, 8],
      decisions: [{ piece: 16, value: REMOVED }],
      detail: {
        from: 5,
        to: 8,
        axis: AXIS_ROW,
        remaining: 8,
        weights: [1, 2],
        groupSizes: [1, 8],
        groupPieces: [16, 18, 19, 21, 23, 24, 25, 27, 29],
        groupMin: [0, 4],
        groupMax: [0, 4],
      },
    });
  });

  it('makes a decision that holds in every solution from that state', () => {
    const result = countSolutions(board, Infinity, { startMarks: stuck.marks });

    expect(result.exhausted).toBe(true);
    expect(result.count).toBe(2);
    expect(result.solutions.map((solution) => solution[16])).toEqual([false, false]);
  });
});

describe('bandSum.find', () => {
  it('tries row bands before column bands, shortest first', () => {
    // Rows 1–2 need nothing: the first band, rows 1–2, removes their six pieces.
    const board = singleCellBoard(3, [0, 0, 1], [1, 0, 0]);

    const step = bandSum.find(createContext(board, allUnknown(board)));

    expect(step?.lines).toEqual([0, 1]);
    expect(step?.decisions).toEqual([0, 1, 2, 3, 4, 5].map((piece) => ({ piece, value: REMOVED })));
    expect(step?.detail).toMatchObject({ from: 0, to: 1, axis: AXIS_ROW, remaining: 0 });
  });

  it('uses a column band when no row band decides anything', () => {
    // Every row needs 1 of 3; columns 2–3 need 0, so the first column band decides.
    const board = singleCellBoard(3, [1, 1, 1], [3, 0, 0]);

    const step = bandSum.find(createContext(board, allUnknown(board)));

    expect(step?.lines).toEqual([4, 5]);
    expect(step?.detail).toMatchObject({ from: 1, to: 2, axis: AXIS_COL, remaining: 0 });
    expect(step?.decisions.every(({ value }) => value === REMOVED)).toBe(true);
  });

  it('keeps a weight group whose pieces are all needed to reach the band total', () => {
    // Rows 1–2 need 4 of their 6 pieces, but two are already removed: keep the other four.
    const board = singleCellBoard(3, [2, 2, 1], [2, 2, 1]);
    const marks: Marks = [
      UNKNOWN,
      UNKNOWN,
      REMOVED,
      UNKNOWN,
      UNKNOWN,
      REMOVED,
      UNKNOWN,
      UNKNOWN,
      UNKNOWN,
    ];

    const step = bandSum.find(createContext(board, marks));

    expect(step?.lines).toEqual([0, 1]);
    expect(step?.decisions).toEqual([0, 1, 3, 4].map((piece) => ({ piece, value: KEPT })));
  });

  it('finds nothing when every band can still be met in several ways', () => {
    const board = singleCellBoard(3, [1, 1, 1], [1, 1, 1]);

    expect(bandSum.find(createContext(board, allUnknown(board)))).toBeNull();
  });
});
