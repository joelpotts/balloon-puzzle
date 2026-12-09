// Dev-only (BP-11): searches random small puzzles for minimal fixtures where a window technique
// is required, and prints them as puzzle JSON. Run from the repo root:
//
//   node --import ./scripts/tsResolveHook.mjs scripts/findFixtures.ts [attemptsPerSize] [seed]
//
// A fixture for level L is unique (countSolutions = 1), `stuck` with maxLevel L − 1 and
// `solved` with maxLevel L. "Smallest" means smallest size, then fewest pieces.
import {
  buildBoard,
  computeTargets,
  countSolutions,
  createRng,
  solveLogically,
  toPuzzleFile,
} from '../packages/engine/src/index.js';
import type { Board, Rng, Solution, Step, TechniqueId } from '../packages/engine/src/index.js';
import { randomBoard } from '../packages/engine/test/helpers/randomBoard.js';

const DEFAULT_ATTEMPTS_PER_SIZE = 200_000;
const DEFAULT_SEED = 'find-fixtures';
const MIN_SIZE = 3;
const MAX_SIZE = 6;
const RANDOM_INT_COUNT = 200;
const MAX_STOP_ONE_IN = 4;

const TARGETS: { technique: TechniqueId; level: number }[] = [
  { technique: 'pair-subset', level: 2 },
  { technique: 'pair-overlap', level: 3 },
  { technique: 'triple-window', level: 4 },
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

/** The first step of the required level, when the puzzle needs exactly `level` to solve. */
function requiredStep(board: Board, level: number): Step | null {
  if (solveLogically(board, { maxLevel: level - 1 }).status !== 'stuck') {
    return null;
  }
  const result = solveLogically(board, { maxLevel: level });
  if (result.status !== 'solved') {
    return null;
  }
  return result.steps.find((step) => step.level === level) ?? null;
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
      for (const { technique, level } of candidates) {
        const firstStep = requiredStep(board, level);
        if (firstStep?.technique === technique) {
          best.set(technique, { board, solution, firstStep });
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
