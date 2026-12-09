import { parseArgs } from 'node:util';

import type { Result } from '@game/engine';

import { USAGE_ERROR_CODE } from './exitCodes.js';
import { fail, ok } from './util/result.js';

const OPTION_DEFINITIONS = {
  help: { type: 'boolean', short: 'h' },
  debug: { type: 'boolean' },
  format: { type: 'string' },
  code: { type: 'string' },
  steps: { type: 'boolean' },
  size: { type: 'string' },
  difficulty: { type: 'string' },
  seed: { type: 'string' },
  count: { type: 'string' },
  'min-score': { type: 'string' },
  'max-score': { type: 'string' },
  'max-attempts': { type: 'string' },
  out: { type: 'string' },
  samples: { type: 'string' },
  'dump-stuck': { type: 'string' },
  profile: { type: 'string' },
  date: { type: 'string' },
  from: { type: 'string' },
  to: { type: 'string' },
  today: { type: 'string' },
  force: { type: 'boolean' },
} as const;

/** Flags that take a value, with the `CommandArgs` field each one fills. */
const VALUE_FLAGS = {
  format: 'format',
  code: 'code',
  size: 'size',
  difficulty: 'difficulty',
  seed: 'seed',
  count: 'count',
  'min-score': 'minScore',
  'max-score': 'maxScore',
  'max-attempts': 'maxAttempts',
  out: 'out',
  samples: 'samples',
  'dump-stuck': 'dumpStuck',
  profile: 'profile',
  date: 'date',
  from: 'from',
  to: 'to',
  today: 'today',
} as const;
type ValueFlag = keyof typeof VALUE_FLAGS;

const ALWAYS_ALLOWED_FLAGS = ['help', 'debug'];

/** Options a command may accept on top of the always-allowed `--help` and `--debug`. */
export type OptionalFlag = ValueFlag | 'steps' | 'force';

/** The parsed command line of one command. */
export interface CommandArgs {
  positionals: string[];
  isHelp: boolean;
  isDebug: boolean;
  /** `--steps`: list every solver step. */
  hasSteps: boolean;
  /** `--force`: overwrite existing files. */
  hasForce: boolean;
  format?: string;
  code?: string;
  size?: string;
  difficulty?: string;
  seed?: string;
  count?: string;
  minScore?: string;
  maxScore?: string;
  maxAttempts?: string;
  out?: string;
  samples?: string;
  /** `--dump-stuck <dir>`. */
  dumpStuck?: string;
  /** `--profile <file.json>`. */
  profile?: string;
  /** `--date <YYYY-MM-DD>`. */
  date?: string;
  /** `--from <YYYY-MM-DD>`. */
  from?: string;
  /** `--to <YYYY-MM-DD>`. */
  to?: string;
  /** `--today <YYYY-MM-DD>`: replaces the machine's UTC date. */
  today?: string;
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
    const givenFlags = Object.keys(values).filter((flag) => !ALWAYS_ALLOWED_FLAGS.includes(flag));
    const rejectedFlag = givenFlags.find(
      (flag) => !allowedFlags.some((allowed) => allowed === flag),
    );
    if (rejectedFlag) {
      return fail(USAGE_ERROR_CODE, `Unknown option '--${rejectedFlag}' for this command.`);
    }
    const valueFields: Partial<Record<string, string>> = {};
    for (const [flag, field] of Object.entries(VALUE_FLAGS)) {
      const value = values[flag as ValueFlag];
      if (value !== undefined) {
        valueFields[field] = value;
      }
    }
    return ok({
      positionals,
      isHelp: values.help === true,
      isDebug: values.debug === true,
      hasSteps: values.steps === true,
      hasForce: values.force === true,
      ...valueFields,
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
