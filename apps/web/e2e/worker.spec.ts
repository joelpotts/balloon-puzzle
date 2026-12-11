import { expect, test } from '@playwright/test';

const EXAMPLE5 = '/#/p/AQUFEBEAGACANCFCNDIt';
/**
 * Random seeds are 8 characters and none we found makes a 12x12 expert slow (the old fixed seed
 * "d" took 2 s), so the worker is held back instead: it receives a request 5 s late, which keeps
 * the overlay up. Terminating a worker that is really busy is covered by useEngineWorker.test.ts.
 */
const WORKER_DELAY_MS = 5000;

/** Any of the analysis banners. */
const NOTICE = /more than one solution|no valid solution|Couldn't verify/;

test.describe('analysing an imported code', () => {
  test('a unique puzzle gets its solution (Check and Hint can use it) and shows no notice', async ({
    page,
  }) => {
    await page.goto(EXAMPLE5);

    // BP-29 enables Check and Hint from this state; until then the page exposes it as data-analysis.
    await expect(page.locator('[data-analysis="unique"]')).toBeVisible();
    await expect(page.getByText(NOTICE)).toHaveCount(0);
  });

  test('a puzzle with two solutions shows a banner and stays playable', async ({ page }) => {
    // The engine is built before the tests run, so import it here and not at the top of the file.
    const { nonUniqueCode } = await import('../src/engine/testPuzzles');

    await page.goto(`/#/p/${nonUniqueCode()}`);

    await expect(page.locator('[data-analysis="multiple"]')).toBeVisible();
    await expect(page.getByText('This puzzle has more than one solution')).toBeVisible();
    await page.locator('[data-piece-id="0"]').click();
    await expect(page.locator('[data-piece-id="0"]')).toHaveAttribute('aria-label', /popped/);
  });

  test('a code that does not decode shows the invalid message and no banner', async ({ page }) => {
    await page.goto('/#/p/not-a-code');

    await expect(page.getByRole('alert')).toContainText("isn't valid");
    await expect(page.getByText(NOTICE)).toHaveCount(0);
  });
});

test.describe('generating a puzzle', () => {
  test('Cancel closes the overlay and the app stays responsive', async ({ page }) => {
    await page.addInitScript((delayMs) => {
      const descriptor = Object.getOwnPropertyDescriptor(Worker.prototype, 'postMessage');
      const postMessage = descriptor?.value as (this: Worker, message: unknown) => void;
      Object.defineProperty(Worker.prototype, 'postMessage', {
        value(this: Worker, message: unknown) {
          setTimeout(() => postMessage.call(this, message), delayMs);
        },
      });
    }, WORKER_DELAY_MS);
    await page.goto('/#/new');
    await page.getByRole('radio', { name: '12×12' }).check();
    await page.getByRole('radio', { name: 'Expert' }).check();
    await page.getByRole('button', { name: 'Make a 12×12 expert puzzle' }).click();
    await expect(page.getByText('Making a 12×12 expert puzzle…')).toBeVisible();

    const startedAt = Date.now();
    await page.getByRole('button', { name: 'Cancel' }).click();
    const cancelledInMs = Date.now() - startedAt;

    await expect(page.getByText('Making a 12×12 expert puzzle…')).toBeHidden();
    expect(cancelledInMs).toBeLessThan(300);
    await expect(page.getByRole('heading', { name: 'New puzzle', level: 1 })).toBeVisible();
    await page.getByRole('link', { name: 'Settings' }).click();
    await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
  });
});
