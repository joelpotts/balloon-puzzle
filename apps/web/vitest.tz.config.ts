import { defineConfig } from 'vitest/config';

// Time-zone-sensitive tests (`*.tz.test.ts`) run here with a fixed `TZ`, in forked processes so
// that a test can change `process.env.TZ` and see it take effect (BP-30).
process.env.TZ = 'Europe/Amsterdam';

export default defineConfig({
  test: {
    name: 'web-tz',
    environment: 'node',
    include: ['src/**/*.tz.test.ts'],
    pool: 'forks',
  },
});
