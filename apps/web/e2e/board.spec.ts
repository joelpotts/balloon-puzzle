import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const EXAMPLE5 = '#/p/AQUFEBEAGACANCFCNDIt';
/** A generated 12×12 medium board (56 pieces, seed `e2e-big-12`); only its size matters here. */
const BIG_12 = '#/p/AQwAgkgWJEEiUjEBwRYYEhIgYhQyAQJVgUVBBAQEeDNjRWVpM2dlFId4OQ';
/** A generated 10×10 medium board (seed `bp44-e2e-10`). */
const BIG_10 = '#/p/AQoEhUEYBAVGEDADEhQUQIACVMJBjIByNVdHNlhkNRaSAA';
/** WCAG 2.2 target size (2.5.8): no cell is ever smaller, on any board size. */
const MIN_CELL_PX = 24;
const PHONE = { width: 360, height: 640 };

const VIEWPORTS = [
  { name: '360x640', width: 360, height: 640 },
  { name: '1440x900', width: 1440, height: 900 },
];

async function hasHorizontalScroll(page: Page): Promise<boolean> {
  return page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
}

for (const viewport of VIEWPORTS) {
  test(`example board fits without horizontal scroll at ${viewport.name}`, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });

    await page.goto(`/${EXAMPLE5}`);

    await expect(page.getByRole('application', { name: /puzzle board/i })).toBeVisible();
    await expect(page.locator('button.piece-view')).toHaveCount(14);
    expect(await hasHorizontalScroll(page)).toBe(false);
  });

  // Baselines are drawn by one project only (desktop Chromium): system fonts and anti-aliasing
  // differ between engines, so comparing every project would make the suite flaky.
  test(`example board looks as expected at ${viewport.name}`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'baselines come from desktop-chromium');
    await page.setViewportSize({ width: viewport.width, height: viewport.height });

    await page.goto(`/${EXAMPLE5}`);
    await expect(page.locator('button.piece-view')).toHaveCount(14);

    await expect(page).toHaveScreenshot(`example5-${viewport.name}.png`, {
      animations: 'disabled',
      maxDiffPixelRatio: 0.02,
      // The timer text changes every second.
      mask: [page.locator('[role="timer"]')],
    });
  });
}

// The other two themes get the same two baselines (BP-36); the balloons ones are above.
for (const themeId of ['plain', 'bubblewrap']) {
  for (const viewport of VIEWPORTS) {
    test(`example board looks as expected in the ${themeId} theme at ${viewport.name}`, async ({
      page,
    }, testInfo) => {
      test.skip(
        testInfo.project.name !== 'desktop-chromium',
        'baselines come from desktop-chromium',
      );
      await page.addInitScript((id) => {
        localStorage.setItem(
          'bp:v1:settings',
          JSON.stringify({
            themeId: id,
            inputMode: 'tool',
            sound: false,
            reducedMotion: 'system',
            showTimer: true,
            showGrid: true,
            pieceOutlines: false,
            clueProgress: true,
            lastSize: 6,
            lastTier: 'easy',
          }),
        );
      }, themeId);
      await page.setViewportSize({ width: viewport.width, height: viewport.height });

      await page.goto(`/${EXAMPLE5}`);
      await expect(page.locator('button.piece-view')).toHaveCount(14);

      await expect(page).toHaveScreenshot(`example5-${themeId}-${viewport.name}.png`, {
        animations: 'disabled',
        maxDiffPixelRatio: 0.02,
        mask: [page.locator('[role="timer"]')],
      });
    });
  }
}

/** The smallest cell on the board: a 1×1 piece is one cell less its 2 px margins. */
async function smallestCellPx(page: Page): Promise<number> {
  const sizes = await page
    .locator('button.piece-view')
    .evaluateAll((buttons) =>
      buttons
        .map((button) => button.getBoundingClientRect())
        .map((rect) => Math.min(rect.width, rect.height)),
    );
  return Math.min(...sizes) + 4;
}

for (const [name, code] of [
  ['10x10', BIG_10],
  ['12x12', BIG_12],
] as const) {
  test(`a ${name} board at 360x640 keeps cells of at least 24 px and never scrolls sideways`, async ({
    page,
  }) => {
    await page.setViewportSize(PHONE);

    await page.goto(`/${code}`);

    const board = page.getByRole('application', { name: /puzzle board/i });
    await expect(board).toBeVisible();
    const box = await board.boundingBox();
    expect(box?.width).toBeLessThanOrEqual(PHONE.width);
    expect(await hasHorizontalScroll(page)).toBe(false);
    expect(await smallestCellPx(page)).toBeGreaterThanOrEqual(MIN_CELL_PX);
  });
}

/** The play controls, by role and name. */
function playControls(page: Page) {
  return [
    page.getByRole('radiogroup'),
    page.getByRole('button', { name: 'Undo' }),
    page.getByRole('button', { name: 'Redo' }),
    page.getByRole('button', { name: 'Reset' }),
    page.getByRole('button', { name: 'Check for mistakes' }),
    page.getByRole('button', { name: 'Hint', exact: true }),
  ];
}

