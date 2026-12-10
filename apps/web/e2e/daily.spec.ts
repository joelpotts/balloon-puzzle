import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

// The real daily files wait for OPEN-QUESTION Q9; E2E serves the CLI's week of fixtures instead.
const FIXTURE_DIR = resolve(import.meta.dirname, '../../../packages/cli/test/fixtures/daily');
const DAILY_REQUEST = /\/daily\/(manifest\.json|\d{4}\/(\d{4}-\d{2}-\d{2})\.json)$/;

function readFixture(path: string): string | null {
  try {
    return readFileSync(`${FIXTURE_DIR}/${path}`, 'utf8');
  } catch {
    return null;
  }
}

/** Answers `/daily/*` requests from the fixtures; a date without a fixture is a 404. */
async function serveDailyFixtures(page: Page): Promise<void> {
  await page.route(DAILY_REQUEST, async (route) => {
    const match = DAILY_REQUEST.exec(route.request().url());
    const date = match?.[2];
    const body = readFixture(
      date === undefined ? 'manifest.json' : `${date.slice(0, 4)}/${date}.json`,
    );
    if (body === null) {
      await route.fulfill({ status: 404, body: 'not found' });
      return;
    }
    await route.fulfill({ status: 200, contentType: 'application/json', body });
  });
}

/** The pieces a daily's solution removes ('0' = removed). */
function removedPieces(date: string): number[] {
  const file = JSON.parse(readFixture(`${date.slice(0, 4)}/${date}.json`) ?? '{}') as {
    solution: string;
  };
  return [...file.solution].flatMap((digit, index) => (digit === '0' ? [index] : []));
}

async function solveDaily(page: Page, date: string, hasTouch: boolean): Promise<void> {
  for (const pieceId of removedPieces(date)) {
    const piece = page.locator(`[data-piece-id="${pieceId}"]`);
    if (hasTouch) {
      await piece.tap();
    } else {
      await piece.click();
    }
  }
  await expect(page.getByRole('dialog', { name: /solved/i })).toBeVisible();
}

async function setClock(page: Page, localTime: string): Promise<void> {
  await page.clock.install({ time: new Date(localTime) });
}

test.beforeEach(async ({ page }) => {
  await serveDailyFixtures(page);
});

