import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

// Real service worker, real files: dist/daily/ holds the CLI fixtures (e2e/support/copyDailyFixtures.mjs)
// and no `page.route` is used, so every request goes through the worker's caches.
test.use({ serviceWorkers: 'allow' });

const BUILT_WORKER = resolve(import.meta.dirname, '../dist/sw.js');
const TODAY = '2027-01-04';
const DAILY_CACHE_NAME = 'bp-daily';

/** Waits until the worker is active and controls this page, so offline reloads are served by it. */
async function waitForControllingWorker(page: Page): Promise<void> {
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
}

async function startOnline(page: Page): Promise<void> {
  await page.clock.install({ time: new Date(`${TODAY}T12:00:00`) });
  await page.goto('/#/');
  await waitForControllingWorker(page);
}

test.describe('offline', () => {
  test('Home, a fresh 6×6 puzzle and the fetched daily all work without a network', async ({
    page,
    context,
  }) => {
    await startOnline(page);
    await page.goto('/#/daily');
    await expect(page.locator('[data-piece-id="0"]')).toBeVisible();
    const cachedDailyUrls = await page.evaluate(async (name) => {
      const cache = await caches.open(name);
      return (await cache.keys()).map((request) => new URL(request.url).pathname);
    }, DAILY_CACHE_NAME);
    expect(cachedDailyUrls).toEqual([`/daily/2027/${TODAY}.json`]);

    await context.setOffline(true);
    await page.goto('/#/');
    await page.reload();

    await expect(page.getByRole('region', { name: 'Daily puzzle' })).toBeVisible();
    await page.getByRole('radio', { name: '6×6' }).check();
    await page.getByRole('radio', { name: 'easy' }).check();
    await page.getByRole('button', { name: 'Start' }).click();
    await expect(page).toHaveURL(/#\/p\/[A-Za-z0-9_-]+$/);
    await expect(page.locator('[data-analysis="unique"]')).toBeVisible();
    await page.locator('[data-piece-id="0"]').click();
    await expect(page.locator('[data-piece-id="0"]')).toHaveAttribute('aria-label', /popped/);

    await page.goto('/#/daily');
    await expect(page.locator('[data-piece-id="0"]')).toBeVisible();
  });

  test('a daily that was never fetched is unavailable offline, not generated', async ({
    page,
    context,
  }) => {
    await startOnline(page);

    await context.setOffline(true);
    await page.goto('/#/daily/2027-01-02');

    await expect(page.locator('[data-piece-id="0"]')).toHaveCount(0);
    await expect(page.getByText(/isn't available|unavailable/i).first()).toBeVisible();
  });
});

test.describe('installability', () => {
  test('Chromium reports no installability errors for the web manifest', async ({
    page,
    context,
    browserName,
  }) => {
    test.skip(
      browserName !== 'chromium',
      'Page.getInstallabilityErrors is a Chromium DevTools call',
    );
    await page.goto('/#/');
    await waitForControllingWorker(page);
    const session = await context.newCDPSession(page);

    const { installabilityErrors } = (await session.send('Page.getInstallabilityErrors')) as {
      installabilityErrors: unknown[];
    };

    expect(installabilityErrors).toEqual([]);
  });
});

test.describe('updates', () => {
  test('a new service worker waiting shows the banner and does not reload the page', async ({
    page,
  }) => {
    await startOnline(page);
    await page.evaluate(() => {
      (window as unknown as { stillTheSamePage: boolean }).stillTheSamePage = true;
    });
    // A second "build": the served sw.js gets different bytes, so the browser installs it as a
    // new version and, because the first one controls the page, leaves it waiting. The change is
    // reverted afterwards; dist/ is only a build output. (`route` cannot rewrite the worker script.)
    const original = readFileSync(BUILT_WORKER, 'utf8');
    writeFileSync(BUILT_WORKER, `${original}\n// next version\n`);
    try {
      await page.evaluate(async () => {
        const registration = await navigator.serviceWorker.getRegistration();
        await registration?.update();
      });

      const banner = page.getByRole('button', { name: 'Reload' });
      await expect(banner).toBeVisible();
      await expect(page.getByText('New version available —')).toBeVisible();
      expect(await page.evaluate(() => 'stillTheSamePage' in window)).toBe(true);

      await banner.click();

      await expect(banner).toBeHidden();
      await page.waitForFunction(() => !('stillTheSamePage' in window));
    } finally {
      writeFileSync(BUILT_WORKER, original);
    }
  });
});
