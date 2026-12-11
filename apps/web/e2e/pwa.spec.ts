import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

// Real service worker: every request goes through the worker's precache. Dailies are generated on
// the device (PLAN §7), so there is nothing to fetch for them.
test.use({ serviceWorkers: 'allow' });

const BUILT_WORKER = resolve(import.meta.dirname, '../dist/sw.js');
const TODAY = '2027-01-04';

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
  test('the daily, an archive daily that was never opened and a new puzzle work without a network', async ({
    page,
    context,
  }) => {
    await startOnline(page);
    await expect(page.locator('[data-piece-id="0"]')).toBeVisible();

    await context.setOffline(true);
    await page.reload();
    await expect(page.locator('[data-piece-id="0"]')).toBeVisible();
    await expect(page.getByText(/^(Mon|Monday) 4 Jan$/)).toBeVisible();

    // Never opened before, so nothing of it can be in any cache.
    await page.goto('/#/daily/2027-01-02');
    await expect(page.getByText(/^(Sat|Saturday) 2 Jan$/)).toBeVisible();
    await expect(page.locator('[data-piece-id="0"]')).toBeVisible();

    await page.goto('/#/new');
    await page.getByRole('radio', { name: '6×6' }).check();
    await page.getByRole('radio', { name: 'Easy' }).check();
    await page.getByRole('button', { name: 'Make a 6×6 easy puzzle' }).click();
    await expect(page).toHaveURL(/#\/p\/[A-Za-z0-9_-]+$/);
    await expect(page.locator('[data-analysis="unique"]')).toBeVisible();
    await page.locator('[data-piece-id="0"]').click();
    await expect(page.locator('[data-piece-id="0"]')).toHaveAttribute('aria-label', /popped/);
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
      // The banner is announced politely and has no accessibility violations (BP-36).
      await expect(
        page.getByRole('status').filter({ hasText: 'New version available' }),
      ).toHaveCount(1);
      const scan = await new AxeBuilder({ page }).analyze();
      expect(scan.violations).toEqual([]);

      await banner.click();

      await expect(banner).toBeHidden();
      await page.waitForFunction(() => !('stillTheSamePage' in window));
    } finally {
      writeFileSync(BUILT_WORKER, original);
    }
  });
});