test.describe('daily puzzle', () => {
  test('solving today records the result and the streak shows 1', async ({ page }, testInfo) => {
    await setClock(page, '2027-01-04T12:00:00');
    await page.goto('/#/');
    const card = page.getByRole('region', { name: 'Daily puzzle' });
    await expect(card).toContainText('#4');
    await expect(card).toContainText('Streak: 0 days');

    await card.getByRole('link', { name: 'Play' }).click();
    await expect(page.locator('[data-piece-id="0"]')).toBeVisible();
    await solveDaily(page, '2027-01-04', Boolean(testInfo.project.use.hasTouch));

    await expect(page.getByRole('dialog', { name: /solved/i })).toContainText('Daily streak: 1');
    await page.getByRole('button', { name: 'Home' }).click();
    await expect(card).toContainText('Solved ✓');
    await expect(card).toContainText('Streak: 1 day');
  });

  test('the next day shows the new puzzle and keeps the streak', async ({ page }, testInfo) => {
    await setClock(page, '2027-01-04T12:00:00');
    await page.goto('/#/daily');
    await expect(page.locator('[data-piece-id="0"]')).toBeVisible();
    await solveDaily(page, '2027-01-04', Boolean(testInfo.project.use.hasTouch));
    await page.getByRole('button', { name: 'Home' }).click();
    const card = page.getByRole('region', { name: 'Daily puzzle' });
    await expect(card).toContainText('#4');

    await page.clock.fastForward('24:00:00');

    await expect(card).toContainText('#5');
    await expect(card).toContainText('Not played yet');
    await expect(card).toContainText('Streak: 1 day');
  });

  test('an archive solve is recorded but does not count for the streak', async ({
    page,
  }, testInfo) => {
    await setClock(page, '2027-01-04T12:00:00');
    await page.goto('/#/daily/2027-01-02');
    await expect(page.locator('[data-piece-id="0"]')).toBeVisible();
    await solveDaily(page, '2027-01-02', Boolean(testInfo.project.use.hasTouch));

    await page.goto('/#/stats');

    await expect(page.getByText('Dailies solved')).toBeVisible();
    await expect(page.locator('dd').nth(2)).toHaveText('1');
    await expect(page.locator('dd').nth(0)).toHaveText(/0/);
    await expect(page.getByRole('link', { name: /2027-01-02, solved later/ })).toBeVisible();
  });

  test('a missing file says so and offers a random puzzle', async ({ page }) => {
    await setClock(page, '2027-01-10T12:00:00');
    await page.goto('/#/daily');

    await expect(page.getByText("Today's puzzle isn't available yet")).toBeVisible();
    await page.getByRole('button', { name: 'Play a random puzzle' }).click();

    await expect(page).toHaveURL(/#\/p\/[A-Za-z0-9_-]+$/);
  });

  test('a future date redirects to today', async ({ page }) => {
    await setClock(page, '2027-01-04T12:00:00');
    await page.goto('/#/daily/2027-01-06');

    await expect(page).toHaveURL(/#\/daily$/);
    await expect(page.locator('[data-piece-id="0"]')).toBeVisible();
  });

  test('the home card and the stats screen have no accessibility violations', async ({ page }) => {
    await setClock(page, '2027-01-04T12:00:00');
    await page.goto('/#/');
    await expect(page.getByRole('region', { name: 'Daily puzzle' })).toContainText('#4');
    const home = await new AxeBuilder({ page }).analyze();

    await page.goto('/#/stats');
    await expect(page.getByRole('table', { name: /January 2027/ })).toBeVisible();
    const stats = await new AxeBuilder({ page }).analyze();

    expect(home.violations).toEqual([]);
    expect(stats.violations).toEqual([]);
  });
});

test.describe('sharing a daily result', () => {
  test.beforeEach(async ({ page, context }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'desktop-chromium',
      'clipboard permissions are granted for desktop Chromium only',
    );
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    // Headless browsers may offer the system share sheet; hide it so the clipboard path runs.
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
    });
  });

  test('Share result copies the spoiler-free text for the solved daily', async ({ page }) => {
    await setClock(page, '2027-01-04T12:00:00');
    await page.goto('/#/daily');
    await expect(page.locator('[data-piece-id="0"]')).toBeVisible();
    await solveDaily(page, '2027-01-04', false);

    await page.getByRole('button', { name: 'Share result' }).click();

    await expect(page.locator('[aria-live="polite"]')).toHaveText('Copied!');
    // The page behind the modal is inert, so the confirmation must also show inside the dialog.
    await expect(page.getByRole('dialog').getByRole('status')).toHaveText('Copied!');
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied).toMatch(
      /^Balloons #4 · Mon 4 Jan 2027\nEasy 6×6 🎈 \d+:\d{2}\x20\x20💡0\nWeek: 🎈⬜⬜⬜⬜⬜⬜\nhttps?:\/\/[^\n]+\/#\/daily$/,
    );
  });

  test('the bubble wrap theme shares its own glyphs', async ({ page }) => {
    await setClock(page, '2027-01-04T12:00:00');
    await page.goto('/#/settings');
    await page.getByLabel('Theme').selectOption('bubblewrap');
    await page.goto('/#/daily');
    await expect(page.locator('[data-piece-id="0"]')).toBeVisible();
    await solveDaily(page, '2027-01-04', false);

    await page.getByRole('button', { name: 'Share result' }).click();

    await expect(page.locator('[aria-live="polite"]')).toHaveText('Copied!');
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied).toMatch(
      /^Balloons #4 · Mon 4 Jan 2027\nEasy 6×6 🫧 \d+:\d{2}\x20\x20💡0\nWeek: 🫧⬜⬜⬜⬜⬜⬜\n/,
    );
    expect(copied).not.toMatch(/🎈/);
  });

  test('Share puzzle copies the daily link from the toolbar', async ({ page }) => {
    await setClock(page, '2027-01-04T12:00:00');
    await page.goto('/#/daily');
    await expect(page.locator('[data-piece-id="0"]')).toBeVisible();

    await page.getByRole('button', { name: 'Share puzzle' }).click();

    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied).toMatch(/#\/daily\/2027-01-04$/);
  });

  test('without a clipboard, the text is shown in a dialog to copy by hand', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
    });
    await setClock(page, '2027-01-04T12:00:00');
    await page.goto('/#/daily');
    await expect(page.locator('[data-piece-id="0"]')).toBeVisible();
    await solveDaily(page, '2027-01-04', false);

    await page.getByRole('button', { name: 'Share result' }).click();

    const dialog = page.getByRole('dialog', { name: 'Copy this text' });
    await expect(dialog).toBeVisible();
    const field = dialog.getByRole('textbox');
    await expect(field).toHaveAttribute('readonly', '');
    await expect(field).toHaveValue(/^Balloons #4 · Mon 4 Jan 2027\n/);
  });
});
