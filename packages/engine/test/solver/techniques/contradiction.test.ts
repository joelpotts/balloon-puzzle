/// <reference types="node" />
// The engine test tsconfig has no Node types; this file needs them only for the opt-in bench.
import { describe, expect, it } from 'vitest';

import {
  Mark,
  PROFILES,
  buildBoard,
  computeTargets,
  countSolutions,
  createRng,
  parsePuzzleFile,
  randomTiling,
  solveLogically,
  tilingFromCells,
} from '../../../src/index.js';
import type { Board, Marks, Solution, Step, TechniqueId } from '../../../src/index.js';
import { applyStep, copyContext, createContext, runLoop } from '../../../src/solver/logical.js';
import {
  MAX_CHAIN_PIECES,
  PROPAGATION_MAX_LEVEL,
  PROPAGATION_STEP_LIMIT,
  chainPiecesOf,
  findContradiction,
  tryAssumption,
} from '../../../src/solver/techniques/contradiction.js';
import type { Assumption } from '../../../src/solver/techniques/contradiction.js';
import { selectTechniques } from '../../../src/solver/techniques/index.js';
import type { SolverContext } from '../../../src/solver/types.js';
import contradictionJson from '../../fixtures/techniques/contradiction.json' with { type: 'json' };
import { singleCellBoard } from '../../helpers/singleCellBoard.js';

const { UNKNOWN, KEPT, REMOVED } = Mark;

const WITH_CONTRADICTION: TechniqueId[] = [
  'line-empty-full',
  'line-saturation',
  'line-fit',
  'pair-subset',
  'pair-overlap',
  'triple-window',
  'contradiction',
];

/**
 * The fixture's state just before its contradiction step: T1 keeps row 3 (pieces 6, 7, 8), T2
 * removes the 3-wide piece 9 from row 4, and two T5 steps remove pieces 0 and 3.
 */
const STATE_BEFORE_CONTRADICTION: Marks = [
  REMOVED,
  UNKNOWN,
  UNKNOWN,
  REMOVED,
  UNKNOWN,
  UNKNOWN,
  KEPT,
  KEPT,
  KEPT,
  REMOVED,
  UNKNOWN,
  UNKNOWN,
  UNKNOWN,
  UNKNOWN,
  UNKNOWN,
  UNKNOWN,
];

/**
 * If piece 2 (row 1, column 3) stayed, row 1 would lose pieces 1 and 4, and the propagation
 * (pieces 5, 12, 13 and 14 next) would leave row 5 unable to cover exactly its target.
 */
const EXPECTED_STEP: Step = {
  technique: 'contradiction',
  level: 5,
  lines: [4],
  assumption: { piece: 2, value: KEPT },
  decisions: [{ piece: 2, value: REMOVED }],
  detail: { chainLength: 5, brokenLine: 4, chainPieces: [1, 4, 5, 12, 13, 14] },
};
const CHAIN_LENGTH = 5;

function loadFixture(json: unknown): { board: Board; solution: Solution } {
  const parsed = parsePuzzleFile(json);
  if (!parsed.ok || !parsed.value.solution) {
    throw new Error('technique fixture must be a valid puzzle file with a solution');
  }
  return { board: buildBoard(parsed.value.puzzle), solution: parsed.value.solution };
}

const propagators = selectTechniques({ maxLevel: PROPAGATION_MAX_LEVEL });

/** Every piece the propagation decides after the assumption, uncapped, in decision order. */
function piecesDecidedAfterAssuming(ctx: SolverContext, assumption: Assumption): number[] {
  const trial = copyContext(ctx);
  applyStep(trial, { decisions: [assumption] });
  const { steps } = runLoop(trial, propagators, PROPAGATION_STEP_LIMIT);
  return steps.flatMap(({ decisions }) => decisions.map(({ piece }) => piece));
}

