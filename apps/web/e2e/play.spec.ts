import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

const EXAMPLE5 = '/#/p/AQUFEBEAGACANCFCNDIt';
/** Pieces to remove to solve the example: A D F G I J L (solution keep = 01101001001011). */
const WINNING_PIECES = [0, 3, 5, 6, 8, 9, 11];
const LONG_PRESS_WAIT_MS = 450;
const MOVE_PAST_TOLERANCE_PX = 9;

function piece(page: Page, pieceId: number): Locator {
  return page.locator(`[data-piece-id="${pieceId}"]`);
}

/** Taps on touch projects and clicks on desktop, as a player would. */
async function activate(page: Page, pieceId: number, hasTouch: boolean): Promise<void> {
  if (hasTouch) {
    await piece(page, pieceId).tap();
  } else {
    await piece(page, pieceId).click();
  }
}

/** Starts a touch press on a piece; the caller decides how it ends. */
async function touchDown(target: Locator): Promise<{ x: number; y: number }> {
  const box = await target.boundingBox();
  if (box === null) {
    throw new Error('piece is not visible');
  }
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await target.dispatchEvent('pointerdown', { pointerType: 'touch', clientX: x, clientY: y });
  return { x, y };
}

async function touchUp(target: Locator): Promise<void> {
  await target.dispatchEvent('pointerup', { pointerType: 'touch' });
}

async function touchTap(target: Locator): Promise<void> {
  await touchDown(target);
  await touchUp(target);
  await target.dispatchEvent('click', { detail: 1 });
}

test.describe('playing the example', () => {
  test('removing the seven winning pieces shows the win dialog', async ({ page }, testInfo) => {
    await page.goto(EXAMPLE5);

    for (const pieceId of WINNING_PIECES) {
      await activate(page, pieceId, Boolean(testInfo.project.use.hasTouch));
    }

    const dialog = page.getByRole('dialog', { name: /solved/i });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'New puzzle' })).toBeVisible();
    await expect(dialog.getByRole('button', { name: "Today's daily" })).toBeVisible();
    await expect(dialog.getByRole('heading', { name: 'Solved!' })).toBeFocused();
    await expect(dialog.getByText('5×5 · Medium')).toBeVisible();
    await expect(dialog.getByText('Time')).toBeVisible();
    await expect(dialog.getByText('Hints')).toBeVisible();
    await expect(dialog.getByText('Checks')).toBeVisible();
    await expect(dialog.getByRole('list', { name: 'This week' })).toHaveCount(0);
  });

  test('the share toast shows and is announced inside the win sheet', async ({
    page,
    context,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'desktop-chromium',
      'clipboard permissions are granted for desktop Chromium only',
    );
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
    });
    await page.goto(EXAMPLE5);
    for (const pieceId of WINNING_PIECES) {
      await activate(page, pieceId, Boolean(testInfo.project.use.hasTouch));
    }
    const dialog = page.getByRole('dialog', { name: /solved/i });

    await dialog.getByRole('button', { name: 'Share puzzle' }).click();

    await expect(dialog.getByRole('status')).toHaveText('Link copied!');
  });

  test('the board is locked and undo is disabled after the win', async ({ page }, testInfo) => {
    await page.goto(EXAMPLE5);
    for (const pieceId of WINNING_PIECES) {
      await activate(page, pieceId, Boolean(testInfo.project.use.hasTouch));
    }

    await page.getByRole('button', { name: 'Look at the solved board' }).click();

    // The controls give way to the solved bar, so there is nothing left to undo.
    await expect(page.getByRole('button', { name: 'Undo' })).toHaveCount(0);
    await expect(page.getByText(/^Solved in \d+:\d{2}$/)).toBeVisible();
    // B stays in the solution, so the win leaves it undecided.
    await piece(page, 1).click({ force: true });
    await expect(piece(page, 1)).toHaveAccessibleName(/undecided/);
  });

  test('a finished puzzle opens on the solved bar, without the win sheet', async ({
    page,
  }, testInfo) => {
    await page.goto(EXAMPLE5);
    for (const pieceId of WINNING_PIECES) {
      await activate(page, pieceId, Boolean(testInfo.project.use.hasTouch));
    }
    await expect(page.getByRole('dialog', { name: /solved/i })).toBeVisible();

    await page.reload();

    await expect(page.getByText(/^Solved in \d+:\d{2}$/)).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('marks are restored after a reload in the middle of a solve', async ({ page }, testInfo) => {
    await page.goto(EXAMPLE5);
    await activate(page, 2, Boolean(testInfo.project.use.hasTouch));
    await activate(page, 4, Boolean(testInfo.project.use.hasTouch));

    // Navigating away forces the save (pagehide), as a real reload does.
    await page.reload();

    await expect(piece(page, 2)).toHaveAccessibleName(/removed|popped/);
    await expect(piece(page, 4)).toHaveAccessibleName(/removed|popped/);
    await expect(piece(page, 5)).toHaveAccessibleName(/undecided/);
    await expect(page.getByRole('button', { name: 'Undo' })).toBeEnabled();
  });

  test('reset asks first and is undone in one step', async ({ page }, testInfo) => {
    await page.goto(EXAMPLE5);
    await activate(page, 2, Boolean(testInfo.project.use.hasTouch));
    await activate(page, 4, Boolean(testInfo.project.use.hasTouch));

    await page.getByRole('button', { name: 'Reset' }).click();
    await page.getByRole('button', { name: 'Clear board' }).click();
    await expect(piece(page, 2)).toHaveAccessibleName(/undecided/);
    await page.getByRole('button', { name: 'Undo' }).click();

    await expect(piece(page, 2)).toHaveAccessibleName(/removed|popped/);
    await expect(piece(page, 4)).toHaveAccessibleName(/removed|popped/);
  });

  test('right click marks a piece as kept', async ({ page }) => {
    await page.goto(EXAMPLE5);

    await piece(page, 0).click({ button: 'right' });

    await expect(piece(page, 0)).toHaveAccessibleName(/kept/);
  });
});

