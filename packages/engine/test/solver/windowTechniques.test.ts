import { describe, expect, it } from 'vitest';

import { Mark, buildBoard, solveLogically } from '../../src/index.js';
import type { Step } from '../../src/index.js';
import { createContext } from '../../src/solver/logical.js';
import { isSubsetOf } from '../../src/solver/shareGraph.js';
import { example5 } from '../fixtures/example5.js';

const board = buildBoard(example5);
const { KEPT, REMOVED } = Mark;

/** A step as `[technique, lines, [piece, value][]]`, for compact log assertions. */
function summarise(step: Step): [string, number[], [number, Mark][]] {
  return [step.technique, step.lines, step.decisions.map(({ piece, value }) => [piece, value])];
}

describe('window techniques on example5 (PLAN.md §4 solve log)', () => {
  it('solves example5 with exactly the documented log', () => {
    const result = solveLogically(board);

    expect(result.status).toBe('solved');
    expect(result.steps.map(summarise)).toEqual([
      [
        'pair-overlap',
        [3, 4],
        [
          [3, KEPT],
          [9, REMOVED],
        ],
      ],
      ['line-saturation', [5], [[0, KEPT]]],
      [
        'line-saturation',
        [6],
        [
          [4, REMOVED],
          [5, REMOVED],
          [8, REMOVED],
        ],
      ],
      [
        'line-saturation',
        [2],
        [
          [6, KEPT],
          [7, KEPT],
        ],
      ],
      ['line-saturation', [7], [[1, KEPT]]],
      ['line-saturation', [0], [[2, REMOVED]]],
    ]);
  });

  it('uses exactly one pair-overlap step and no pair-subset or triple-window step', () => {
    const techniques = solveLogically(board).steps.map((step) => step.technique);

    expect(techniques.filter((id) => id === 'pair-overlap')).toHaveLength(1);
    expect(techniques).not.toContain('pair-subset');
    expect(techniques).not.toContain('triple-window');
  });

  it('starts with no subset relation among the unknown sets that share a piece', () => {
    const ctx = createContext(
      board,
      board.puzzle.pieces.map(() => Mark.UNKNOWN),
    );

    const subsetPairs: [number, number][] = [];
    for (const [a, unknownA] of ctx.unknown.entries()) {
      for (const [b, unknownB] of ctx.unknown.entries()) {
        const sharesPiece = unknownA.some((piece) => unknownB.includes(piece));
        if (a !== b && sharesPiece && isSubsetOf(unknownA, unknownB)) {
          subsetPairs.push([a, b]);
        }
      }
    }

    expect(subsetPairs).toEqual([]);
  });

  it('explains the pair-overlap step with kMin, kMax, needs and the shared pieces', () => {
    const [firstStep] = solveLogically(board).steps;

    // Row 4 (D, H, I) needs 2 and row 5 (H, I, J) needs 1; they share H and I.
    expect(firstStep?.detail).toMatchObject({
      needs: [2, 1],
      shared: [7, 8],
      kMin: 1,
      kMax: 1,
    });
  });

  it('finds nothing at level 2 from the start, so it is stuck', () => {
    const result = solveLogically(board, { maxLevel: 2 });

    expect(result.status).toBe('stuck');
    expect(result.steps).toEqual([]);
  });
});
