import { buildBoard, grade } from '@game/engine';

import { chooseFormat } from '../args.js';
import type { Command } from '../command.js';
import { ExitCode, exitCodeForInputError } from '../exitCodes.js';
import { readPuzzleInput, writeError, writeJson, writeText } from '../io.js';
import { gradeLine } from '../report.js';

const FORMATS = ['json', 'text'] as const;
const CLI_OUTPUT_VERSION = 1;

/**
 * `balloons grade`: rates how hard a puzzle is to solve by logic (PLAN.md §3.8), with the
 * engine's default techniques plus contradiction, as the generator does for Expert.
 */
export const gradeCommand: Command = {
  name: 'grade',
  summary: 'Rate how hard a puzzle is to solve by logic.',
  usage: ['grade <file|-> [--format json|text]', 'grade --code <code> [--format json|text]'],
  details: [
    '  <file|->           Puzzle JSON file, or "-" to read it from stdin.',
    '  --code <code>      Use a share code instead of a file.',
    '  --format text      One-line grade (default).',
    '  --format json      {"cliOutputVersion":1,"tier":...,"score":...,"techniqueCounts":...}',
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
      return exitCodeForInputError(input.error.code, { isValidate: false });
    }
    const result = grade(buildBoard(input.value.puzzle), { allowContradiction: true });
    if (format.value === 'json') {
      const { tier, score, maxLevel, steps, techniqueCounts } = result;
      writeJson({
        cliOutputVersion: CLI_OUTPUT_VERSION,
        tier,
        score,
        maxLevel,
        steps,
        techniqueCounts,
      });
    } else {
      writeText(gradeLine(result));
    }
    return ExitCode.OK;
  },
};
