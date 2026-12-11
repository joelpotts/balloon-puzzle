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

const SETTINGS_KEY = 'bp:v1:settings';

/** Stores settings with the given Reduce motion value before the app starts. */
async function startWithReducedMotionSetting(page: Page, reducedMotion: string): Promise<void> {
  await page.addInitScript(
    ({ key, value }) => {
      localStorage.setItem(
        key,
        JSON.stringify({
          themeId: 'balloons',
          inputMode: 'tool',
          sound: false,
          reducedMotion: value,
          showTimer: true,
          showGrid: true,
          pieceOutlines: false,
          clueProgress: true,
          lastSize: 6,
          lastTier: 'easy',
        }),
      );
    },
    { key: SETTINGS_KEY, value: reducedMotion },
  );
}

/** Adds an endless one-second spinner like the app's own loaders and reports how it would run. */
async function endlessAnimationAsPlayed(page: Page): Promise<{ duration: string; count: string }> {
  await page.addStyleTag({
    content:
      '@keyframes probe { to { transform: rotate(1turn); } } #probe { animation: probe 1s linear infinite; }',
  });
  return page.evaluate(() => {
    const probe = document.createElement('div');
    probe.id = 'probe';
    document.body.append(probe);
    const style = getComputedStyle(probe);
    return { duration: style.animationDuration, count: style.animationIterationCount };
  });
}

test.describe('Reduce motion setting', () => {
  test('"on" stops endless CSS animations without an operating-system preference', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await startWithReducedMotionSetting(page, 'on');
    await open(page, '/#/');

    const played = await endlessAnimationAsPlayed(page);

    expect(played.count).toBe('1');
  });

  test('"off" lets them run even when the operating system asks for less motion', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await startWithReducedMotionSetting(page, 'off');
    await open(page, '/#/');

    const played = await endlessAnimationAsPlayed(page);

    expect(played).toEqual({ duration: '1s', count: 'infinite' });
  });

  test('"system" follows the operating system', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await startWithReducedMotionSetting(page, 'system');
    await open(page, '/#/');

    const played = await endlessAnimationAsPlayed(page);

    expect(played.count).toBe('1');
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
