#!/usr/bin/env node
import { parseCommandArgs } from './args.js';
import type { Command } from './command.js';
import { dailyCommand } from './commands/daily.js';
import { decodeCommand } from './commands/decode.js';
import { encodeCommand } from './commands/encode.js';
import { generateCommand } from './commands/generate.js';
import { gradeCommand } from './commands/grade.js';
import { playCommand } from './commands/play.js';
import { solveCommand } from './commands/solve.js';
import { statsCommand } from './commands/stats.js';
import { validateCommand } from './commands/validate.js';
import { ExitCode } from './exitCodes.js';
import { commandHelp, rootHelp } from './help.js';
import { writeError, writeText } from './io.js';
import { versionLine } from './version.js';

const COMMANDS: readonly Command[] = [
  generateCommand,
  solveCommand,
  gradeCommand,
  validateCommand,
  encodeCommand,
  decodeCommand,
  dailyCommand,
  statsCommand,
  playCommand,
];
const ROOT_HELP_FLAGS = ['--help', '-h'];

/** Runs the CLI for the given arguments (without `node` and the script path). */
async function runCli(argv: readonly string[]): Promise<ExitCode> {
  const [first, ...rest] = argv;
  if (first === undefined) {
    writeError(`Missing command.\n\n${rootHelp(COMMANDS)}`);
    return ExitCode.USAGE;
  }
  if (ROOT_HELP_FLAGS.includes(first)) {
    writeText(rootHelp(COMMANDS));
    return ExitCode.OK;
  }
  if (first === '--version') {
    writeText(versionLine());
    return ExitCode.OK;
  }
  const command = COMMANDS.find((candidate) => candidate.name === first);
  if (!command) {
    writeError(`Unknown command "${first}". Run "balloons --help" for the list.`);
    return ExitCode.USAGE;
  }
  const args = parseCommandArgs(rest, command.allowedFlags);
  if (!args.ok) {
    writeError(`${args.error.message} Run "balloons ${command.name} --help" for usage.`);
    return ExitCode.USAGE;
  }
  if (args.value.isHelp) {
    writeText(commandHelp(command));
    return ExitCode.OK;
  }
  return command.run(args.value);
}

async function main(): Promise<void> {
  const argv = process.argv.slice(2);
  try {
    process.exitCode = await runCli(argv);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    writeError(`internal error: ${detail}`);
    if (argv.includes('--debug') && error instanceof Error && error.stack) {
      process.stderr.write(`${error.stack}\n`);
    }
    process.exitCode = ExitCode.INTERNAL_ERROR;
  }
}

void main();
