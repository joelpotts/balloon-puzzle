import { describe, expect, it } from 'vitest';

import { buildCandidate } from '../../src/generator/candidate.js';
import { PROFILES } from '../../src/generator/profiles.js';
import { repairByMerge } from '../../src/generator/repair.js';
import { computeTargets, countSolutions, createRng, tilingFromCells } from '../../src/index.js';
import type { Piece, Solution } from '../../src/index.js';

/**
 * A 3×3 board whose only ambiguity is the 2×2 swap cycle of 1×1s in the top-left corner:
 * ```
 * 0 1 4
 * 2 3 4
 * 5 5 4
 * ```
 * Keeping 0 and 3 or keeping 1 and 2 gives the same targets.
 */
const SWAP_CYCLE_CELLS = [0, 1, 4, 2, 3, 4, 5, 5, 4];
const SWAP_CYCLE_SOLUTION: Solution = [true, false, false, false, true, true];

function swapCyclePieces(): Piece[] {
  const tiling = tilingFromCells(3, SWAP_CYCLE_CELLS);
  if (!tiling.ok) {
    throw new Error(`bad test tiling: ${tiling.error.code}`);
  }
  return tiling.value;
}

describe('repairByMerge', () => {
  it('fixes a 2×2 swap cycle of 1×1s with one merge', () => {
    const candidate = buildCandidate(3, swapCyclePieces(), SWAP_CYCLE_SOLUTION);
    const before = countSolutions(candidate.board, 2);

    const repaired = repairByMerge(candidate, before.solutions, PROFILES.easy, createRng('repair'));

    expect(before.count).toBe(2);
    expect(repaired).not.toBeNull();
    expect(repaired?.board.puzzle.pieces).toHaveLength(5);
    expect(countSolutions(repaired!.board, 2)).toMatchObject({ count: 1, exhausted: true });
  });

  it('keeps the repaired solution consistent with the recomputed targets', () => {
    const candidate = buildCandidate(3, swapCyclePieces(), SWAP_CYCLE_SOLUTION);
    const { solutions } = countSolutions(candidate.board, 2);

    const repaired = repairByMerge(candidate, solutions, PROFILES.easy, createRng('targets'))!;

    const { rows, cols } = computeTargets(repaired.board, repaired.solution);
    expect(repaired.board.puzzle.rowTargets).toEqual(rows);
    expect(repaired.board.puzzle.colTargets).toEqual(cols);
    expect(repaired.board.puzzle.pieces.map((piece) => piece.id)).toEqual([0, 1, 2, 3, 4]);
  });

  it('merges only into a domino of the swap cycle, never with the 1×3 or 2×1 next to it', () => {
    const candidate = buildCandidate(3, swapCyclePieces(), SWAP_CYCLE_SOLUTION);
    const { solutions } = countSolutions(candidate.board, 2);

    for (const seed of ['a', 'b', 'c', 'd', 'e', 'f']) {
      const repaired = repairByMerge(candidate, solutions, PROFILES.easy, createRng(seed))!;

      const areas = repaired.board.puzzle.pieces.map((piece) => piece.width * piece.height);
      expect([...areas].sort((a, b) => a - b)).toEqual([1, 1, 2, 2, 3]);
    }
  });

  it('is deterministic for the same rng seed', () => {
    const candidate = buildCandidate(3, swapCyclePieces(), SWAP_CYCLE_SOLUTION);
    const { solutions } = countSolutions(candidate.board, 2);

    const first = repairByMerge(candidate, solutions, PROFILES.easy, createRng('same'));
    const second = repairByMerge(candidate, solutions, PROFILES.easy, createRng('same'));

    expect(second).toEqual(first);
  });

  it('returns null when no merge fits the profile limits', () => {
    const candidate = buildCandidate(3, swapCyclePieces(), SWAP_CYCLE_SOLUTION);
    const { solutions } = countSolutions(candidate.board, 2);
    const singlesOnly = { ...PROFILES.easy, maxArea: 1 };

    expect(repairByMerge(candidate, solutions, singlesOnly, createRng('none'))).toBeNull();
  });

  it('throws when no found solution differs from the intended one', () => {
    const candidate = buildCandidate(3, swapCyclePieces(), SWAP_CYCLE_SOLUTION);

    expect(() =>
      repairByMerge(candidate, [SWAP_CYCLE_SOLUTION], PROFILES.easy, createRng('x')),
    ).toThrow(RangeError);
  });
});
