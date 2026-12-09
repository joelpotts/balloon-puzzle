import { LEVEL_WEIGHTS, TIER_RULES } from './grading.js';
import { solveLogically } from './solver/logical.js';
import { TECHNIQUE_REGISTRY } from './solver/techniques/index.js';
import type { LogicalResult, Step, TechniqueId } from './solver/types.js';
import type { Board, Tier } from './types.js';

/** How hard a puzzle is to solve by logic (PLAN.md §3.2 and §3.8). */
export interface Grade {
  /** `unrated` when the logical solver did not finish the puzzle. */
  tier: Tier | 'unrated';
  /** Sum of the level weights of all steps; computed even when `unrated`. */
  score: number;
  /** Hardest technique level used; 0 when there are no steps. */
  maxLevel: number;
  techniqueCounts: Partial<Record<TechniqueId, number>>;
  steps: number;
}

/** Extra techniques `grade` may switch on; both are off by default. */
export interface GradeOptions {
  /** Allow level-5 contradiction steps (needed for expert puzzles). */
  allowContradiction?: boolean;
  /** Allow level-4 band-sum steps (OPEN-QUESTION Q16 in the registry). */
  enableBandSum?: boolean;
}

function weightOfLevel(level: number): number {
  const weight = (LEVEL_WEIGHTS as Readonly<Record<number, number>>)[level];
  if (weight === undefined) {
    throw new RangeError(`gradeFromSteps: no weight for technique level ${level}`);
  }
  return weight;
}

function findTier(maxLevel: number, steps: readonly Step[]): Tier {
  const stats = {
    maxLevel,
    stepsAtLeast: (level: number) => steps.filter((step) => step.level >= level).length,
  };
  const rule = TIER_RULES.find(({ when }) => when(stats));
  if (!rule) {
    throw new RangeError(`gradeFromSteps: no tier rule matches max level ${maxLevel}`);
  }
  return rule.tier;
}

/**
 * Grades a solver step log: pure, so tests and the CLI can use it without a board.
 * A log that is not `solved` is `unrated`, but its score is still computed for diagnostics.
 * @throws RangeError if a step has a level without a weight, or no tier rule matches.
 */
export function gradeFromSteps(steps: readonly Step[], status: LogicalResult['status']): Grade {
  const techniqueCounts: Partial<Record<TechniqueId, number>> = {};
  let score = 0;
  let maxLevel = 0;
  for (const step of steps) {
    techniqueCounts[step.technique] = (techniqueCounts[step.technique] ?? 0) + 1;
    score += weightOfLevel(step.level);
    maxLevel = Math.max(maxLevel, step.level);
  }
  const tier = status === 'solved' ? findTier(maxLevel, steps) : 'unrated';
  return { tier, score, maxLevel, techniqueCounts, steps: steps.length };
}

/** The techniques `grade` runs, in registry order. */
function techniquesFor(options: GradeOptions): TechniqueId[] {
  return TECHNIQUE_REGISTRY.filter(({ technique, defaultEnabled }) => {
    if (technique.id === 'contradiction') {
      return options.allowContradiction === true;
    }
    if (technique.id === 'band-sum') {
      return options.enableBandSum === true;
    }
    return defaultEnabled;
  }).map(({ technique }) => technique.id);
}

/**
 * Grades a board by solving it logically with the default techniques, plus contradiction and
 * band-sum when the options allow them. See PLAN.md §3.8.
 */
export function grade(board: Board, options: GradeOptions = {}): Grade {
  const { status, steps } = solveLogically(board, { enabled: techniquesFor(options) });
  return gradeFromSteps(steps, status);
}
