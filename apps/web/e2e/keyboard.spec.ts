import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const EXAMPLE5 = '/#/p/AQVBUgQCkCIyEhERng';
/** Contrast WCAG 2.2 asks of a focus indicator against its surroundings. */
const MIN_FOCUS_CONTRAST = 3;
const MIN_FOCUS_RING_PX = 3;

/*
 * The example board, by piece id:
 *   0 0 1 2 2
 *   3 4 1 2 2
 *   3 5 5 6 7
 *   3 8 8 8 7
 *   9 8 8 8 7
 * Removing pieces 2, 4, 5, 8 and 9 solves it.
 */
const KEY = ' ';
const MAX_HEADER_TAB_STOPS = 12;

test.skip(({ isMobile }) => isMobile, 'Keyboard play is a desktop feature.');

async function focusedPieceId(page: Page): Promise<string | undefined> {
  return page.evaluate(() => document.activeElement?.getAttribute('data-piece-id') ?? undefined);
}

/** Presses a key and checks which piece has focus afterwards. */
async function moveTo(page: Page, key: string, expectedPieceId: string): Promise<void> {
  await page.keyboard.press(key);
  expect(await focusedPieceId(page)).toBe(expectedPieceId);
}

/** Tabs through the header until the board's tab stop has focus (it must be the first piece). */
async function tabIntoBoard(page: Page): Promise<void> {
  for (let presses = 0; presses < MAX_HEADER_TAB_STOPS; presses++) {
    await page.keyboard.press('Tab');
    if ((await focusedPieceId(page)) !== undefined) {
      return;
    }
  }
  throw new Error('Tab never reached the board');
}

async function liveText(page: Page): Promise<string> {
  const text = await page.locator('[aria-live="polite"]').textContent();
  return (text ?? '').trim();
}

/** Contrast ratio of two `rgb(r, g, b)` strings (WCAG relative luminance). */
function contrast(first: string, second: string): number {
  const luminance = (color: string): number => {
    const channels = (color.match(/\d+(\.\d+)?/g) ?? []).slice(0, 3).map(Number);
    const [red = 0, green = 0, blue = 0] = channels.map((value) => {
      const unit = value / 255;
      return unit <= 0.03928 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  };
  const [light, dark] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return ((light ?? 0) + 0.05) / ((dark ?? 0) + 0.05);
}

test.describe('keyboard play', () => {
  test('the example is solved with the keyboard alone', async ({ page }) => {
    await page.goto(EXAMPLE5);

    await tabIntoBoard(page);
    expect(await focusedPieceId(page)).toBe('0');
    await moveTo(page, 'ArrowRight', '1');
    await moveTo(page, 'ArrowRight', '2');
    await page.keyboard.press(KEY);
    await moveTo(page, 'ArrowLeft', '1');
    await moveTo(page, 'ArrowLeft', '0');
    await moveTo(page, 'ArrowDown', '4');
    await page.keyboard.press(KEY);
    await moveTo(page, 'ArrowDown', '5');
    await page.keyboard.press(KEY);
    await moveTo(page, 'ArrowDown', '8');
    await page.keyboard.press('Enter');
    await moveTo(page, 'ArrowLeft', '3');
    await moveTo(page, 'ArrowDown', '9');
    await page.keyboard.press(KEY);

    const dialog = page.getByRole('dialog', { name: /solved/i });
    await expect(dialog).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Solved!' })).toBeFocused();
  });

  test('the board is a single tab stop and Tab goes on to the clue list', async ({ page }) => {
    await page.goto(EXAMPLE5);

    await tabIntoBoard(page);
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Tab');

    await expect(page.getByRole('listitem').first()).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(page.locator('[data-piece-id="1"]')).toBeFocused();
  });

  test('a move is announced with the status of every line it touches', async ({ page }) => {
    await page.goto(EXAMPLE5);
    await tabIntoBoard(page);
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');

    await page.keyboard.press(KEY);

    // Either theme's wording (plain: remove/removed, balloons: pop/popped).
    expect(await liveText(page)).toMatch(
      /^(Removed|Popped)\. Row 1: satisfied\. Row 2: (remove|pop) 1 more\. Column 4: (remove|pop) 1 more\. Column 5: satisfied\.$/,
    );
  });

  test('undo and redo are announced', async ({ page }) => {
    await page.goto(EXAMPLE5);
    await tabIntoBoard(page);
    await page.keyboard.press(KEY);

    await page.keyboard.press('Control+z');
    expect(await liveText(page)).toMatch(/^Undone: row 1, column 1 undecided\./);
    await page.keyboard.press('Control+Shift+Z');

    expect(await liveText(page)).toMatch(/^Redone: row 1, column 1 (removed|popped)\./);
  });

  test('K marks a piece as kept and Backspace clears it', async ({ page }) => {
    await page.goto(EXAMPLE5);
    await tabIntoBoard(page);

    await page.keyboard.press('k');
    await expect(page.locator('[data-piece-id="0"]')).toHaveAccessibleName(/kept/);
    await page.keyboard.press('Backspace');

    await expect(page.locator('[data-piece-id="0"]')).toHaveAccessibleName(/undecided/);
  });

  test('R asks before clearing and ? shows the help, each closing with Escape', async ({
    page,
  }) => {
    await page.goto(EXAMPLE5);
    await tabIntoBoard(page);
    await page.keyboard.press(KEY);

    await page.keyboard.press('r');
    await expect(page.getByRole('dialog', { name: /clear all your moves/i })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.keyboard.press('?');

    await expect(page.getByRole('dialog', { name: /keyboard shortcuts/i })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('the focus ring is 3 px wide and has 3:1 contrast on the board and the piece', async ({
    page,
  }) => {
    await page.goto(EXAMPLE5);
    await tabIntoBoard(page);

    const colors = await page.evaluate(() => {
      const button = document.activeElement as HTMLElement;
      const style = getComputedStyle(button);
      const fill = button.querySelector('rect')?.getAttribute('fill') ?? '';
      const swatch = document.createElement('div');
      swatch.style.color = fill;
      document.body.appendChild(swatch);
      const pieceFill = getComputedStyle(swatch).color;
      swatch.remove();
      const board = button.closest('[role="application"]');
      return {
        ring: style.outlineColor,
        ringWidth: parseFloat(style.outlineWidth),
        board: board === null ? '' : getComputedStyle(board).backgroundColor,
        pieceFill,
      };
    });

    expect(colors.ringWidth).toBeGreaterThanOrEqual(MIN_FOCUS_RING_PX);
    expect(contrast(colors.ring, colors.board)).toBeGreaterThanOrEqual(MIN_FOCUS_CONTRAST);
    expect(contrast(colors.ring, colors.pieceFill)).toBeGreaterThanOrEqual(MIN_FOCUS_CONTRAST);
  });

  test('the play screen has no serious or critical accessibility violations', async ({ page }) => {
    await page.goto(EXAMPLE5);
    await tabIntoBoard(page);
    await page.keyboard.press(KEY);

    const results = await new AxeBuilder({ page }).analyze();

    const blocking = results.violations.filter(
      (violation) => violation.impact === 'serious' || violation.impact === 'critical',
    );
    expect(blocking.map((violation) => `${violation.id}: ${violation.help}`)).toEqual([]);
  });
});
