import { describe, expect, it } from 'vitest';

import {
  LEVEL_WEIGHTS,
  TIER_RULES,
  buildBoard,
  grade,
  gradeFromSteps,
  parsePuzzleFile,
} from '../src/index.js';
import type { Board, Grade, Step, TechniqueId, Tier } from '../src/index.js';
import example5Json from './fixtures/example5.json' with { type: 'json' };
import { example5 } from './fixtures/example5.js';
import bandSumStateJson from './fixtures/techniques/bandSumState.json' with { type: 'json' };
import contradictionJson from './fixtures/techniques/contradiction.json' with { type: 'json' };
import lineFitJson from './fixtures/techniques/lineFit.json' with { type: 'json' };
import pairOverlapJson from './fixtures/techniques/pairOverlap.json' with { type: 'json' };
import pairSubsetJson from './fixtures/techniques/pairSubset.json' with { type: 'json' };
import tripleWindowJson from './fixtures/techniques/tripleWindow.json' with { type: 'json' };

const TECHNIQUE_OF_LEVEL: Record<number, TechniqueId> = {
  1: 'line-saturation',
  2: 'pair-subset',
  3: 'pair-overlap',
  4: 'triple-window',
  5: 'contradiction',
};

/** A minimal step of the given level; grading only reads `technique` and `level`. */
function stepOfLevel(level: number): Step {
  const technique = TECHNIQUE_OF_LEVEL[level];
  if (technique === undefined) {
    throw new RangeError(`no technique for level ${level}`);
  }
  return { technique, level, lines: [], decisions: [], detail: {} };
}

function stepsOfLevels(levels: readonly number[]): Step[] {
  return levels.map(stepOfLevel);
}

function loadBoard(json: unknown): Board {
  const parsed = parsePuzzleFile(json);
  if (!parsed.ok) {
    throw new Error(parsed.error.message);
  }
  return buildBoard(parsed.value.puzzle);
}

describe('gradeFromSteps', () => {
  const boundaries: [string, number[], Tier][] = [
    ['a single level 1 step', [1], 'easy'],
    ['level 1 only', [1, 1, 1], 'easy'],
    ['one level 2 step', [1, 2], 'medium'],
    ['many level 2 steps', [2, 2, 2, 2], 'medium'],
    ['exactly one level 3 step', [1, 2, 3], 'medium'],
    ['two level 3 steps', [3, 3], 'hard'],
    ['three level 3 steps', [1, 3, 3, 3], 'hard'],
    ['exactly one level 4 step', [3, 3, 4], 'hard'],
    ['one level 4 and one level 3 step', [3, 4], 'hard'],
    ['two level 4 steps', [4, 4], 'expert'],
    ['three level 4 steps', [4, 4, 4], 'expert'],
    ['one level 5 step', [1, 5], 'expert'],
    ['level 5 with many level 4 steps', [4, 4, 5], 'expert'],
  ];

  it.each(boundaries)('rates %s', (_name, levels, tier) => {
    expect(gradeFromSteps(stepsOfLevels(levels), 'solved').tier).toBe(tier);
  });

  it.each(['stuck', 'contradiction'] as const)('is unrated when the status is %s', (status) => {
    const result = gradeFromSteps(stepsOfLevels([1, 3, 3]), status);

    expect(result.tier).toBe('unrated');
    expect(result.score).toBe(1 + 6 + 6);
    expect(result.maxLevel).toBe(3);
  });

  it('handles a stuck log with no steps', () => {
    expect(gradeFromSteps([], 'stuck')).toEqual<Grade>({
      tier: 'unrated',
      score: 0,
      maxLevel: 0,
      techniqueCounts: {},
      steps: 0,
    });
  });

  it('sums the level weights into the score', () => {
    const expected =
      LEVEL_WEIGHTS[1] + LEVEL_WEIGHTS[2] + LEVEL_WEIGHTS[3] + LEVEL_WEIGHTS[4] + LEVEL_WEIGHTS[5];

    expect(gradeFromSteps(stepsOfLevels([1, 2, 3, 4, 5]), 'solved').score).toBe(expected);
    expect(expected).toBe(47);
  });

  it('counts steps per technique', () => {
    const result = gradeFromSteps(stepsOfLevels([1, 1, 3]), 'solved');

    expect(result.techniqueCounts).toEqual({ 'line-saturation': 2, 'pair-overlap': 1 });
    expect(result.steps).toBe(3);
  });

  it('throws on a level that has no weight', () => {
    const step: Step = { ...stepOfLevel(1), level: 6 };

    expect(() => gradeFromSteps([step], 'solved')).toThrow(RangeError);
  });
});

describe('TIER_RULES', () => {
  it('lists the tiers from hardest to easiest', () => {
    expect(TIER_RULES.map((rule) => rule.tier)).toEqual(['expert', 'hard', 'medium', 'easy']);
  });
});

describe('grade', () => {
  it('grades the PLAN example as medium, score 9 × 1 + 6 = 15', () => {
    expect(grade(buildBoard(example5))).toEqual<Grade>({
      tier: 'medium',
      score: 15,
      maxLevel: 3,
      steps: 10,
      techniqueCounts: { 'line-saturation': 9, 'pair-overlap': 1 },
    });
  });

  it('grades the example the same when loaded from its JSON file', () => {
    expect(grade(loadBoard(example5Json)).tier).toBe('medium');
  });

  const fixtures: [string, unknown, Tier][] = [
    ['line-fit', lineFitJson, 'medium'],
    ['pair-subset', pairSubsetJson, 'medium'],
    ['pair-overlap', pairOverlapJson, 'medium'],
    ['triple-window', tripleWindowJson, 'hard'],
  ];

  it.each(fixtures)('grades the %s fixture as %s', (_name, json, tier) => {
    expect(grade(loadBoard(json)).tier).toBe(tier);
  });

  it('rates the contradiction fixture expert only when contradiction is allowed', () => {
    const board = loadBoard(contradictionJson);
    const allowed = grade(board, { allowContradiction: true });

    expect(grade(board).tier).toBe('unrated');
    expect(allowed.tier).toBe('expert');
    expect(allowed.maxLevel).toBe(5);
  });

  it('leaves the band-sum state unrated: it has several solutions, so logic cannot finish it', () => {
    const board = loadBoard(bandSumStateJson);
    const withBandSum = grade(board, { enableBandSum: true });

    expect(grade(board).tier).toBe('unrated');
    expect(withBandSum.tier).toBe('unrated');
    expect(withBandSum.techniqueCounts['band-sum']).toBeGreaterThan(0);
  });
});

describe('grading config', () => {
  it('cannot be changed at runtime, so grades stay deterministic', () => {
    // Casts on purpose: the test tries the mutation that the readonly types normally forbid.
    const weights = LEVEL_WEIGHTS as unknown as Record<number, number>;
    const rules = TIER_RULES as unknown as { tier: string }[];

    expect(() => {
      weights[3] = 100;
    }).toThrow(TypeError);
    expect(() => {
      rules.push({ tier: 'easy' });
    }).toThrow(TypeError);
    expect(() => {
      rules[0]!.tier = 'easy';
    }).toThrow(TypeError);
    expect(LEVEL_WEIGHTS[3]).toBe(6);
    expect(TIER_RULES[0]?.tier).toBe('expert');
  });
});