describe('contradiction fixture (found by scripts/findFixtures.ts)', () => {
  const { board, solution } = loadFixture(contradictionJson);

  it('has exactly one solution', () => {
    const result = countSolutions(board, 2);

    expect(result.count).toBe(1);
    expect(result.solutions[0]).toEqual(solution);
  });

  it('is stuck with maxLevel 4, also with band-sum on', () => {
    expect(solveLogically(board, { maxLevel: 4 }).status).toBe('stuck');
    expect(
      solveLogically(board, {
        enabled: ['triple-window', 'band-sum', 'line-fit', 'line-saturation'],
      }).status,
    ).toBe('stuck');
  });

  it('is solved once contradiction is enabled', () => {
    const result = solveLogically(board, { enabled: WITH_CONTRADICTION });

    expect(result.status).toBe('solved');
    expect(result.marks.map((mark) => mark === KEPT)).toEqual(solution);
  });

  it('takes exactly one contradiction step, with the expected assumption and chain', () => {
    const { steps } = solveLogically(board, { enabled: WITH_CONTRADICTION });

    const contradictionSteps = steps.filter(({ technique }) => technique === 'contradiction');

    expect(contradictionSteps).toEqual([EXPECTED_STEP]);
    expect(steps.map(({ technique }) => technique).slice(0, 5)).toEqual([
      'line-empty-full',
      'line-saturation',
      'triple-window',
      'triple-window',
      'contradiction',
    ]);
  });

  it('reaches that step from the state the solver was stuck in', () => {
    const ctx = createContext(board, STATE_BEFORE_CONTRADICTION);

    expect(findContradiction(ctx, propagators)).toEqual(EXPECTED_STEP);
  });
});

describe('tryAssumption', () => {
  const { board } = loadFixture(contradictionJson);
  const assumption = EXPECTED_STEP.assumption!;

  it('finds the contradiction when the step limit equals the chain length', () => {
    const ctx = createContext(board, STATE_BEFORE_CONTRADICTION);

    expect(tryAssumption(ctx, assumption, propagators, CHAIN_LENGTH)).toEqual(EXPECTED_STEP);
    expect(tryAssumption(ctx, assumption, propagators, CHAIN_LENGTH + 1)).toEqual(EXPECTED_STEP);
  });

  it('gives up when the step limit is one below the chain length', () => {
    const ctx = createContext(board, STATE_BEFORE_CONTRADICTION);

    expect(tryAssumption(ctx, assumption, propagators, CHAIN_LENGTH - 1)).toBeNull();
  });

  it('does not change the context it is given', () => {
    const ctx = createContext(board, STATE_BEFORE_CONTRADICTION);
    const before = structuredClone(ctx);

    tryAssumption(ctx, assumption, propagators, PROPAGATION_STEP_LIMIT);

    expect(ctx).toEqual(before);
  });

  it('reports a line broken by the assumption itself with a chain length of 0', () => {
    // Row 1 of a 3×3 board of single cells has target 0 but its pieces are still unknown.
    const board3 = singleCellBoard(3, [0, 1, 1], [1, 1, 0]);
    const ctx = createContext(
      board3,
      board3.puzzle.pieces.map(() => UNKNOWN),
    );

    const step = tryAssumption(ctx, { piece: 0, value: KEPT }, propagators, 0);

    expect(step?.decisions).toEqual([{ piece: 0, value: REMOVED }]);
    expect(step?.lines).toEqual([0]);
    expect(step?.detail).toEqual({ chainLength: 0, brokenLine: 0, chainPieces: [] });
  });
});

describe('findContradiction', () => {
  it('propagates for at most 200 steps and uses only techniques up to level 3', () => {
    expect(PROPAGATION_STEP_LIMIT).toBe(200);
    expect(propagators.map(({ id }) => id)).toEqual([
      'line-empty-full',
      'line-saturation',
      'line-fit',
      'pair-subset',
      'pair-overlap',
    ]);
  });

  it('returns null when no single assumption breaks a line', () => {
    // Every row and column needs exactly one of three: six solutions, no forced piece.
    const board = singleCellBoard(3, [1, 1, 1], [1, 1, 1]);
    const ctx = createContext(
      board,
      board.puzzle.pieces.map(() => UNKNOWN),
    );

    expect(findContradiction(ctx, propagators)).toBeNull();
  });

  it('caps chainPieces at 20 when the propagation decides more pieces', () => {
    // Rows 1–4 are single cells; row 5 is A, a 2-wide B (columns 2–3), C and D. Column 2 needs
    // 4 cells, so B must go, but column 3 needs all 5. Keeping piece 0 fills rows 1–4 and then
    // runs into that clash after more than 20 decisions.
    const labels = [...Array.from({ length: 20 }, (_, cell) => cell), 20, 21, 21, 22, 23];
    const tiling = tilingFromCells(5, labels);
    if (!tiling.ok) {
      throw new Error('bad test tiling');
    }
    const board = buildBoard({
      size: 5,
      pieces: tiling.value,
      rowTargets: [5, 5, 5, 5, 4],
      colTargets: [5, 4, 5, 5, 5],
    });
    const ctx = createContext(
      board,
      board.puzzle.pieces.map(() => UNKNOWN),
    );

    const step = findContradiction(ctx, propagators);
    const decided = piecesDecidedAfterAssuming(ctx, { piece: 0, value: KEPT });

    expect(step?.assumption).toEqual({ piece: 0, value: KEPT });
    expect(decided.length).toBeGreaterThan(MAX_CHAIN_PIECES);
    expect(step?.detail.chainPieces).toEqual(decided.slice(0, MAX_CHAIN_PIECES));
  });
});

