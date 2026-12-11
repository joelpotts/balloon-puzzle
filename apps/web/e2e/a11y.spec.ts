import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

// BP-36: the accessibility checks that cut across screens. Per-screen scans live next to the
// feature they cover (daily, help, settings, play…); this file adds the states and the layout
// rules nobody owns: New puzzle, the win sheet, an open hint, reflow at 320 px and target size.

const EXAMPLE5 = '/#/p/AQUFEBEAGACANCFCNDIt';
/** Pieces to remove to solve the example: A D F G I J L (solution keep = 01101001001011). */
const WINNING_PIECES = [0, 3, 5, 6, 8, 9, 11];
const ROUTES = ['/#/', '/#/new', EXAMPLE5, '/#/help', '/#/stats', '/#/settings'];
const REFLOW_VIEWPORT = { width: 320, height: 568 };
const PHONE_VIEWPORT = { width: 360, height: 640 };
const MIN_TARGET_PX = 24;
const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function scanForViolations(page: Page): Promise<string[]> {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  return results.violations.map((violation) => `${violation.impact}: ${violation.id}`);
}

/** Opens a route and waits for the app to render something on it. */
async function open(page: Page, route: string): Promise<void> {
  await page.goto(route);
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
}

test.describe('axe on states no other spec scans', () => {
  test('New puzzle has no violations', async ({ page }) => {
    await open(page, '/#/new');

    expect(await scanForViolations(page)).toEqual([]);
  });

  test('the win sheet has no violations', async ({ page }) => {
    await page.goto(EXAMPLE5);
    for (const pieceId of WINNING_PIECES) {
      await page.locator(`[data-piece-id="${pieceId}"]`).click();
    }
    await expect(page.getByRole('dialog', { name: /solved/i })).toBeVisible();

    expect(await scanForViolations(page)).toEqual([]);
  });

  test('an open hint has no violations', async ({ page }) => {
    await page.goto(EXAMPLE5);
    await expect(page.getByRole('button', { name: 'Hint' })).toBeEnabled();
    await page.getByRole('button', { name: 'Hint' }).click();
    await expect(page.getByRole('region', { name: 'Hint' })).toBeVisible();

    expect(await scanForViolations(page)).toEqual([]);
  });
});

test.describe('reflow and target size', () => {
  for (const route of ROUTES) {
    test(`${route} does not scroll sideways at 320 px wide`, async ({ page }) => {
      await page.setViewportSize(REFLOW_VIEWPORT);
      await open(page, route);

      const overflowPx = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );

      expect(overflowPx).toBeLessThanOrEqual(0);
    });

    test(`${route} has no control under 24 by 24 px at 360 px wide`, async ({ page }) => {
      await page.setViewportSize(PHONE_VIEWPORT);
      await open(page, route);

      const tooSmall = await page.evaluate((minPx) => {
        const controls = document.querySelectorAll(
          'a[href], button, input, select, textarea, [role="switch"], [role="radio"]',
        );
        const found: string[] = [];
        for (const control of controls) {
          const box = control.getBoundingClientRect();
          const isHidden = box.width === 0 || box.height === 0;
          // WCAG 2.5.8 exempts links inside a sentence ("inline"): the credits.
          const isInlineLink =
            control.tagName === 'A' && getComputedStyle(control).display === 'inline';
          if (!isHidden && !isInlineLink && (box.width < minPx || box.height < minPx)) {
            const name = control.getAttribute('aria-label') ?? control.textContent ?? '';
            found.push(`${name.trim().slice(0, 30)} ${box.width}x${box.height}`);
          }
        }
        return found;
      }, MIN_TARGET_PX);

      expect(tooSmall).toEqual([]);
    });
  }
});
