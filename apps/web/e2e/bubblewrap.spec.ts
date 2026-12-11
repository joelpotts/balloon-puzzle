import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

const EXAMPLE5 = '/#/p/AQUFEBEAGACANCFCNDIt';
/** Piece 2 is removable in the example; piece 0 takes focus for the keyboard hint. */
const PIECE_REMOVED = 2;
const PIECE_FOCUSED = 0;

function piece(page: Page, pieceId: number): Locator {
  return page.locator(`[data-piece-id="${pieceId}"]`);
}

/** Chooses the bubble wrap theme in Settings, the way a player would. */
async function chooseBubbleWrap(page: Page): Promise<void> {
  await page.goto('/#/settings');
  await page.getByRole('radio', { name: 'Bubble wrap' }).click();
  await expect(page.getByRole('radio', { name: 'Bubble wrap' })).toBeChecked();
}

/** Opens the example and waits until the worker has proven it unique (Hint switches on). */
async function openExample(page: Page): Promise<void> {
  await page.goto(EXAMPLE5);
  await expect(page.getByRole('button', { name: 'Hint' })).toBeEnabled();
}

test.describe('bubble wrap theme', () => {
  test('appears in Settings and uses its vocabulary on the play screen', async ({ page }) => {
    await chooseBubbleWrap(page);
    await openExample(page);

    await expect(piece(page, PIECE_FOCUSED)).toHaveAccessibleName(/^Bubble,/);
    await expect(piece(page, PIECE_FOCUSED)).not.toHaveAccessibleName(/balloon/i);

    await piece(page, PIECE_REMOVED).click();

    await expect(piece(page, PIECE_REMOVED)).toHaveAccessibleName(/pressed$/);
    const liveText = (await page.locator('[aria-live="polite"]').textContent()) ?? '';
    expect(liveText).toMatch(/Pressed/);
    expect(liveText).not.toMatch(/popped|balloon/i);
  });

  test('a keyboard hint says "press" and not "pop"', async ({ page }) => {
    await chooseBubbleWrap(page);
    await openExample(page);
    await piece(page, PIECE_FOCUSED).focus();

    await page.keyboard.press('h');

    const banner = page.getByRole('region', { name: 'Hint' });
    await expect(banner).toContainText(/press/i);
    await expect(banner).not.toContainText(/pop|balloon/i);
  });
});