describe('chainPiecesOf', () => {
  /** Steps that decide `pieceCount` pieces in total, two per step (the last may hold one). */
  function stepsDeciding(pieceCount: number): Step[] {
    const steps: Step[] = [];
    for (let piece = 0; piece < pieceCount; piece += 2) {
      const pieces = piece + 1 < pieceCount ? [piece, piece + 1] : [piece];
      steps.push({
        technique: 'line-saturation',
        level: 1,
        lines: [0],
        decisions: pieces.map((id) => ({ piece: id, value: REMOVED })),
        detail: {},
      });
    }
    return steps;
  }
  const firstPieces = (count: number): number[] => Array.from({ length: count }, (_, id) => id);

  it.each([
    [19, firstPieces(19)],
    [20, firstPieces(20)],
    [21, firstPieces(20)],
  ])('keeps the first pieces in decision order when %i are decided', (pieceCount, expected) => {
    expect(chainPiecesOf(stepsDeciding(pieceCount))).toEqual(expected);
  });

  it('caps at 20 pieces', () => {
    expect(MAX_CHAIN_PIECES).toBe(20);
  });
});

const BENCH_SIZE = 10;
const BENCH_BOARD_COUNT = 60;
const BENCH_KEEP_PERCENT = 50;
const BENCH_BUDGET_MS = 100;
const BENCH_FILTER_NODE_LIMIT = 50_000;

/**
 * Unique 10×10 puzzles (expert profile tiling, random kept set) that T1–T5 cannot finish and
 * T1–T5 plus contradiction can: the puzzles where T7 does real work. Stands in for generated
 * expert puzzles until the generator exists.
 */
function buildContradictionBenchBoards(): Board[] {
  const rng = createRng('bench-contradiction');
  const boards: Board[] = [];
  while (boards.length < BENCH_BOARD_COUNT) {
    const pieces = randomTiling(BENCH_SIZE, PROFILES.expert, rng);
    const zeros = new Array<number>(BENCH_SIZE).fill(0);
    const empty = buildBoard({ size: BENCH_SIZE, pieces, rowTargets: zeros, colTargets: zeros });
    const kept = pieces.map(() => rng.int(100) < BENCH_KEEP_PERCENT);
    const { rows, cols } = computeTargets(empty, kept);
    const candidate = buildBoard({ ...empty.puzzle, rowTargets: rows, colTargets: cols });
    const uniqueness = countSolutions(candidate, 2, { nodeLimit: BENCH_FILTER_NODE_LIMIT });
    if (uniqueness.count !== 1 || solveLogically(candidate).status !== 'stuck') {
      continue;
    }
    if (solveLogically(candidate, { enabled: WITH_CONTRADICTION }).status === 'solved') {
      boards.push(candidate);
    }
  }
  return boards;
}

describe.skipIf(!process.env.BENCH)('bench: solveLogically with contradiction', () => {
  it('solves 10×10 puzzles that need contradiction under 100 ms p95', () => {
    const boards = buildContradictionBenchBoards();
    const timesMs: number[] = [];

    for (const benchBoard of boards) {
      const start = performance.now();
      solveLogically(benchBoard, { enabled: WITH_CONTRADICTION });
      timesMs.push(performance.now() - start);
    }
    timesMs.sort((a, b) => a - b);
    const p95Ms = timesMs[Math.ceil(timesMs.length * 0.95) - 1] ?? 0;
    const medianMs = timesMs[Math.floor(timesMs.length / 2)] ?? 0;
    const maxMs = timesMs.at(-1) ?? 0;

    console.log(
      `solveLogically 10×10 (T1–T5 + T7): ${boards.length} boards, median ` +
        `${medianMs.toFixed(3)} ms, p95 ${p95Ms.toFixed(3)} ms, max ${maxMs.toFixed(3)} ms ` +
        `(budget p95 ${BENCH_BUDGET_MS} ms)`,
    );
    expect(p95Ms).toBeLessThan(BENCH_BUDGET_MS);
  }, 120_000);
});
