import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const EXAMPLE5 = '/#/p/AQUFEBEAGACANCFCNDIt';

/** Turns "Clue progress" off in Settings, then opens the example puzzle. */
async function playWithoutClueProgress(page: Page): Promise<void> {
  await page.goto('/#/settings');
  const toggle = page.getByRole('switch', { name: 'Clue progress' });
  await expect(toggle).toBeChecked();
  await toggle.click();
  await expect(toggle).not.toBeChecked();
  await page.goto(EXAMPLE5);
  await expect(page.locator('button.piece-view').first()).toBeVisible();
}

test.describe('clue progress off', () => {
  test('the setting survives a reload and the Board preview follows it', async ({ page }) => {
    await page.goto('/#/settings');
    const preview = page.locator('.board-preview');
    await expect(preview.locator('.clue-badge').first()).toBeVisible();

    await page.getByRole('switch', { name: 'Clue progress' }).click();

    await expect(preview.locator('.clue-badge')).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole('switch', { name: 'Clue progress' })).not.toBeChecked();
  });

  test('clues show only their number and can be ticked, and ticks survive a reload', async ({
    page,
  }) => {
    await playWithoutClueProgress(page);

    const clue = page.getByRole('button', { name: 'Row 1: needs 3 squares' });
    await expect(clue).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('.clue-badge')).toHaveCount(0);

    await clue.click();

    const ticked = page.getByRole('button', { name: 'Row 1: needs 3 squares, ticked' });
    await expect(ticked).toHaveAttribute('aria-pressed', 'true');
    await expect(ticked).toContainText('✓');

    await page.reload();

    await expect(ticked).toBeVisible();

    await ticked.click();

    await expect(page.getByRole('button', { name: 'Row 1: needs 3 squares' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  test('a move is announced without line statuses', async ({ page }) => {
    await playWithoutClueProgress(page);

    await page.locator('[data-piece-id="0"]').click();

    await expect(page.getByText('Popped.', { exact: true }).first()).toBeAttached();
    await expect(page.getByText(/Row \d: (satisfied|.*too many)/)).toHaveCount(0);
  });

  test('clues work from the keyboard as one tab stop after the pieces', async ({ page }) => {
    await playWithoutClueProgress(page);
    const clueButtons = page.locator('button[data-line-id]');
    await expect(clueButtons).toHaveCount(10);

    await page.locator('[data-piece-id="13"]').focus();
    await page.keyboard.press('Tab');

    const first = clueButtons.nth(0);
    await expect(first).toBeFocused();
    await page.keyboard.press('Space');
    await expect(first).toHaveAttribute('aria-pressed', 'true');

    await page.keyboard.press('ArrowRight');
    const second = clueButtons.nth(1);
    await expect(second).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(second).toHaveAttribute('aria-pressed', 'true');

    await page.keyboard.press('End');
    await expect(clueButtons.nth(9)).toBeFocused();
    await page.keyboard.press('Home');
    await expect(first).toBeFocused();

    await page.keyboard.press('Tab');
    await expect(clueButtons.locator(':focus')).toHaveCount(0);
  });

  test('has no accessibility violations on the play screen or in Settings', async ({ page }) => {
    await playWithoutClueProgress(page);
    await page.getByRole('button', { name: 'Row 3: needs 2 squares' }).click();
    const playResults = await new AxeBuilder({ page }).analyze();

    await page.goto('/#/settings');
    await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible();
    const settingsResults = await new AxeBuilder({ page }).analyze();

    expect(playResults.violations).toEqual([]);
    expect(settingsResults.violations).toEqual([]);
  });
});
