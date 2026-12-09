import { buildBoard, parsePuzzleFile } from '@game/engine';
import type { Board, Solution } from '@game/engine';

import tutorialJson from './tutorialPuzzle.json';

/** The tutorial's 4×4 puzzle and its solution, read from the committed puzzle file. */
export interface TutorialPuzzle {
  board: Board;
  solution: Solution;
}

/**
 * Builds the tutorial puzzle from `tutorialPuzzle.json` (found by `scripts/findTutorialPuzzle.ts`).
 * @throws Error if the committed file is not a valid puzzle file with a solution.
 */
export function loadTutorialPuzzle(): TutorialPuzzle {
  const parsed = parsePuzzleFile(tutorialJson);
  if (!parsed.ok || parsed.value.solution === undefined) {
    throw new Error('tutorialPuzzle.json is not a valid puzzle file with a solution');
  }
  return { board: buildBoard(parsed.value.puzzle), solution: parsed.value.solution };
}
