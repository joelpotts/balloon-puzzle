import { parseArgs } from 'node:util';

import type { Result } from '@game/engine';

import { USAGE_ERROR_CODE } from './exitCodes.js';
import { fail, ok } from './util/result.js';

const OPTION_DEFINITIONS = {
  help: { type: 'boolean', short: 'h' },
  debug: { type: 'boolean' },
  format: { type: 'string' },
  code: { type: 'string' },
} as const;

/** Options a command may accept on top of the always-allowed `--help` and `--debug`. */
export type OptionalFlag = 'format' | 'code';

/** The parsed command line of one command. */
export interface CommandArgs {
  positionals: string[];
  isHelp: boolean;
  isDebug: boolean;
  format?: string;
  code?: string;
}

/**
 * Parses the arguments after the command name with `parseArgs` in strict mode. Unknown flags,
 * and flags the command does not list in `allowedFlags`, are usage errors.
 */
export function parseCommandArgs(
  argv: readonly string[],
  allowedFlags: readonly OptionalFlag[],
): Result<CommandArgs> {
  try {
    const { values, positionals } = parseArgs({
      args: [...argv],
      options: OPTION_DEFINITIONS,
      allowPositionals: true,
      strict: true,
    });
    const rejectedFlag = (['format', 'code'] as const).find(
      (flag) => values[flag] !== undefined && !allowedFlags.includes(flag),
    );
    if (rejectedFlag) {
      return fail(USAGE_ERROR_CODE, `Unknown option '--${rejectedFlag}' for this command.`);
    }
    return ok({
      positionals,
      isHelp: values.help === true,
      isDebug: values.debug === true,
      ...(values.format !== undefined ? { format: values.format } : {}),
      ...(values.code !== undefined ? { code: values.code } : {}),
    });
  } catch (error) {
    return fail(USAGE_ERROR_CODE, error instanceof Error ? error.message : String(error));
  }
}

/** Checks a `--format` value against the formats a command supports. */
export function chooseFormat<Format extends string>(
  value: string | undefined,
  supported: readonly Format[],
  fallback: Format,
): Result<Format> {
  if (value === undefined) {
    return ok(fallback);
  }
  const chosen = supported.find((format) => format === value);
  if (chosen === undefined) {
    return fail(USAGE_ERROR_CODE, `--format must be one of: ${supported.join(', ')}.`);
  }
  return ok(chosen);
}
