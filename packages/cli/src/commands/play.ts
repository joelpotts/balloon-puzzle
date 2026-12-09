import { buildBoard, countSolutions, encodeCode, generate } from '@game/engine';
import type { Puzzle, Result, Solution } from '@game/engine';

import type { CommandArgs } from '../args.js';
import type { Command } from '../command.js';
import {
  ExitCode,
  USAGE_ERROR_CODE,
  exitCodeForGenerateError,
  exitCodeForInputError,
} from '../exitCodes.js';
import { readRequiredInteger, readTier } from '../flagValues.js';
import { clearProgress, readPuzzleInput, writeError, writeProgress, writeText } from '../io.js';
import { formatElapsed } from '../play/frame.js';
import { isColorEnabled, runPlaySession } from '../play/session.js';
import type { PlayTerminal } from '../play/session.js';
import { createPlayState } from '../play/state.js';
import { randomSeed } from '../util/randomSeed.js';
import { fail, ok } from '../util/result.js';

const SOLUTION_LIMIT = 2;
const STDIN_MARKER = '-';

/** A puzzle to play and its solution, when that is known. */
interface PlayPuzzle {
  puzzle: Puzzle;
  solution: Solution | null;
}

/**
 * `balloons play`: plays a puzzle in the terminal. Needs a TTY on stdin (exit 2 without one).
 * Exits 0 on a win (prints the time) and on quit (prints the share code).
 */
export const playCommand: Command = {
  name: 'play',
  summary: 'Play a puzzle in the terminal.',
  usage: [
    'play <file>',
    'play --code <code>',
    'play --size <n> --difficulty <easy|medium|hard|expert> [--seed <s>]',
  ],
  details: [
    '  <file>             Puzzle JSON file. Stdin ("-") is not available: it carries the keys.',
    '  --code <code>      Use a share code instead of a file.',
    '  --size, --difficulty, --seed   Generate a puzzle to play.',
    '',
    'Keys:',
    '  arrows             Move the cursor (Home/End/PgUp/PgDn jump along the row or column).',
    '  space              Pop or restore the piece under the cursor.',
    '  k                  Mark or unmark it as kept.',
    '  u, r               Undo, redo.',
    '  h                  Hint: the next logical step, with its lines marked on the board.',
    '  c                  Check: counts the pieces that are marked wrongly.',
    '  q, Ctrl+C          Quit and print the share code.',
    '',
    'Set NO_COLOR to draw the cursor as [x] instead of inverse video.',
  ],
  allowedFlags: ['code', 'size', 'difficulty', 'seed'],
  async run(args) {
    if (!process.stdin.isTTY) {
      writeError('play needs an interactive terminal: stdin is not a TTY.');
      return ExitCode.USAGE;
    }
    const chosen = await choosePuzzle(args);
    if (!chosen.ok) {
      writeError(chosen.error.message);
      return exitCodeForPlayError(chosen.error.code);
    }
    const terminal: PlayTerminal = {
      input: process.stdin,
      output: process.stdout,
      useColor: isColorEnabled(process.env),
      now: () => Date.now(),
    };
    return playGame(terminal, chosen.value, writeText);
  },
};

/**
 * Plays one puzzle on a terminal, then reports through `report`: "Solved in m:ss" for a win,
 * the share code for a quit.
 */
export async function playGame(
  terminal: PlayTerminal,
  { puzzle, solution }: PlayPuzzle,
  report: (text: string) => void,
): Promise<ExitCode> {
  const { state, elapsedMs } = await runPlaySession(
    terminal,
    createPlayState(buildBoard(puzzle), solution),
  );
  report(state.status === 'solved' ? `Solved in ${formatElapsed(elapsedMs)}` : encodeCode(puzzle));
  return ExitCode.OK;
}

/** Generator errors map as for `generate`; everything else is a bad input or a usage error. */
function exitCodeForPlayError(errorCode: string): ExitCode {
  if (errorCode === 'BAD_PARAMS' || errorCode === 'GENERATION_FAILED') {
    return exitCodeForGenerateError(errorCode);
  }
  return exitCodeForInputError(errorCode, { isValidate: false });
}

async function choosePuzzle(args: CommandArgs): Promise<Result<PlayPuzzle>> {
  const hasGenerateFlags =
    args.size !== undefined || args.difficulty !== undefined || args.seed !== undefined;
  const hasInput = args.code !== undefined || args.positionals.length > 0;
  if (hasInput && hasGenerateFlags) {
    return fail(USAGE_ERROR_CODE, 'Give a file or --code, or --size and --difficulty, not both.');
  }
  if (args.positionals.includes(STDIN_MARKER)) {
    return fail(
      USAGE_ERROR_CODE,
      'Cannot read the puzzle from stdin: it carries the keys. Use a file or --code.',
    );
  }
  if (hasInput) {
    return readGivenPuzzle(args);
  }
  return generatePuzzle(args);
}

async function readGivenPuzzle(args: CommandArgs): Promise<Result<PlayPuzzle>> {
  const input = await readPuzzleInput({ positionals: args.positionals, code: args.code });
  if (!input.ok) {
    return input;
  }
  const { puzzle, solution } = input.value;
  return ok({ puzzle, solution: solution ?? findUniqueSolution(puzzle) });
}

/** The solution of a puzzle that has exactly one; `null` otherwise, which turns `check` off. */
function findUniqueSolution(puzzle: Puzzle): Solution | null {
  const { count, solutions, exhausted } = countSolutions(buildBoard(puzzle), SOLUTION_LIMIT);
  return exhausted && count === 1 ? (solutions[0] ?? null) : null;
}

function generatePuzzle(args: CommandArgs): Result<PlayPuzzle> {
  const size = readRequiredInteger('--size', args.size);
  if (!size.ok) {
    return size;
  }
  const tier = readTier(args.difficulty);
  if (!tier.ok) {
    return tier;
  }
  const seed = args.seed ?? randomSeed();
  const generated = generate(
    seed,
    { size: size.value, tier: tier.value },
    { onProgress: (attempt) => writeProgress(`attempt ${String(attempt)}`) },
  );
  clearProgress();
  if (!generated.ok) {
    return fail(generated.error.code, `${generated.error.code}: ${generated.error.message}`);
  }
  return ok({ puzzle: generated.value.puzzle, solution: generated.value.solution });
}
