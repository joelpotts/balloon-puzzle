// CI guard (PLAN §1): the engine must have no runtime or peer dependencies.
import { readFileSync } from 'node:fs';

const ENGINE_PACKAGE_JSON = new URL('../packages/engine/package.json', import.meta.url);
const FORBIDDEN_FIELDS = ['dependencies', 'peerDependencies'];

const manifest = JSON.parse(readFileSync(ENGINE_PACKAGE_JSON, 'utf8'));
const offending = FORBIDDEN_FIELDS.filter(
  (field) => manifest[field] !== undefined && Object.keys(manifest[field]).length > 0,
);

if (offending.length > 0) {
  console.error(`@game/engine must have no runtime dependencies, but has: ${offending.join(', ')}`);
  process.exit(1);
}

console.log('engine has no runtime deps');
