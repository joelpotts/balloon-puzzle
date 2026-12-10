import { defineConfig, devices } from '@playwright/test';

// Override with E2E_PORT when several checkouts (e.g. agent worktrees) run E2E at once: with a shared
// port, `reuseExistingServer` would silently test another checkout's build.
const PREVIEW_PORT = Number(process.env.E2E_PORT ?? 4173);

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  // One baseline set for every OS (the default template adds `-darwin`/`-linux`).
  snapshotPathTemplate: '{testDir}/__screenshots__/{testFilePath}/{arg}{ext}',
  // The service worker is blocked by default: `page.route` cannot see requests it handles, and
  // most specs fake `/daily/*` with routes. pwa.spec.ts opts back in.
  use: { baseURL: `http://localhost:${PREVIEW_PORT}`, serviceWorkers: 'block' },
  webServer: {
    // The daily fixtures are copied into dist/ so that pwa.spec.ts can fetch real files through
    // the service worker (dist/ is gitignored and rebuilt every run).
    command: `pnpm build && node e2e/support/copyDailyFixtures.mjs && pnpm preview --port ${PREVIEW_PORT} --strictPort`,
    url: `http://localhost:${PREVIEW_PORT}`,
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    { name: 'desktop-chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile-webkit', use: { ...devices['iPhone 13'] } },
    { name: 'mobile-chromium', use: { ...devices['Pixel 7'] } },
  ],
});
