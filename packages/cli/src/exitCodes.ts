/** Process exit codes of the `balloons` CLI (PLAN.md §5). */
export const ExitCode = {
  OK: 0,
  INTERNAL_ERROR: 1,
  USAGE: 2,
  INVALID_INPUT: 3,
  NOT_UNIQUE: 4,
  GENERATION_FAILED: 5,
  SOLUTION_MISMATCH: 6,
} as const;
export type ExitCode = (typeof ExitCode)[keyof typeof ExitCode];

/** Error code that input helpers use for a wrong command line (missing or conflicting input). */
export const USAGE_ERROR_CODE = 'USAGE';

/**
 * Maps an input error code to an exit code. Exit code 6 exists for `validate` only, so every
 * other command reports a contradicting solution as plain invalid input.
 */
export function exitCodeForInputError(
  errorCode: string,
  options: { isValidate: boolean },
): ExitCode {
  if (errorCode === USAGE_ERROR_CODE) {
    return ExitCode.USAGE;
  }
  if (errorCode === 'SOLUTION_MISMATCH' && options.isValidate) {
    return ExitCode.SOLUTION_MISMATCH;
  }
  return ExitCode.INVALID_INPUT;
}
