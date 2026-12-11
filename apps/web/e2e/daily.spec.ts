import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

import {
  DAILY_HEADING,
  expectedDaily,
  goldenCode,
  savedDailyCode,
} from './support/dailyExpectations';

// PLAN §7: the app generates each daily on the device. These tests fix the clock and compare
// what the app shows with what the engine makes in Node for the same date.
const MONDAY = '2027-01-04';
const TUESDAY = '2027-01-05';
const MONDAY_NUMBER = 29;
const EXAMPLE5_CODE = 'AQUFEBEAGACANCFCNDIt';

async function solveDaily(page: Page, date: string, hasTouch: boolean): Promise<void> {
  for (const pieceId of expectedDaily(date).removedPieces) {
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

async function openDailyBoard(page: Page, path: string): Promise<void> {
  await page.goto(path);
  await expect(page.locator('[data-piece-id="0"]')).toBeVisible();
}

/** Makes one move so the app saves the game, and waits for the share code in that save. */
async function readCodeAfterAMove(page: Page, date: string): Promise<string | undefined> {
  await page.locator('[data-piece-id="0"]').click();
  await expect.poll(() => savedDailyCode(page, date)).toBeDefined();
  return savedDailyCode(page, date);
}

test.describe('daily puzzle', () => {
  test('#/ shows the daily of today, generated on the device', async ({ page }) => {
    await setClock(page, `${MONDAY}T12:00:00`);
    await openDailyBoard(page, '/#/');

    await expect(page.getByRole('heading', { name: DAILY_HEADING })).toBeVisible();
    await expect(page.getByText(`Daily #${MONDAY_NUMBER}`).first()).toBeVisible();
    await expect(page.getByText(/^(Mon|Monday) 4 Jan$/)).toBeVisible();
    await expect(page.getByText('6×6 · Easy')).toBeVisible();
    await expect(page.getByText('0-day streak').first()).toBeVisible();
    expect(await readCodeAfterAMove(page, MONDAY)).toBe(goldenCode(MONDAY));
  });

  test('solving today records the result and the streak shows 1', async ({ page }, testInfo) => {
    await setClock(page, `${MONDAY}T12:00:00`);
    await openDailyBoard(page, '/#/');
    await solveDaily(page, MONDAY, Boolean(testInfo.project.use.hasTouch));

    const dialog = page.getByRole('dialog', { name: /solved/i });
    await expect(dialog).toContainText('1-day streak');
    await expect(dialog).toContainText('Daily #29 · Mon 4 Jan · 6×6 · Easy');
    const week = dialog.getByRole('list', { name: 'This week' });
    await expect(week.getByRole('listitem')).toHaveCount(7);
    await expect(week.getByRole('listitem').first()).toHaveAccessibleName('Monday, today: solved');
    await expect(week.getByRole('listitem').last()).toHaveAccessibleName('Sunday: not yet');
    await expect(dialog.getByRole('button', { name: "Today's daily" })).toHaveCount(0);
    await dialog.getByRole('button', { name: 'Look at the solved board' }).click();

    await expect(page.getByText(/^Solved in \d+:\d{2} · 1-day streak$/)).toBeVisible();
    await expect(
      page.locator('.play-chips, .play-title').getByText('1-day streak').first(),
    ).toBeVisible();
  });

  test('reloading a solved daily shows the solved bar and no win sheet', async ({
    page,
  }, testInfo) => {
    await setClock(page, `${MONDAY}T12:00:00`);
    await openDailyBoard(page, '/#/');
    await solveDaily(page, MONDAY, Boolean(testInfo.project.use.hasTouch));

    await page.reload();

    await expect(page.getByText(/^Solved in \d+:\d{2} · 1-day streak$/)).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test("an archive daily offers Today's daily in its win sheet", async ({ page }, testInfo) => {
    await setClock(page, `${TUESDAY}T12:00:00`);
    await openDailyBoard(page, `/#/daily/${MONDAY}`);
    await solveDaily(page, MONDAY, Boolean(testInfo.project.use.hasTouch));

    const dialog = page.getByRole('dialog', { name: /solved/i });
    await expect(dialog.getByRole('button', { name: "Today's daily" })).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Share result' })).toBeVisible();
  });

  test('the next day shows the next daily and keeps the streak', async ({ page }, testInfo) => {
    await setClock(page, `${MONDAY}T12:00:00`);
    await openDailyBoard(page, '/#/');
    await solveDaily(page, MONDAY, Boolean(testInfo.project.use.hasTouch));
    await page.getByRole('button', { name: 'Look at the solved board' }).click();
    await expect(page.getByText(`Daily #${MONDAY_NUMBER}`).first()).toBeVisible();

    await page.clock.fastForward('24:00:00');

    await expect(page.getByText(`Daily #${MONDAY_NUMBER + 1}`).first()).toBeVisible();
    await expect(page.getByText(/^(Tue|Tuesday) 5 Jan$/)).toBeVisible();
    await expect(page.getByText('1-day streak').first()).toBeVisible();
    await expect(page.locator('[data-piece-id="0"]')).toBeVisible();
    const tuesdayCode = await readCodeAfterAMove(page, TUESDAY);
    expect(tuesdayCode).toBe(expectedDaily(TUESDAY).code);
    expect(tuesdayCode).not.toBe(expectedDaily(MONDAY).code);
  });

  test('an archive solve is recorded but does not count for the streak', async ({
    page,
  }, testInfo) => {
    await setClock(page, `${MONDAY}T12:00:00`);
    await openDailyBoard(page, '/#/daily/2027-01-02');
    await solveDaily(page, '2027-01-02', Boolean(testInfo.project.use.hasTouch));

    await page.goto('/#/stats');

    await expect(page.getByText('Dailies solved')).toBeVisible();
    await expect(
      page.locator('.stat-tile', { hasText: 'Dailies solved' }).locator('dd'),
    ).toHaveText('1');
    await expect(page.locator('.streak-card__value')).toHaveText('0 days');
    await expect(
      page.getByRole('link', { name: 'Saturday 2 January: solved later' }),
    ).toBeVisible();
  });

  test('#/daily, a future date and a date before the first daily all lead to #/', async ({
    page,
  }) => {
    await setClock(page, `${MONDAY}T12:00:00`);

    for (const path of ['/#/daily', '/#/daily/2027-01-06', '/#/daily/2026-12-06']) {
      await openDailyBoard(page, path);
      await expect(page).toHaveURL(/#\/$/);
      await expect(page.getByText(`Daily #${MONDAY_NUMBER}`).first()).toBeVisible();
    }
  });

  test('a daily saved under one puzzle code resumes that code', async ({ page }) => {
    await setClock(page, `${MONDAY}T12:00:00`);
    await page.goto('/#/new');
    // A save from an earlier generator version: the example puzzle, one piece already removed.
    await page.evaluate((code) => {
      localStorage.setItem(
        'bp:v1:game:daily-2027-01-04',
        JSON.stringify({
          marks: '10000000000000',
          history: { past: [[{ piece: 0, from: 0, to: 1 }]], future: [] },
          elapsedMs: 5000,
          hintsUsed: 0,
          checksUsed: 0,
          savedAt: 1,
          code,
        }),
      );
    }, EXAMPLE5_CODE);

    await openDailyBoard(page, '/#/');

    await expect(page.locator('[data-piece-id="13"]')).toBeVisible();
    await expect(page.locator('[data-piece-id="14"]')).toHaveCount(0);
    await expect(page.locator('[data-piece-id="0"]')).toHaveAttribute('aria-label', /popped/);
    expect(expectedDaily(MONDAY).code).not.toBe(EXAMPLE5_CODE);
  });

  test('the daily page and the stats screen have no accessibility violations', async ({ page }) => {
    await setClock(page, `${MONDAY}T12:00:00`);
    await openDailyBoard(page, '/#/');
    const daily = await new AxeBuilder({ page }).analyze();

    await page.goto('/#/stats');
    await expect(page.getByRole('heading', { name: 'January 2027' })).toBeVisible();
    const stats = await new AxeBuilder({ page }).analyze();

    expect(daily.violations).toEqual([]);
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
    await setClock(page, `${MONDAY}T12:00:00`);
    await openDailyBoard(page, '/#/');
    await solveDaily(page, MONDAY, false);

    await page.getByRole('dialog').getByRole('button', { name: 'Share result' }).click();

    await expect(page.locator('[aria-live="polite"]')).toHaveText('Copied!');
    // The page behind the modal is inert, so the confirmation must also show inside the dialog.
    await expect(page.getByRole('dialog').getByRole('status')).toHaveText('Copied!');
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied).toMatch(
      /^Balloons #29 · Mon 4 Jan 2027\nEasy 6×6 🎈 \d+:\d{2}\x20\x20💡0\nWeek: 🎈⬜⬜⬜⬜⬜⬜\nhttps?:\/\/[^\n]+\/#\/daily$/,
    );
  });

  test('the bubble wrap theme shares its own glyphs', async ({ page }) => {
    await setClock(page, `${MONDAY}T12:00:00`);
    await page.goto('/#/settings');
    await page.getByRole('radio', { name: 'Bubble wrap' }).click();
    await openDailyBoard(page, '/#/');
    await solveDaily(page, MONDAY, false);

    await page.getByRole('dialog').getByRole('button', { name: 'Share result' }).click();

    await expect(page.locator('[aria-live="polite"]')).toHaveText('Copied!');
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied).toMatch(
      /^Balloons #29 · Mon 4 Jan 2027\nEasy 6×6 🫧 \d+:\d{2}\x20\x20💡0\nWeek: 🫧⬜⬜⬜⬜⬜⬜\n/,
    );
    expect(copied).not.toMatch(/🎈/);
  });

  test('Share puzzle copies the daily link from the header', async ({ page }) => {
    await setClock(page, `${MONDAY}T12:00:00`);
    await openDailyBoard(page, '/#/');

    await page.getByRole('button', { name: 'Share puzzle' }).click();

    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied).toMatch(/#\/daily\/2027-01-04$/);
  });

  test('without a clipboard, the text is shown in a dialog to copy by hand', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
    });
    await setClock(page, `${MONDAY}T12:00:00`);
    await openDailyBoard(page, '/#/');
    await solveDaily(page, MONDAY, false);

    await page.getByRole('dialog').getByRole('button', { name: 'Share result' }).click();

    const dialog = page.getByRole('dialog', { name: 'Copy this text' });
    await expect(dialog).toBeVisible();
    const field = dialog.getByRole('textbox');
    await expect(field).toHaveAttribute('readonly', '');
    await expect(field).toHaveValue(/^Balloons #29 · Mon 4 Jan 2027\n/);
  });
});
