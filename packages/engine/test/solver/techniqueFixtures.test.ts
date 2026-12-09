import { describe, expect, it } from 'vitest';

import {
  Mark,
  buildBoard,
  countSolutions,
  parsePuzzleFile,
  solveLogically,
} from '../../src/index.js';
import type { Board, Solution, Step, TechniqueId } from '../../src/index.js';
import { TECHNIQUE_REGISTRY } from '../../src/solver/techniques/index.js';
import lineFitJson from '../fixtures/techniques/lineFit.json' with { type: 'json' };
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
    technique: 'line-fit',
    level: 2,
    json: lineFitJson,
    // Column 2 needs 2 cells from a 1-tall and a 2-tall piece: only the 2-tall one fits.
    firstStep: {
      lines: [3],
      decisions: [
        [0, REMOVED],
        [3, KEPT],
      ],
    },
  },
  {
    technique: 'pair-subset',
    level: 2,
    json: pairSubsetJson,
    // Everything left in column 3 is also in column 2, and both need 2: piece 7 (column 2 only) goes.
    firstStep: { lines: [6, 7], decisions: [[7, REMOVED]] },
  },
  {
    technique: 'pair-overlap',
    level: 3,
    json: pairOverlapJson,
    firstStep: {
      lines: [0, 1],
      decisions: [
        [1, REMOVED],
        [3, REMOVED],
        [4, KEPT],
        [5, KEPT],
      ],
    },
  },
  {
    technique: 'triple-window',
    level: 4,
    json: tripleWindowJson,
    // Rows 1 and 2 bridged by column 4.
    firstStep: { lines: [0, 1, 7], decisions: [[0, KEPT]] },
  },
];

/** The default techniques the solver tries before `technique`, in registry order. */
function techniquesBefore(technique: TechniqueId): TechniqueId[] {
  const defaults = TECHNIQUE_REGISTRY.filter(({ defaultEnabled }) => defaultEnabled).map(
    (entry) => entry.technique.id,
  );
  return defaults.slice(0, defaults.indexOf(technique));
}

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

  it('is stuck with every technique before it in the registry', () => {
    expect(solveLogically(board, { enabled: techniquesBefore(technique) }).status).toBe('stuck');
  });

  it(`is solved with maxLevel ${level}`, () => {
    const result = solveLogically(board, { maxLevel: level });

    expect(result.status).toBe('solved');
    expect(result.marks.map((mark) => mark === KEPT)).toEqual(solution);
  });

  it(`first needs ${technique} with the expected lines and decisions`, () => {
    const steps = solveLogically(board, { maxLevel: level }).steps;

    // The first step that the earlier techniques could not have made.
    const earlier = techniquesBefore(technique);
    const firstHardStep = steps.find((step) => !earlier.includes(step.technique));

    expect(firstHardStep?.technique).toBe(technique);
    expect(summarise(firstHardStep)).toEqual(firstStep);
  });
});
