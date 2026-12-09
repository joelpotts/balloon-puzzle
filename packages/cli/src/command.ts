import type { CommandArgs, OptionalFlag } from './args.js';
import type { ExitCode } from './exitCodes.js';

/** One `balloons` subcommand. */
export interface Command {
  name: string;
  /** One line for the command list in the root help. */
  summary: string;
  /** Usage lines, without the leading `balloons`. */
  usage: readonly string[];
  /** Extra help lines describing arguments and flags. */
  details: readonly string[];
  allowedFlags: readonly OptionalFlag[];
  /** Runs the command and returns its exit code. Prints data to stdout, diagnostics to stderr. */
  run: (args: CommandArgs) => Promise<ExitCode>;
}
