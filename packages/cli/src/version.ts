import { readFileSync } from 'node:fs';

import { ENGINE_VERSION, GENERATOR_VERSION } from '@game/engine';

/** Reads the CLI's own version from its package.json (one level above `src/` and `dist/`). */
function readCliVersion(): string {
  const packageUrl = new URL('../package.json', import.meta.url);
  const parsed: unknown = JSON.parse(readFileSync(packageUrl, 'utf8'));
  if (typeof parsed === 'object' && parsed !== null && 'version' in parsed) {
    return String(parsed.version);
  }
  return 'unknown';
}

/** The line printed by `balloons --version`. */
export function versionLine(): string {
  return `balloons ${readCliVersion()} (engine ${ENGINE_VERSION}, generator v${String(GENERATOR_VERSION)})`;
}
