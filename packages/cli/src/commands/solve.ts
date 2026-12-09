import { buildBoard, countSolutions, gradeFromSteps, solveLogically } from '@game/engine';
import type { Board, Grade, LogicalResult, Solution, TechniqueId } from '@game/engine';

import { chooseFormat } from '../args.js';
import type { Command } from '../command.js';
import { ExitCode, exitCodeForInputError } from '../exitCodes.js';
import { readPuzzleInput, writeError, writeJson, writeText } from '../io.js';
import {
  decisionsText,
  gradeLine,
  linesText,
  pieceName,
  stepToJson,
  techniqueShortName,
} from '../report.js';

const FORMATS = ['json', 'text'] as const;
type Format = (typeof FORMATS)[number];
const CLI_OUTPUT_VERSION = 1;
const SOLUTION_LIMIT = 2;
const STEP_NUMBER_WIDTH = 2;
const TECHNIQUE_COLUMN_WIDTH = 15;
const LINES_COLUMN_WIDTH = 11;

/** The techniques `solve` and `grade` use: the engine defaults plus T7 (contradiction). */
export const SOLVE_TECHNIQUES: TechniqueId[] = [
  'line-empty-full',
  'line-saturation',
  'line-fit',
  'pair-subset',
  'pair-overlap',
  'triple-window',
  'contradiction',
];

/**
 * `balloons solve`: counts solutions, then solves logically and optionally lists every step.
 * Exit 4 when the puzzle has no solution or several; the verdict still goes to stdout.
 */
export const solveCommand: Command = {
  name: 'solve',
  summary: 'Solve a puzzle and explain the logical steps.',
  usage: ['solve <file|-> [--format json|text] [--steps]', 'solve --code <code> [--steps]'],
  details: [
    '  <file|->           Puzzle JSON file, or "-" to read it from stdin.',
    '  --code <code>      Use a share code instead of a file.',
    '  --steps            List every solver step.',
    '  --format text      Human-readable (default).',
    '  --format json      {"cliOutputVersion":1,"unique":...,"solution":...,"grade":...}',
  ],
  allowedFlags: ['format', 'code', 'steps'],
  async run(args) {
    const format = chooseFormat(args.format, FORMATS, 'text');
    if (!format.ok) {
      writeError(format.error.message);
      return ExitCode.USAGE;
    }
    const input = await readPuzzleInput({ positionals: args.positionals, code: args.code });
    if (!input.ok) {
      writeError(input.error.message);
      return exitCodeForInputError(input.error.code, { isValidate: false });
    }
    return solvePuzzle(buildBoard(input.value.puzzle), format.value, args.hasSteps);
  },
};

function solvePuzzle(board: Board, format: Format, hasSteps: boolean): ExitCode {
  const { count, solutions, exhausted } = countSolutions(board, SOLUTION_LIMIT);
  if (!exhausted) {
    writeError('SEARCH_LIMIT: the solver gave up before it could count the solutions.');
    return ExitCode.INTERNAL_ERROR;
  }
  const solution = solutions[0];
  if (count !== 1 || solution === undefined) {
    printNotUnique(count, format);
    return ExitCode.NOT_UNIQUE;
  }
  const logical = solveLogically(board, { enabled: SOLVE_TECHNIQUES });
  const grade = gradeFromSteps(logical.steps, logical.status);
  const report: SolveReport = { board, solution, logical, grade };
  if (format === 'json') {
    writeJson(jsonReport(report, hasSteps));
  } else {
    writeText(textReport(report, hasSteps));
  }
  return ExitCode.OK;
}

function printNotUnique(count: number, format: Format): void {
  const message = count === 0 ? 'no solution' : `${String(SOLUTION_LIMIT)}+ solutions`;
  if (format === 'json') {
    writeJson({ cliOutputVersion: CLI_OUTPUT_VERSION, unique: false, solutionCount: count });
    return;
  }
  writeText(`unique: no (${message})`);
}

/** What a solved, unique puzzle is reported with. */
interface SolveReport {
  board: Board;
  solution: Solution;
  logical: LogicalResult;
  grade: Grade;
}

function jsonReport({ board, solution, logical, grade }: SolveReport, hasSteps: boolean): object {
  return {
    cliOutputVersion: CLI_OUTPUT_VERSION,
    unique: true,
    solutionCount: 1,
    solution: solution.map((isKept) => (isKept ? '1' : '0')).join(''),
    logical: logical.status,
    grade,
    ...(hasSteps ? { steps: logical.steps.map((step) => stepToJson(step, board)) } : {}),
  };
}

function textReport({ board, solution, logical, grade }: SolveReport, hasSteps: boolean): string {
  const pieceCount = board.puzzle.pieces.length;
  const keptNames = solution
    .map((isKept, pieceId) => (isKept ? pieceName(pieceId, pieceCount) : null))
    .filter((name) => name !== null);
  const stepLines = hasSteps
    ? logical.steps.map((step, index) => {
        const number = `${String(index + 1).padStart(STEP_NUMBER_WIDTH)}. `;
        const technique = techniqueShortName(step.technique).padEnd(TECHNIQUE_COLUMN_WIDTH);
        const lines = linesText(step.lines, board).padEnd(LINES_COLUMN_WIDTH);
        return `${number}${technique}${lines}${decisionsText(step, pieceCount)}`;
      })
    : [];
  return [
    'unique: yes (1 solution)',
    `solution (keep): ${keptNames.join(' ')}`,
    ...stepLines,
    gradeLine(grade),
  ].join('\n');
}
