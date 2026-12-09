import type { Command } from './command.js';

/** Credit line required on every help screen (PLAN.md §13.3). */
const CREDIT_LINE = 'Based on Tilepaint, a puzzle published by Nikoli Co., Ltd.';

const GLOBAL_FLAGS = [
  '  -h, --help     Show help.',
  '  --debug        Print a stack trace on internal errors.',
];

/** Help for `balloons`, `balloons --help` and `balloons -h`. */
export function rootHelp(commands: readonly Command[]): string {
  const commandLines = commands.map((command) => `  ${command.name.padEnd(10)}${command.summary}`);
  return [
    'Usage: balloons <command> [options]',
    '',
    'Commands:',
    ...commandLines,
    '',
    'Options:',
    '  --version      Print the CLI, engine and generator versions.',
    ...GLOBAL_FLAGS,
    '',
    'Run "balloons <command> --help" for details.',
    'Exit codes: 0 ok, 1 internal error, 2 usage, 3 invalid input, 4 not unique, 5 generation failed, 6 solution mismatch.',
    '',
    CREDIT_LINE,
  ].join('\n');
}

/** Help for `balloons <command> --help`. */
export function commandHelp(command: Command): string {
  return [
    ...command.usage.map((line, index) => `${index === 0 ? 'Usage: ' : '       '}balloons ${line}`),
    '',
    command.summary,
    '',
    ...command.details,
    ...(command.details.length > 0 ? [''] : []),
    'Options:',
    ...GLOBAL_FLAGS,
    '',
    CREDIT_LINE,
  ].join('\n');
}
