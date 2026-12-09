// Dev-only (BP-11, BP-12, BP-39): searches random small puzzles for minimal fixtures where a technique
// is required, and prints them as puzzle JSON. Run from the repo root:
//
//   node --import ./scripts/tsResolveHook.mjs scripts/findFixtures.ts [attemptsPerSize] [seed]
//
// A fixture is unique (countSolutions = 1), `stuck` with the target's `stuckWith` options and
// `solved` with its `solvedWith` options; for a default technique that is every technique
// before it in the registry, and maxLevel L (its level). Clues count cells (PLAN.md §2). "Smallest" means smallest size, then fewest pieces. Targets only filter
// candidates, so adding one never changes what the others find for the same seed.
import {
  buildBoard,
  computeTargets,
  countSolutions,
  createRng,
  solveLogically,
  toPuzzleFile,
} from '../packages/engine/src/index.js';
import type {
  Board,
  Rng,
  Solution,
  SolveOptions,
  Step,
  TechniqueId,
} from '../packages/engine/src/index.js';
import { randomBoard } from '../packages/engine/test/helpers/randomBoard.js';

const DEFAULT_ATTEMPTS_PER_SIZE = 200_000;
const DEFAULT_SEED = 'find-fixtures';
const MIN_SIZE = 3;
const MAX_SIZE = 6;
const RANDOM_INT_COUNT = 200;
const MAX_STOP_ONE_IN = 4;

const DEFAULT_TECHNIQUES: TechniqueId[] = [
  'line-empty-full',
  'line-saturation',
  'line-fit',
  'pair-subset',
  'pair-overlap',
  'triple-window',
];

interface Target {
  technique: TechniqueId;
  level: number;
  stuckWith: SolveOptions;
  solvedWith: SolveOptions;
}

/** Stuck with the default techniques before `technique` (registry order), solved at its level. */
function defaultTarget(technique: TechniqueId, level: number): Target {
  const before = DEFAULT_TECHNIQUES.slice(0, DEFAULT_TECHNIQUES.indexOf(technique));
  return { technique, level, stuckWith: { enabled: before }, solvedWith: { maxLevel: level } };
}

const TARGETS: Target[] = [
  defaultTarget('line-fit', 2),
  defaultTarget('pair-subset', 2),
  defaultTarget('pair-overlap', 3),
  defaultTarget('triple-window', 4),
  // The opt-in techniques: stuck with every default technique, solved once this one is on.
  {
    technique: 'band-sum',
    level: 4,
    stuckWith: {},
    solvedWith: { enabled: [...DEFAULT_TECHNIQUES, 'band-sum'] },
  },
  {
    technique: 'contradiction',
    level: 5,
    stuckWith: { maxLevel: 4 },
    solvedWith: { enabled: [...DEFAULT_TECHNIQUES, 'contradiction'] },
  },
];

interface Hit {
  board: Board;
  solution: Solution;
  firstStep: Step;
}

function randomPuzzle(size: number, rng: Rng): { board: Board; solution: Solution } {
  const randomInts = Array.from({ length: RANDOM_INT_COUNT }, () => rng.int(1000));
  const empty = randomBoard(size, randomInts, 1 + rng.int(MAX_STOP_ONE_IN));
  const keepPercent = 20 + rng.int(61);
  const solution = empty.puzzle.pieces.map(() => rng.int(100) < keepPercent);
  const { rows, cols } = computeTargets(empty, solution);
  return { board: buildBoard({ ...empty.puzzle, rowTargets: rows, colTargets: cols }), solution };
}

/** The target technique's first step, when the puzzle needs the target's options to solve. */
function requiredStep(board: Board, { technique, stuckWith, solvedWith }: Target): Step | null {
  if (solveLogically(board, stuckWith).status !== 'stuck') {
    return null;
  }
  const result = solveLogically(board, solvedWith);
  if (result.status !== 'solved') {
    return null;
  }
  return result.steps.find((step) => step.technique === technique) ?? null;
}

function isSmaller(candidate: Board, best: Hit | undefined): boolean {
  if (!best) {
    return true;
  }
  const { size, pieces } = candidate.puzzle;
  const bestPuzzle = best.board.puzzle;
  return (
    size < bestPuzzle.size || (size === bestPuzzle.size && pieces.length < bestPuzzle.pieces.length)
  );
}

function search(attemptsPerSize: number, seed: string): Map<TechniqueId, Hit> {
  const rng = createRng(seed);
  const best = new Map<TechniqueId, Hit>();
  for (let size = MIN_SIZE; size <= MAX_SIZE; size++) {
    for (let attempt = 0; attempt < attemptsPerSize; attempt++) {
      const { board, solution } = randomPuzzle(size, rng);
      const candidates = TARGETS.filter(({ technique }) => isSmaller(board, best.get(technique)));
      if (candidates.length === 0 || countSolutions(board, 2).count !== 1) {
        continue;
      }
      for (const target of candidates) {
        const firstStep = requiredStep(board, target);
        if (firstStep) {
          best.set(target.technique, { board, solution, firstStep });
        }
      }
    }
  }
  return best;
}

function main(): void {
  const attemptsPerSize = Number(process.argv[2] ?? DEFAULT_ATTEMPTS_PER_SIZE);
  const seed = process.argv[3] ?? DEFAULT_SEED;
  const best = search(attemptsPerSize, seed);
  for (const { technique, level } of TARGETS) {
    const hit = best.get(technique);
    if (!hit) {
      console.log(`${technique}: no fixture found`);
      continue;
    }
    const file = toPuzzleFile({
      puzzle: hit.board.puzzle,
      solution: hit.solution,
      meta: { seed: null, maxLevel: level },
    });
    console.log(`${technique} (first level-${level} step: ${JSON.stringify(hit.firstStep)})`);
    console.log(JSON.stringify(file));
  }
}

main();
