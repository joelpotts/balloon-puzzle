import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

const EXAMPLE5 = '/#/p/AQUFEBEAGACANCFCNDIt';
/** Piece ids of the example (lettered A..N in PLAN §3.3): J is 9, and B, H, M are 1, 7, 12. */
const PIECE_J = 9;
const COLUMN_3_KEPT_PIECES = [1, 7, 12];
/** B is part of the solution (kept), so removing it is a mistake. */
const PIECE_B = 1;

function piece(page: Page, pieceId: number): Locator {
  return page.locator(`[data-piece-id="${pieceId}"]`);
}

/** Opens the example and waits until the worker has proven it unique (Check and Hint switch on). */
async function openExample(page: Page): Promise<void> {
  await page.goto(EXAMPLE5);
  await expect(page.getByRole('button', { name: 'Hint' })).toBeEnabled();
}

test.describe('Hint', () => {
  test('explains row 4 first, then column 3, and one Undo reverts the three kept pieces', async ({
    page,
  }) => {
    await openExample(page);

    await page.getByRole('button', { name: 'Hint' }).click();

    const banner = page.getByRole('region', { name: 'Hint' });
    await expect(banner).toContainText(/row 4/i);
    await expect(page.getByRole('img', { name: /^Row 4:.*part of the hint$/ })).toBeVisible();
    await expect(piece(page, PIECE_J)).toHaveAccessibleName(/part of the hint/);

    await banner.getByRole('button', { name: 'Apply' }).click();
    await expect(piece(page, PIECE_J)).toHaveAccessibleName(/popped$/);

    await page.getByRole('button', { name: 'Hint' }).click();
    await expect(banner).toContainText(/column 3/i);
    await expect(page.getByRole('img', { name: /^Column 3:.*part of the hint$/ })).toBeVisible();
    await banner.getByRole('button', { name: 'Apply' }).click();
    for (const pieceId of COLUMN_3_KEPT_PIECES) {
      await expect(piece(page, pieceId)).toHaveAccessibleName(/kept$/);
    }

    await page.getByRole('button', { name: 'Undo' }).click();

    for (const pieceId of COLUMN_3_KEPT_PIECES) {
      await expect(piece(page, pieceId)).toHaveAccessibleName(/undecided$/);
    }
    await expect(piece(page, PIECE_J)).toHaveAccessibleName(/popped$/);
  });

  test('can be opened with H and used from the keyboard alone', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Keyboard play is a desktop feature.');
    await openExample(page);
    await piece(page, 0).focus();

    await page.keyboard.press('h');
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Apply' })).toBeFocused();
    await page.keyboard.press('Enter');

    await expect(piece(page, PIECE_J)).toHaveAccessibleName(/popped$/);
    await expect(piece(page, 0)).toBeFocused();
  });

  test('reports a mistake instead of a step, and Show me flags the piece', async ({ page }) => {
    await openExample(page);
    await piece(page, PIECE_B).click();

    await page.getByRole('button', { name: 'Hint' }).click();

    const banner = page.getByRole('region', { name: 'Hint' });
    await expect(banner).toContainText("There's a mistake on the board");
    await expect(banner.getByRole('button', { name: 'Apply' })).toHaveCount(0);
    await banner.getByRole('button', { name: 'Show me' }).click();
    await expect(piece(page, PIECE_B)).toHaveAccessibleName(/mistake$/);
  });
});

test.describe('Check', () => {
  test('marks a wrong piece, and says so when everything is right', async ({ page }) => {
    await openExample(page);
    await piece(page, PIECE_J).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(page.getByText('No mistakes so far', { exact: true })).toBeVisible();

    await piece(page, PIECE_B).click();
    await page.getByRole('button', { name: 'Check' }).click();

    await expect(piece(page, PIECE_B)).toHaveAccessibleName(/mistake$/);
    await expect(page.getByText('1 mistake found', { exact: true })).toBeVisible();
  });
});

test.describe('Timer', () => {
  test('counts up in the header while the game is open', async ({ page }) => {
    await page.clock.install();
    await openExample(page);
    const time = page.locator('[role="timer"]');
    await expect(time).toHaveText('0:00');

    await page.clock.runFor(5000);

    await expect(time).toHaveText('0:05');
  });
});
