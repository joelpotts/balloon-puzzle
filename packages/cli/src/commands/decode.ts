import { buildBoard, toAscii, toPuzzleFile } from '@game/engine';

import { chooseFormat } from '../args.js';
import type { Command } from '../command.js';
import { ExitCode, exitCodeForInputError } from '../exitCodes.js';
import { readPuzzleInput, writeError, writeJson, writeText } from '../io.js';

const FORMATS = ['json', 'ascii'] as const;

/** `balloons decode <code>`: share code in, puzzle JSON (no solution) or ASCII board out. */
export const decodeCommand: Command = {
  name: 'decode',
  summary: 'Turn a share code into puzzle JSON or an ASCII board.',
  usage: ['decode <code> [--format json|ascii]', 'decode --code <code> [--format json|ascii]'],
  details: [
    '  <code>             The share code (or give it with --code).',
    '  --format json      Puzzle JSON without a solution (default).',
    '  --format ascii     The board drawn as text, with piece labels.',
  ],
  allowedFlags: ['format', 'code'],
  async run(args) {
    const format = chooseFormat(args.format, FORMATS, 'json');
    if (!format.ok) {
      writeError(format.error.message);
      return ExitCode.USAGE;
    }
    const [positionalCode, ...extra] = args.positionals;
    if (extra.length > 0 || (positionalCode !== undefined && args.code !== undefined)) {
      writeError('Give exactly one share code.');
      return ExitCode.USAGE;
    }
    const code = args.code ?? positionalCode;
    if (code === undefined) {
      writeError('Missing input: give a share code.');
      return ExitCode.USAGE;
    }
    const input = await readPuzzleInput({ positionals: [], code });
    if (!input.ok) {
      writeError(input.error.message);
      return exitCodeForInputError(input.error.code, { isValidate: false });
    }
    if (format.value === 'ascii') {
      writeText(toAscii(buildBoard(input.value.puzzle), { labels: true }));
    } else {
      writeJson(toPuzzleFile({ puzzle: input.value.puzzle }));
    }
    return ExitCode.OK;
  },
};
