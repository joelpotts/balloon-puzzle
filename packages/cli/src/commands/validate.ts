import { buildBoard, countSolutions } from '@game/engine';
import type { Puzzle } from '@game/engine';

import { chooseFormat } from '../args.js';
import type { Command } from '../command.js';
import { ExitCode, exitCodeForInputError } from '../exitCodes.js';
import { readPuzzleInput, writeError, writeJson, writeText } from '../io.js';

const FORMATS = ['json', 'text'] as const;
const CLI_OUTPUT_VERSION = 1;
const SOLUTION_LIMIT = 2;

/** What `validate` prints for a puzzle whose solution count is known. */
interface ValidateOutput {
  cliOutputVersion: number;
  valid: boolean;
  solutionCount: number;
  error?: { code: string; message: string };
}

/**
 * `balloons validate`: checks the file or code, then that the puzzle has exactly one solution.
 * Exit 3 or 6 for invalid input, 4 for zero or several solutions, 1 if the search gave up.
 *
 * A puzzle that parses but is not uniquely solvable is a result, not a failure to read the
 * input, so its verdict goes to stdout (PLAN.md §5 sample) next to exit code 4.
 */
export const validateCommand: Command = {
  name: 'validate',
  summary: 'Check a puzzle is well formed and has exactly one solution.',
  usage: ['validate <file|-> [--format json|text]', 'validate --code <code> [--format json|text]'],
  details: [
    '  <file|->           Puzzle JSON file, or "-" to read it from stdin.',
    '  --code <code>      Use a share code instead of a file.',
    '  --format text      One-line verdict (default).',
    '  --format json      {"cliOutputVersion":1,"valid":...,"solutionCount":...}',
  ],
  allowedFlags: ['format', 'code'],
  async run(args) {
    const format = chooseFormat(args.format, FORMATS, 'text');
    if (!format.ok) {
      writeError(format.error.message);
      return ExitCode.USAGE;
    }
    const input = await readPuzzleInput({ positionals: args.positionals, code: args.code });
    if (!input.ok) {
      writeError(input.error.message);
      return exitCodeForInputError(input.error.code, { isValidate: true });
    }
    return judgeUniqueness(input.value.puzzle, format.value);
  },
};

function judgeUniqueness(puzzle: Puzzle, format: (typeof FORMATS)[number]): ExitCode {
  const { count, exhausted } = countSolutions(buildBoard(puzzle), SOLUTION_LIMIT);
  if (!exhausted) {
    writeError('SEARCH_LIMIT: the solver gave up before it could count the solutions.');
    return ExitCode.INTERNAL_ERROR;
  }
  if (count === 1) {
    printVerdict({ cliOutputVersion: CLI_OUTPUT_VERSION, valid: true, solutionCount: 1 }, format);
    return ExitCode.OK;
  }
  const error =
    count === 0
      ? { code: 'NO_SOLUTION', message: 'no solution' }
      : { code: 'NOT_UNIQUE', message: `${String(SOLUTION_LIMIT)}+ solutions` };
  printVerdict(
    { cliOutputVersion: CLI_OUTPUT_VERSION, valid: false, error, solutionCount: count },
    format,
  );
  return ExitCode.NOT_UNIQUE;
}

function printVerdict(output: ValidateOutput, format: (typeof FORMATS)[number]): void {
  if (format === 'json') {
    writeJson(output);
    return;
  }
  if (output.valid) {
    writeText('valid: yes (1 solution)');
    return;
  }
  writeText(`valid: no (${output.error?.message ?? 'unknown problem'})`);
}
