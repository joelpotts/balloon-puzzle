// Dev-only (BP-34): searches random 4×4 puzzles for the tutorial puzzle and prints the first match
// as puzzle JSON. Run from the repo root:
//
//   node --import ./scripts/tsResolveHook.mjs scripts/findTutorialPuzzle.ts [seed]
//
// The committed `apps/web/src/help/tutorialPuzzle.json` is the output for the default seed.
// A match is unique (countSolutions = 1), solved by T1 and T2 alone, has 6–8 pieces including a
// 1×3 or 2×2 and none larger than 4 cells, and takes 3–5 guided steps that remove at least one piece and keep at least one.
import {
  buildBoard,
  computeTargets,
  countSolutions,
  createRng,
  solveLogically,
  toAscii,
  toPuzzleFile,
} from '../packages/engine/src/index.js';
import type { Board, Solution, TechniqueId } from '../packages/engine/src/index.js';
import { Mark } from '../packages/engine/src/index.js';
import { randomBoard } from '../packages/engine/test/helpers/randomBoard.js';

const DEFAULT_SEED = 'tutorial-puzzle';
const SIZE = 4;
const MAX_ATTEMPTS = 2_000_000;
const RANDOM_INT_COUNT = 200;
const MIN_PIECES = 7;
const MAX_AREA = 4;
const MAX_PIECES = 8;
const MIN_STEPS = 3;
const MAX_STEPS = 5;
const TUTORIAL_TECHNIQUES: TechniqueId[] = ['line-empty-full', 'line-saturation'];

function hasBigPiece(board: Board): boolean {
  return board.puzzle.pieces.some(
    ({ width, height }) => (width === 2 && height === 2) || Math.max(width, height) === 3,
  );
}

function isTutorialWorthy(board: Board): boolean {
  const { pieces } = board.puzzle;
  const isTooBig = pieces.some(({ width, height }) => width * height > MAX_AREA);
  if (pieces.length < MIN_PIECES || pieces.length > MAX_PIECES || isTooBig || !hasBigPiece(board)) {
    return false;
  }
  if (countSolutions(board, 2).count !== 1) {
    return false;
  }
  const result = solveLogically(board, { enabled: TUTORIAL_TECHNIQUES });
  if (result.status !== 'solved' || result.steps.length < MIN_STEPS) {
    return false;
  }
  const values = result.steps.flatMap((step) => step.decisions.map(({ value }) => value));
  const usesSaturation = result.steps.some(({ technique }) => technique === 'line-saturation');
  return (
    result.steps.length <= MAX_STEPS &&
    usesSaturation &&
    values.includes(Mark.REMOVED) &&
    values.includes(Mark.KEPT)
  );
}

function main(): void {
  const rng = createRng(process.argv[2] ?? DEFAULT_SEED);
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const randomInts = Array.from({ length: RANDOM_INT_COUNT }, () => rng.int(1000));
    const empty = randomBoard(SIZE, randomInts, 1 + rng.int(4));
    const solution: Solution = empty.puzzle.pieces.map(() => rng.int(100) < 50);
    const { rows, cols } = computeTargets(empty, solution);
    const board = buildBoard({ ...empty.puzzle, rowTargets: rows, colTargets: cols });
    if (isTutorialWorthy(board)) {
      console.log(toAscii(board, { solution }));
      console.log(JSON.stringify(toPuzzleFile({ puzzle: board.puzzle, solution }), null, 2));
      return;
    }
  }
  console.log('no tutorial puzzle found');
}

main();
