import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const MAIN_PATH = fileURLToPath(new URL('../../dist/main.js', import.meta.url));

/** What a finished CLI process left behind. */
export interface CliRun {
  exitCode: number;
  stdout: string;
  stderr: string;
}

/** Extra ways to start the CLI. */
export interface CliRunOptions {
  /** Text piped to stdin. */
  stdin?: string;
  /** Arguments for `node` itself, such as `--import <file>`. */
  nodeArgs?: readonly string[];
}

/** Spawns the built CLI with the given arguments. */
export function runCli(args: readonly string[], options: CliRunOptions = {}): Promise<CliRun> {
  const nodeArgs = [...(options.nodeArgs ?? []), MAIN_PATH, ...args];
  return new Promise((resolve, reject) => {
    const child = execFile(process.execPath, nodeArgs, (error, stdout, stderr) => {
      if (error && typeof error.code !== 'number') {
        reject(new Error(`Could not run the CLI: ${error.message}`));
        return;
      }
      resolve({ exitCode: typeof error?.code === 'number' ? error.code : 0, stdout, stderr });
    });
    // A closed pipe (EPIPE) is expected when the CLI exits without reading stdin.
    child.stdin?.on('error', () => undefined);
    child.stdin?.end(options.stdin ?? '');
  });
}
