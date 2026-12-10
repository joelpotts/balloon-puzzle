// E2E only: copies the CLI's daily fixtures into the built app (dist/daily/), so that the preview
// server serves them as real files and the service worker can cache them. Never run against
// public/daily/ (those files are immutable, CLAUDE.md).
import { cpSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const FIXTURES = fileURLToPath(
  new URL('../../../../packages/cli/test/fixtures/daily', import.meta.url),
);
const TARGET = fileURLToPath(new URL('../../dist/daily', import.meta.url));

cpSync(FIXTURES, TARGET, { recursive: true });
