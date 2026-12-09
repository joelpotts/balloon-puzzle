import { defineConfig } from 'vitest/config';

// Vitest 5 replaced `vitest.workspace.ts` with `projects` in the root config.
export default defineConfig({
  test: {
    projects: ['packages/*', 'apps/*', 'apps/web/vitest.tz.config.ts'],
  },
});
