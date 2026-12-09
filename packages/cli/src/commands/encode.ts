import { encodeCode } from '@game/engine';

import type { Command } from '../command.js';
import { ExitCode, exitCodeForInputError } from '../exitCodes.js';
import { readPuzzleInput, writeError, writeText } from '../io.js';

/** `balloons encode <file|->`: puzzle JSON in, share code out. */
export const encodeCommand: Command = {
  name: 'encode',
  summary: 'Turn a puzzle JSON file into a share code.',
  usage: ['encode <file|->'],
  details: ['  <file|->   Puzzle JSON file, or "-" to read it from stdin.'],
  allowedFlags: [],
  async run(args) {
    const input = await readPuzzleInput({ positionals: args.positionals });
    if (!input.ok) {
      writeError(input.error.message);
      return exitCodeForInputError(input.error.code, { isValidate: false });
    }
    writeText(encodeCode(input.value.puzzle));
    return ExitCode.OK;
  },
};
