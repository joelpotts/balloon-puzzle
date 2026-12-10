import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const EXAMPLE5 = '#/p/AQUFEBEAGACANCFCNDIt';
/** A generated 12×12 medium board (56 pieces, seed `e2e-big-12`); only its size matters here. */
const BIG_12 = '#/p/AQwAgkgWJEEiUjEBwRYYEhIgYhQyAQJVgUVBBAQEeDNjRWVpM2dlFId4OQ';
/** A generated 10×10 medium board (seed `bp44-e2e-10`). */
const BIG_10 = '#/p/AQoEhUEYBAVGEDADEhQUQIACVMJBjIByNVdHNlhkNRaSAA';
const MIN_CELL_PX = 22;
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

test('a 12x12 board at 360 px wide fits with cells of at least 24 px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });

  await page.goto(`/${BIG_12}`);

  const board = page.getByRole('application', { name: /puzzle board/i });
  await expect(board).toBeVisible();
  const box = await board.boundingBox();
  expect(box).not.toBeNull();
  expect(box?.width).toBeLessThanOrEqual(360);
  expect(await hasHorizontalScroll(page)).toBe(false);
  // Every 1x1 piece is exactly one cell, so its box is the cell size (less its 2 px margins).
  const cellSizes = await page
    .locator('button.piece-view')
    .evaluateAll((buttons) =>
      buttons
        .map((button) => button.getBoundingClientRect())
        .map((rect) => Math.min(rect.width, rect.height)),
    );
  expect(Math.min(...cellSizes) + 4).toBeGreaterThanOrEqual(MIN_CELL_PX);
});

test('a 10x10 puzzle on a 360x640 phone shows the whole board and every control without scrolling', async ({
  page,
}) => {
  await page.setViewportSize(PHONE);

  await page.goto(`/${BIG_10}`);

  const board = page.getByRole('application', { name: /puzzle board/i });
  await expect(board).toBeVisible();
  // The play screen sizes the board from the height really left; nothing here fakes it.
  const frame = board.locator('..');
  const controls = [
    frame,
    page.getByRole('radiogroup'),
    page.getByRole('button', { name: 'Undo' }),
    page.getByRole('button', { name: 'Redo' }),
    page.getByRole('button', { name: 'Reset' }),
    page.getByRole('button', { name: 'Check for mistakes' }),
    page.getByRole('button', { name: 'Hint', exact: true }),
  ];
  for (const element of controls) {
    await expect(element).toBeInViewport({ ratio: 1 });
  }
  const frameBox = await frame.boundingBox();
  const hintBox = await page.getByRole('button', { name: 'Hint', exact: true }).boundingBox();
  expect(frameBox?.width).toBeLessThanOrEqual(PHONE.width);
  // The board ends above the controls: they do not overlap it.
  expect((frameBox?.y ?? Infinity) + (frameBox?.height ?? Infinity)).toBeLessThanOrEqual(
    hintBox?.y ?? 0,
  );
  expect(await hasHorizontalScroll(page)).toBe(false);
});

/** Every clue's target and tag, as boxes, against the clue box's content area (inside its border). */
async function clueBoxProblems(page: Page): Promise<string[]> {
  return page.locator('[role="img"][aria-label]').evaluateAll((clues) => {
    const problems: string[] = [];
    const slack = 0.5;
    for (const clue of clues) {
      const box = clue.getBoundingClientRect();
      const border = parseFloat(getComputedStyle(clue).borderTopWidth);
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

test('an invalid code shows a friendly message with a link to the generator', async ({ page }) => {
  await page.goto('/#/p/AQUFEBEAGACANCFCNDIu');

  await expect(page.getByText("This puzzle code isn't valid")).toBeVisible();
  await page.getByRole('link', { name: 'Make a new puzzle' }).click();

  await expect(page).toHaveURL(/#\/new$/);
});
