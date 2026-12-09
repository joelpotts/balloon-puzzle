import { expect, test } from '@playwright/test';

const EXAMPLE5 = '/#/p/AQUFEBEAGACANCFCNDIt';
/**
 * Slow enough that the overlay is still up when Cancel is clicked: seed slow74 takes about 3 s in
 * Node at generator v2 (most 12×12 expert seeds take under 0.2 s since the BP-21 calibration).
 */
const BIG_GENERATION = '/#/p/new?size=12&tier=expert&seed=slow74';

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
    await page.goto(BIG_GENERATION);
    const cancel = page.getByRole('button', { name: 'Cancel' });
    await expect(page.getByText('Creating puzzle…')).toBeVisible();

    const startedAt = Date.now();
    await cancel.click();
    const cancelledInMs = Date.now() - startedAt;

    await expect(page.getByText('Creating puzzle…')).toBeHidden();
    expect(cancelledInMs).toBeLessThan(300);
    await page.getByRole('link', { name: 'Home' }).click();
    await expect(page.getByRole('heading', { name: 'Home' })).toBeVisible();
  });

  test('a small generation opens the new puzzle', async ({ page }) => {
    await page.goto('/#/p/new?size=5&tier=easy&seed=bp27-small');

    await expect(page).toHaveURL(/#\/p\/[A-Za-z0-9_-]+$/);
    await expect(page.locator('[data-analysis="unique"]')).toBeVisible();
  });
});
