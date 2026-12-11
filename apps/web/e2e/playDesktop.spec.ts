import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

// BP-50: from 1024 px the play screen has two columns; below that it is the phone layout.
const EXAMPLE5 = '/#/p/AQUFEBEAGACANCFCNDIt';
const THURSDAY = '2026-12-10';
const DESKTOP = { width: 1280, height: 820 };
const JUST_UNDER_DESKTOP = { width: 1023, height: 768 };
const MAX_TAB_STOPS = 20;

test.skip(({ isMobile }) => isMobile, 'The desktop layout needs a desktop browser.');

async function openDaily(page: Page): Promise<void> {
  // Marks the app as used, so the "New here?" card stays out of the screenshot.
  await page.addInitScript(() => {
    localStorage.setItem('bp:schema', '0');
  });
  await page.clock.install({ time: new Date(`${THURSDAY}T12:00:00`) });
  await page.goto('/#/');
  await expect(page.getByRole('application', { name: /puzzle board/i })).toBeVisible();
}

async function focusedPieceId(page: Page): Promise<string | undefined> {
  return page.evaluate(() => document.activeElement?.getAttribute('data-piece-id') ?? undefined);
}

async function tabIntoBoard(page: Page): Promise<void> {
  for (let presses = 0; presses < MAX_TAB_STOPS; presses++) {
    await page.keyboard.press('Tab');
    if ((await focusedPieceId(page)) !== undefined) {
      return;
    }
  }
  throw new Error('Tab never reached the board');
}

test.describe('play screen on desktop', () => {
  test('at 1280×820 the board is on the left and the controls are on the right', async ({
    page,
  }, testInfo) => {
    await page.setViewportSize(DESKTOP);
    await openDaily(page);

    const board = await page.getByRole('application', { name: /puzzle board/i }).boundingBox();
    const heading = await page.getByRole('heading', { level: 1 }).boundingBox();
    const hint = await page.getByRole('button', { name: 'Hint' }).boundingBox();
    expect(board).not.toBeNull();
    expect(heading).not.toBeNull();
    expect(hint).not.toBeNull();
    expect((board?.x ?? 0) + (board?.width ?? 0)).toBeLessThan(heading?.x ?? 0);
    expect(hint?.x ?? 0).toBeGreaterThan((board?.x ?? 0) + (board?.width ?? 0));
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Thursday 10 Dec');
    await expect(page.getByText('All clues as text')).toBeVisible();
    await expect(page.getByRole('list', { name: 'Rows' })).toBeVisible();
    await expect(page.getByRole('list', { name: 'Columns' })).toBeVisible();
    await expect(page.getByRole('link', { name: /Keyboard shortcuts/ })).toHaveAttribute(
      'href',
      '#/help#keys',
    );
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      ),
    ).toBe(false);

    // Baselines are drawn by one project only: fonts and anti-aliasing differ between engines.
    test.skip(testInfo.project.name !== 'desktop-chromium', 'baselines come from desktop-chromium');
    await expect(page).toHaveScreenshot('play-desktop-1280x820.png', {
      animations: 'disabled',
      maxDiffPixelRatio: 0.02,
      mask: [page.locator('[role="timer"]')],
    });
  });

  test('at 1023 px it falls back to the phone layout', async ({ page }, testInfo) => {
    await page.setViewportSize(JUST_UNDER_DESKTOP);
    await openDaily(page);

    await expect(page.getByRole('list', { name: 'Rows' })).toHaveCount(0);
    await expect(page.locator('details.clue-details')).not.toHaveAttribute('open', '');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Thu 10 Dec');
    await expect(page.getByRole('button', { name: 'Keyboard shortcuts' })).toBeHidden();

    test.skip(testInfo.project.name !== 'desktop-chromium', 'baselines come from desktop-chromium');
    await expect(page).toHaveScreenshot('play-phone-layout-1023x768.png', {
      animations: 'disabled',
      maxDiffPixelRatio: 0.02,
      mask: [page.locator('[role="timer"]')],
    });
  });

  test('the example is solved with the keyboard alone, and the status card follows focus', async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    await page.goto(EXAMPLE5);
    const card = page.locator('.status-card-slot');
    await expect(card).toHaveAttribute('aria-hidden', 'true');

    await tabIntoBoard(page);
    await expect(card).toContainText('Focused: ');
    await page.keyboard.press('ArrowRight');
    await expect(card).toContainText(/Focused: .*undecided/);

    // The same path as keyboard.spec.ts: remove pieces 0, 3, 5, 8, 6, 9 and 11.
    await page.keyboard.press('ArrowLeft');
    expect(await focusedPieceId(page)).toBe('0');
    await page.keyboard.press(' ');
    for (const [key, expected, act] of [
      ['ArrowRight', '1', false],
      ['ArrowRight', '2', false],
      ['ArrowRight', '3', true],
      ['ArrowDown', '5', true],
      ['ArrowLeft', '2', false],
      ['ArrowDown', '8', true],
      ['ArrowLeft', '7', false],
      ['ArrowLeft', '6', true],
      ['ArrowDown', '9', true],
      ['ArrowDown', '12', false],
      ['ArrowLeft', '11', true],
    ] as const) {
      await page.keyboard.press(key);
      expect(await focusedPieceId(page)).toBe(expected);
      if (act) {
        await page.keyboard.press(' ');
      }
    }

    await expect(page.getByRole('heading', { name: 'Solved!' })).toBeFocused();
  });

  test('the hint is a card in the right column, and Escape returns focus to the board', async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    await page.goto(EXAMPLE5);
    await expect(page.getByRole('button', { name: 'Hint' })).toBeEnabled();

    await page.getByRole('button', { name: 'Hint' }).click();

    const card = page.getByRole('region', { name: 'Hint' });
    await expect(card).toBeVisible();
    await expect(card.getByRole('button', { name: 'Pop it for me' })).toBeFocused();
    const cardBox = await card.boundingBox();
    const board = await page.getByRole('application', { name: /puzzle board/i }).boundingBox();
    expect(cardBox?.x ?? 0).toBeGreaterThan((board?.x ?? 0) + (board?.width ?? 0));
    expect(cardBox?.y ?? 0).toBeLessThan(DESKTOP.height);

    await page.keyboard.press('Escape');

    await expect(card).toHaveCount(0);
    expect(await focusedPieceId(page)).toBeDefined();
  });

  test('has no serious accessibility violations, with the hint card open', async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await page.goto(EXAMPLE5);
    await expect(page.getByRole('button', { name: 'Hint' })).toBeEnabled();
    await page.getByRole('button', { name: 'Hint' }).click();
    await expect(page.getByRole('region', { name: 'Hint' })).toBeVisible();

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag22aa'])
      .analyze();

    const serious = results.violations.filter(
      (violation) => violation.impact === 'serious' || violation.impact === 'critical',
    );
    expect(serious.map((violation) => `${violation.id}: ${violation.help}`)).toEqual([]);
  });
});