/** Whether the board's card ends above the tool row, measured together so scrolling cannot skew it. */
async function boardEndsAboveControls(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const frame = document.querySelector('.board-frame')?.getBoundingClientRect();
    const tools = document.querySelector('[role="radiogroup"]')?.getBoundingClientRect();
    return frame !== undefined && tools !== undefined && frame.bottom <= tools.top;
  });
}

test('a 10x10 puzzle on a 360x640 phone scrolls a little but every control is reachable', async ({
  page,
}) => {
  await page.setViewportSize(PHONE);

  await page.goto(`/${BIG_10}`);

  await expect(page.getByRole('application', { name: /puzzle board/i })).toBeVisible();
  expect(await hasHorizontalScroll(page)).toBe(false);
  for (const control of playControls(page)) {
    await control.scrollIntoViewIfNeeded();
    await expect(control).toBeInViewport({ ratio: 1 });
  }
  expect(await boardEndsAboveControls(page)).toBe(true);
});

test('an 8x8 daily at 390x844 shows the whole board and every control without scrolling', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.install({ time: new Date('2026-12-10T12:00:00') });
  // The install reminder has its own tests; it would push the controls below the fold here.
  await page.addInitScript(() => {
    localStorage.setItem('bp:v1:intro-dismissed', 'true');
    localStorage.setItem('bp:v1:install-reminder-dismissed', 'true');
  });

  await page.goto('/#/');

  const board = page.getByRole('application', { name: /puzzle board/i });
  await expect(board).toBeVisible();
  await expect(page.locator('button.piece-view').first()).toBeVisible();
  await expect(board.locator('..')).toBeInViewport({ ratio: 1 });
  for (const control of playControls(page)) {
    await expect(control).toBeInViewport({ ratio: 1 });
  }
  expect(await boardEndsAboveControls(page)).toBe(true);
  expect(await hasHorizontalScroll(page)).toBe(false);
});

/** Every clue's target and tag, as boxes, against the clue box's content area (inside its border). */
async function clueBoxProblems(page: Page): Promise<string[]> {
  return page.locator('[role="img"][aria-label]').evaluateAll((clues) => {
    const problems: string[] = [];
    const slack = 0.5;
    for (const clue of clues) {
      const box =
        clue.querySelector('.clue-box')?.getBoundingClientRect() ?? clue.getBoundingClientRect();
      const border = parseFloat(
        getComputedStyle(clue.querySelector('.clue-box') ?? clue).borderTopWidth,
      );
      const inner = {
        left: box.left + border,
        right: box.right - border,
        top: box.top + border,
        bottom: box.bottom - border,
      };
      const parts = ['.clue-target', '.clue-badge'].map((selector) => {
        const element = clue.querySelector(selector);
        return element === null ? null : element.getBoundingClientRect();
      });
      const name = clue.getAttribute('aria-label') ?? '';
      for (const part of parts) {
        if (
          part === null ||
          part.left < inner.left - slack ||
          part.right > inner.right + slack ||
          part.top < inner.top - slack ||
          part.bottom > inner.bottom + slack
        ) {
          problems.push(`${name}: a part is outside the clue box`);
        }
      }
      const [target, tag] = parts;
      if (
        target !== undefined &&
        target !== null &&
        tag !== undefined &&
        tag !== null &&
        target.left < tag.right - slack &&
        tag.left < target.right - slack &&
        target.top < tag.bottom - slack &&
        tag.top < target.bottom - slack
      ) {
        problems.push(`${name}: target and tag overlap`);
      }
    }
    return problems;
  });
}

for (const [name, code] of [
  ['10x10', BIG_10],
  ['12x12', BIG_12],
] as const) {
  test(`every clue of a ${name} board at 360x640 shows its target and tag inside its box`, async ({
    page,
  }) => {
    await page.setViewportSize(PHONE);

    await page.goto(`/${code}`);

    await expect(page.getByRole('application', { name: /puzzle board/i })).toBeVisible();
    expect(await clueBoxProblems(page)).toEqual([]);
  });
}

test('clue numbers on a phone scale with the cells, not their minimum size', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(EXAMPLE5);

  const fontPx = await page
    .locator('.clue-target')
    .first()
    .evaluate((element) => Number.parseFloat(getComputedStyle(element).fontSize));

  // 5×5 at 390 px has cells of about 58 px, so the target is well above the 11 px floor.
  expect(fontPx).toBeGreaterThan(16);
});

test('an invalid code shows a friendly message with a link to the generator', async ({ page }) => {
  await page.goto('/#/p/AQUFEBEAGACANCFCNDIu');

  await expect(page.getByText("This puzzle code isn't valid")).toBeVisible();
  await page.getByRole('link', { name: 'Make a new puzzle' }).click();

  await expect(page).toHaveURL(/#\/new$/);
});
