import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const CLI_PACKAGE_DIR = fileURLToPath(new URL('..', import.meta.url));

/** Builds the engine and the CLI (`tsc -b` follows the project reference) so tests can spawn `dist/main.js`. */
export default function buildCli(): void {
  const tscPath = createRequire(import.meta.url).resolve('typescript/bin/tsc');
  execFileSync(process.execPath, [tscPath, '-b', CLI_PACKAGE_DIR], { stdio: 'inherit' });
}
