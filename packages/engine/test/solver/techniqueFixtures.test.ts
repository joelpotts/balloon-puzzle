import { describe, expect, it } from 'vitest';

import {
  Mark,
  buildBoard,
  countSolutions,
  parsePuzzleFile,
  solveLogically,
} from '../../src/index.js';
import type { Board, Solution, Step, TechniqueId } from '../../src/index.js';
import pairOverlapJson from '../fixtures/techniques/pairOverlap.json' with { type: 'json' };
import pairSubsetJson from '../fixtures/techniques/pairSubset.json' with { type: 'json' };
import tripleWindowJson from '../fixtures/techniques/tripleWindow.json' with { type: 'json' };

const { KEPT, REMOVED } = Mark;

interface TechniqueFixture {
  technique: TechniqueId;
  level: number;
  json: unknown;
  /** The first step of the required level: lines and `[piece, value]` decisions. */
  firstStep: { lines: number[]; decisions: [number, Mark][] };
}

// Found by `scripts/findFixtures.ts` (smallest size, then fewest pieces).
const FIXTURES: TechniqueFixture[] = [
  {
    technique: 'pair-subset',
    level: 2,
    json: pairSubsetJson,
    // Row 2 holds only pieces row 3 also has, and both need 1: piece 5 (row 3 only) goes.
    firstStep: { lines: [1, 2], decisions: [[5, REMOVED]] },
  },
  {
    technique: 'pair-overlap',
    level: 3,
    json: pairOverlapJson,
    firstStep: {
      lines: [3, 4],
      decisions: [
        [2, KEPT],
        [3, REMOVED],
      ],
    },
  },
  {
    technique: 'triple-window',
    level: 4,
    json: tripleWindowJson,
    // Rows 2 and 3 bridged by column 1.
    firstStep: {
      lines: [1, 2, 3],
      decisions: [
        [0, KEPT],
        [2, REMOVED],
        [3, KEPT],
        [4, REMOVED],
      ],
    },
  },
];

function loadFixture(json: unknown): { board: Board; solution: Solution } {
  const parsed = parsePuzzleFile(json);
  if (!parsed.ok || !parsed.value.solution) {
    throw new Error('technique fixture must be a valid puzzle file with a solution');
  }
  return { board: buildBoard(parsed.value.puzzle), solution: parsed.value.solution };
}

function summarise(step: Step | undefined): TechniqueFixture['firstStep'] | undefined {
  if (!step) {
    return undefined;
  }
  return { lines: step.lines, decisions: step.decisions.map(({ piece, value }) => [piece, value]) };
}

describe.each(FIXTURES)('$technique fixture', ({ technique, level, json, firstStep }) => {
  const { board, solution } = loadFixture(json);

  it('has exactly one solution', () => {
    const result = countSolutions(board, 2);

    expect(result.count).toBe(1);
    expect(result.solutions[0]).toEqual(solution);
  });

  it(`is stuck with maxLevel ${level - 1}`, () => {
    expect(solveLogically(board, { maxLevel: level - 1 }).status).toBe('stuck');
  });

  it(`is solved with maxLevel ${level}`, () => {
    const result = solveLogically(board, { maxLevel: level });

    expect(result.status).toBe('solved');
    expect(result.marks.map((mark) => mark === KEPT)).toEqual(solution);
  });

  it(`first needs ${technique} with the expected lines and decisions`, () => {
    const steps = solveLogically(board, { maxLevel: level }).steps;

    const firstHardStep = steps.find((step) => step.level === level);

    expect(firstHardStep?.technique).toBe(technique);
    expect(summarise(firstHardStep)).toEqual(firstStep);
  });
});
