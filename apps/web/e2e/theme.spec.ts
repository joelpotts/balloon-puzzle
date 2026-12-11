import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const EXAMPLE5 = '/#/p/AQUFEBEAGACANCFCNDIt';
/**
 * The board baselines are drawn in the phone layout (under 1024 px wide, at the height they were
 * first drawn at), so the two-column desktop layout of BP-50 does not change them.
 */
const BASELINE_VIEWPORT = { width: 1000, height: 900 };
/** Pieces to remove to solve the example: A D F G I J L (solution keep = 01101001001011). */
const WINNING_PIECES = [0, 3, 5, 6, 8, 9, 11];
const MAX_REDUCED_MOTION_MS = 150;
const BURST_MS = 450;

/** Removes one piece with a click, as a player with a mouse would. */
async function removePiece(page: Page, pieceId: number): Promise<void> {
  await page.locator(`[data-piece-id="${pieceId}"]`).click();
}

/**
 * Longest running time (ms, including delay) of every CSS animation or transition on the page,
 * measured two frames after `action` runs inside the page, so nothing has had time to finish.
 */
async function longestAnimationAfterRemoving(page: Page, pieceId: number): Promise<number[]> {
  return page.evaluate(async (id) => {
    const button = document.querySelector<HTMLElement>(`[data-piece-id="${id}"]`);
    button?.click();
    const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));
    await nextFrame();
    await nextFrame();
    return document.getAnimations().map((animation) => {
      const timing = animation.effect?.getComputedTiming();
      return Number(timing?.endTime ?? 0);
    });
  }, pieceId);
}

test.describe('balloons theme', () => {
  test('a piece bursts over 450 ms with normal motion', async ({ page }) => {
    await page.goto(EXAMPLE5);
    await expect(page.locator('button.piece-view')).toHaveCount(14);

    const endTimes = await longestAnimationAfterRemoving(page, 2);

    expect(Math.max(...endTimes)).toBe(BURST_MS);
  });

  test('with reduced motion nothing animates for more than 150 ms', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(EXAMPLE5);
    await expect(page.locator('button.piece-view')).toHaveCount(14);

    const afterRemoving = await longestAnimationAfterRemoving(page, 2);
    await page.waitForTimeout(200);
    const afterUndo = await page.evaluate(async () => {
      document.querySelector<HTMLElement>('button[aria-label="Undo"]')?.click();
      await new Promise((resolve) => requestAnimationFrame(resolve));
      return document
        .getAnimations()
        .map((animation) => Number(animation.effect?.getComputedTiming().endTime ?? 0));
    });

    for (const endTime of [...afterRemoving, ...afterUndo]) {
      expect(endTime).toBeLessThanOrEqual(MAX_REDUCED_MOTION_MS);
    }
  });

  test('with reduced motion the win shows no confetti', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(EXAMPLE5);

    for (const pieceId of WINNING_PIECES) {
      await removePiece(page, pieceId);
    }

    await expect(page.getByRole('dialog', { name: /solved/i })).toBeVisible();
    await expect(page.locator('.confetti')).toHaveCount(0);
  });

  test('the win shows confetti with normal motion', async ({ page }) => {
    await page.goto(EXAMPLE5);

    for (const pieceId of WINNING_PIECES) {
      await removePiece(page, pieceId);
    }

    await expect(page.getByRole('dialog', { name: /solved/i })).toBeVisible();
    await expect(page.locator('.confetti-piece')).toHaveCount(14);
  });

  test('a board with all three states has no serious accessibility violations', async ({
    page,
  }) => {
    await page.goto(EXAMPLE5);
    await removePiece(page, 2);
    await page.locator('[data-piece-id="0"]').click({ button: 'right' });

    const results = await new AxeBuilder({ page }).analyze();

    const serious = results.violations.filter(
      (violation) => violation.impact === 'serious' || violation.impact === 'critical',
    );
    expect(serious).toEqual([]);
  });

  test('undecided, removed and kept pieces differ in grayscale', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'baselines come from desktop-chromium');
    await page.setViewportSize(BASELINE_VIEWPORT);
    await page.goto(EXAMPLE5);
    await removePiece(page, 2);
    await page.locator('[data-piece-id="0"]').click({ button: 'right' });
    await page.mouse.move(0, 0);
    await page.addStyleTag({ content: 'html { filter: grayscale(1); }' });

    await expect(page.getByRole('application', { name: /puzzle board/i })).toHaveScreenshot(
      'states-grayscale.png',
      { animations: 'disabled', maxDiffPixelRatio: 0.02 },
    );
  });
});

const THEME_IDS = ['balloons', 'bubblewrap', 'plain'] as const;
const GRAYSCALE_OPTIONS = { animations: 'disabled', maxDiffPixelRatio: 0.02 } as const;

/** Baselines are drawn by desktop Chromium only: other engines anti-alias differently. */
function skipUnlessBaselineProject(projectName: string): void {
  test.skip(projectName !== 'desktop-chromium', 'baselines come from desktop-chromium');
}

/** Opens the example in a theme, at the desktop size the baselines are drawn at. */
async function openExampleInTheme(page: Page, themeId: string): Promise<void> {
  await page.setViewportSize(BASELINE_VIEWPORT);
  await page.addInitScript((id) => {
    const settings = {
      themeId: id,
      inputMode: 'tool',
      sound: false,
      reducedMotion: 'on',
      showTimer: false,
      lastSize: 6,
      lastTier: 'easy',
    };
    localStorage.setItem('bp:v1:settings', JSON.stringify(settings));
  }, themeId);
  await page.goto(EXAMPLE5);
  await expect(page.getByRole('button', { name: 'Hint' })).toBeEnabled();
}

async function screenshotInGrayscale(page: Page, name: string): Promise<void> {
  await page.mouse.move(0, 0);
  await page.addStyleTag({ content: 'html { filter: grayscale(1); }' });
  await expect(page.getByRole('application', { name: /puzzle board/i })).toHaveScreenshot(
    name,
    GRAYSCALE_OPTIONS,
  );
}

for (const themeId of THEME_IDS) {
  test.describe(`${themeId} piece states in grayscale`, () => {
    test('undecided, kept, removed, mistake and focus read without colour', async ({
      page,
    }, testInfo) => {
      skipUnlessBaselineProject(testInfo.project.name);
      await openExampleInTheme(page, themeId);
      // Piece 3 is rightly removed and piece 1 rightly kept; piece 2 is wrongly removed.
      await removePiece(page, 3);
      await page.locator('[data-piece-id="1"]').click({ button: 'right' });
      await removePiece(page, 2);
      await page.getByRole('button', { name: 'Check' }).click();
      await page.locator('[data-piece-id="4"]').focus();
      await page.keyboard.press('ArrowRight');

      await screenshotInGrayscale(page, `states-all-${themeId}.png`);
    });

    test('a hint draws its band, target ring and involved outlines without colour', async ({
      page,
    }, testInfo) => {
      skipUnlessBaselineProject(testInfo.project.name);
      await openExampleInTheme(page, themeId);
      await page.getByRole('button', { name: 'Hint' }).click();
      await expect(page.getByRole('region', { name: 'Hint' })).toBeVisible();

      await screenshotInGrayscale(page, `hint-${themeId}.png`);
    });
  });
}
