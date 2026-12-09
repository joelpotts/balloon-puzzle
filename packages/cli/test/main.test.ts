import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { ENGINE_VERSION, GENERATOR_VERSION } from '@game/engine';

import packageJson from '../package.json' with { type: 'json' };
import { ExitCode } from '../src/exitCodes.js';
import { EXAMPLE5_PATH } from './helpers/puzzleFiles.js';
import { runCli } from './helpers/runCli.js';

const CREDIT_LINE = 'Based on Tilepaint, a puzzle published by Nikoli Co., Ltd.';
const BREAK_STRINGIFY = fileURLToPath(new URL('./helpers/breakStringify.mjs', import.meta.url));

describe('balloons', () => {
  describe('help and version', () => {
    it.each([['--help'], ['-h']])('prints root help for %s', async (flag) => {
      const run = await runCli([flag]);

      expect(run.exitCode).toBe(0);
      expect(run.stdout).toContain('Usage: balloons <command>');
      expect(run.stdout).toContain(CREDIT_LINE);
    });

    it.each([['encode'], ['decode'], ['validate']])('prints help for "%s --help"', async (name) => {
      const run = await runCli([name, '--help']);

      expect(run.exitCode).toBe(0);
      expect(run.stdout).toContain(`balloons ${name}`);
      expect(run.stdout).toContain(CREDIT_LINE);
    });

    it('prints help for "-h" on a command', async () => {
      const run = await runCli(['validate', '-h']);

      expect(run.exitCode).toBe(0);
      expect(run.stdout).toContain('balloons validate');
    });

    it('prints the versions for --version', async () => {
      const run = await runCli(['--version']);

      expect(run.exitCode).toBe(0);
      expect(run.stdout).toBe(
        `balloons ${packageJson.version} (engine ${ENGINE_VERSION}, generator v${String(GENERATOR_VERSION)})\n`,
      );
    });
  });

  describe('exit codes', () => {
    it('exits 0 on success', async () => {
      const run = await runCli(['validate', EXAMPLE5_PATH]);

      expect(run.exitCode).toBe(ExitCode.OK);
    });

    it('exits 1 on an unexpected error, with a stack only for --debug', async () => {
      const args = ['validate', EXAMPLE5_PATH, '--format', 'json'];

      const quiet = await runCli(args, { nodeArgs: ['--import', BREAK_STRINGIFY] });
      const debug = await runCli([...args, '--debug'], { nodeArgs: ['--import', BREAK_STRINGIFY] });

      expect(quiet.exitCode).toBe(ExitCode.INTERNAL_ERROR);
      expect(quiet.stdout).toBe('');
      expect(quiet.stderr).toContain('boom from test');
      expect(quiet.stderr).not.toContain('    at ');
      expect(debug.exitCode).toBe(ExitCode.INTERNAL_ERROR);
      expect(debug.stderr).toContain('    at ');
    });

    it.each([
      ['an unknown flag', ['encode', '--bogus']],
      ['an unknown command', ['frobnicate']],
      ['a missing command', []],
      ['a flag a command does not take', ['encode', EXAMPLE5_PATH, '--format', 'json']],
    ])('exits 2 for %s, with nothing on stdout', async (_label, args) => {
      const run = await runCli(args);

      expect(run.exitCode).toBe(ExitCode.USAGE);
      expect(run.stdout).toBe('');
      expect(run.stderr).not.toBe('');
    });

    it('exits 3 for invalid input', async () => {
      const run = await runCli(['decode', 'not-a-code']);

      expect(run.exitCode).toBe(ExitCode.INVALID_INPUT);
    });

    it('exits 4 for a puzzle that is not unique (see validate tests)', () => {
      expect(ExitCode.NOT_UNIQUE).toBe(4);
    });

    // No command can fail generation until `generate` exists (BP-20).
    it('reserves exit 5 for failed generation', () => {
      expect(ExitCode.GENERATION_FAILED).toBe(5);
    });

    it('exits 6 for a solution that contradicts the targets (see validate tests)', () => {
      expect(ExitCode.SOLUTION_MISMATCH).toBe(6);
    });
  });
});