test.describe('touch input', () => {
  test('a long-press marks a piece as kept', async ({ page }) => {
    await page.goto(EXAMPLE5);
    const target = piece(page, 0);

    await touchDown(target);
    await page.waitForTimeout(LONG_PRESS_WAIT_MS);
    await touchUp(target);
    await target.dispatchEvent('click', { detail: 1 });

    await expect(target).toHaveAccessibleName(/kept/);
  });

  test('moving more than 8 px cancels the long-press and starts a drag with the tool', async ({
    page,
  }) => {
    await page.goto(EXAMPLE5);
    const target = piece(page, 0);

    const { x, y } = await touchDown(target);
    await target.dispatchEvent('pointermove', {
      pointerType: 'touch',
      clientX: x + MOVE_PAST_TOLERANCE_PX,
      clientY: y,
    });
    await page.waitForTimeout(LONG_PRESS_WAIT_MS);
    await touchUp(target);

    // Not kept (the long-press never fired): the drag painted the tool's action instead.
    await expect(target).toHaveAccessibleName(/removed|popped/);
  });

  test('a tap removes with the Remove tool and keeps with the Mark tool', async ({ page }) => {
    await page.goto(EXAMPLE5);

    await touchTap(piece(page, 0));
    await page.getByRole('radio', { name: 'Keep' }).click();
    await touchTap(piece(page, 1));

    await expect(piece(page, 0)).toHaveAccessibleName(/removed|popped/);
    await expect(piece(page, 1)).toHaveAccessibleName(/kept/);
  });

  test('with the Mark tool a long-press removes', async ({ page }) => {
    await page.goto(EXAMPLE5);
    await page.getByRole('radio', { name: 'Keep' }).click();
    const target = piece(page, 3);

    await touchDown(target);
    await page.waitForTimeout(LONG_PRESS_WAIT_MS);
    await touchUp(target);
    await target.dispatchEvent('click', { detail: 1 });

    await expect(target).toHaveAccessibleName(/removed|popped/);
  });
});
