import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const PUZZLE_URL = /#\/p\/[A-Za-z0-9_-]+$/;
const SAVE_DEBOUNCE_WAIT_MS = 500;

async function startSmallPuzzle(page: Page): Promise<void> {
  await page.goto('/#/new');
  await page.getByRole('radio', { name: '6×6' }).check();
  await page.getByRole('radio', { name: 'Easy' }).check();
  await page.getByRole('button', { name: 'Make a 6×6 easy puzzle' }).click();
  await expect(page).toHaveURL(PUZZLE_URL);
  await expect(page.locator('[data-analysis="unique"]')).toBeVisible();
}

test.describe('new puzzle page', () => {
  test('6×6 easy opens a puzzle at #/p/<code>', async ({ page }) => {
    await startSmallPuzzle(page);

    await expect(page.locator('[data-piece-id="0"]')).toBeVisible();
  });

  test('Continue brings back the marks of the unfinished game', async ({ page }) => {
    await startSmallPuzzle(page);
    await page.locator('[data-piece-id="0"]').click();
    await expect(page.locator('[data-piece-id="0"]')).toHaveAttribute('aria-label', /popped/);
    // Saves are debounced by 300 ms.
    await page.waitForTimeout(SAVE_DEBOUNCE_WAIT_MS);

    await page
      .getByRole('navigation', { name: 'Main' })
      .getByRole('link', { name: 'New puzzle' })
      .click();
    await page.getByRole('link', { name: 'Continue', exact: true }).click();

    await expect(page).toHaveURL(PUZZLE_URL);
    await expect(page.locator('[data-piece-id="0"]')).toHaveAttribute('aria-label', /popped/);
  });

  test('a tier that is not offered at the size is announced and skipped by the arrows', async ({
    page,
  }) => {
    await page.goto('/#/new');
    await page.getByRole('radio', { name: '5×5' }).check();

    await expect(
      page.getByRole('radio', { name: /Hard.*not available at this size$/ }),
    ).toHaveCount(1);
    await page.getByRole('radio', { name: 'Medium' }).check();
    await page.getByRole('radio', { name: 'Medium' }).press('ArrowRight');

    await expect(page.getByRole('radio', { name: 'Easy' })).toBeChecked();
  });

  test('opens a puzzle from a pasted link', async ({ page }) => {
    await page.goto('/#/new');
    await page
      .getByLabel('Puzzle code or link')
      .fill('https://example.com/#/p/AQUFEBEAGACANCFCNDIt');
    await page.getByRole('button', { name: 'Open' }).click();

    await expect(page).toHaveURL(/#\/p\/AQUFEBEAGACANCFCNDIt$/);
  });

  test('shows an inline error for a code that is not valid', async ({ page }) => {
    await page.goto('/#/new');
    await page.getByLabel('Puzzle code or link').fill('nonsense!');
    await page.getByRole('button', { name: 'Open' }).click();

    await expect(page.getByRole('alert')).toHaveText("That isn't a puzzle code or share link.");
  });
});

test.describe('settings', () => {
  test('a changed setting survives a reload', async ({ page }) => {
    await page.goto('/#/settings');
    await page.getByRole('radio', { name: 'Tap cycles' }).check();
    await page.getByRole('checkbox', { name: 'Show timer' }).uncheck();

    await page.reload();

    await expect(page.getByRole('radio', { name: 'Tap cycles' })).toBeChecked();
    await expect(page.getByRole('checkbox', { name: 'Show timer' })).not.toBeChecked();
  });

  test('the last-used size and difficulty survive a reload', async ({ page }) => {
    await page.goto('/#/new');
    await page.getByRole('radio', { name: '9×9' }).check();
    await page.getByRole('radio', { name: 'Hard' }).check();

    await page.reload();

    await expect(page.getByRole('radio', { name: '9×9' })).toBeChecked();
    await expect(page.getByRole('radio', { name: 'Hard' })).toBeChecked();
  });

  test('Clear all data empties the bp: keys and removes the Continue card', async ({ page }) => {
    await startSmallPuzzle(page);
    await page.locator('[data-piece-id="0"]').click();
    await page.waitForTimeout(SAVE_DEBOUNCE_WAIT_MS);
    await page
      .getByRole('navigation', { name: 'Main' })
      .getByRole('link', { name: 'New puzzle' })
      .click();
    await expect(page.getByRole('link', { name: 'Continue', exact: true })).toBeVisible();

    await page.getByRole('link', { name: 'Settings' }).click();
    await page.getByRole('button', { name: 'Clear all data' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Clear all data' }).click();
    await page.waitForLoadState('load');

    const appKeys = await page.evaluate(() =>
      Object.keys(localStorage).filter((key) => key.startsWith('bp:')),
    );
    expect(appKeys).toEqual([]);
    await page.goto('/#/new');
    await expect(page.getByRole('link', { name: 'Continue', exact: true })).toHaveCount(0);
  });
});
