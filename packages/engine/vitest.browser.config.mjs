import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';

// Cross-runtime determinism (BP-16): the generator, RNG and daily goldens must give the same answers in
// every browser engine. Run with `pnpm --filter @game/engine test:browser`. It is not part of the
// default `pnpm test`, because it needs the Playwright browsers.
export default defineConfig({
  test: {
    name: 'engine-browser',
    include: [
      'test/golden/generate.test.ts',
      'test/golden/rng.test.ts',
      'test/golden/daily.test.ts',
    ],
    testTimeout: 60_000,
    browser: {
      enabled: true,
      headless: true,
      provider: playwright(),
      instances: [{ browser: 'chromium' }, { browser: 'webkit' }, { browser: 'firefox' }],
    },
  },
});
