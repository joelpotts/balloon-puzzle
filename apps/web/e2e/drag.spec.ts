import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

const EXAMPLE5 = '/#/p/AQUFEBEAGACANCFCNDIt';
/** The three pieces of the example's last row, left to right: L (1 wide), M (3 wide), N (1 wide). */
const ROW_PIECES = [11, 12, 13];
const LONG_PRESS_WAIT_MS = 450;
const REMOVED = /removed|popped/;

function piece(page: Page, pieceId: number): Locator {
  return page.locator(`[data-piece-id="${pieceId}"]`);
}

async function centre(target: Locator): Promise<{ x: number; y: number }> {
  const box = await target.boundingBox();
  if (box === null) {
    throw new Error('piece is not visible');
  }
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

async function expectAll(page: Page, pieceIds: number[], name: RegExp): Promise<void> {
  for (const pieceId of pieceIds) {
    await expect(piece(page, pieceId)).toHaveAccessibleName(name);
  }
}

/** A touch pointer event. A press targets the piece under the finger; later events the board. */
async function touchEvent(
  page: Page,
  type: 'pointerdown' | 'pointermove' | 'pointerup',
  at: { x: number; y: number },
  pressed?: Locator,
): Promise<void> {
  const target = pressed ?? page.getByRole('application', { name: /puzzle board/i });
  await target.dispatchEvent(type, { pointerType: 'touch', clientX: at.x, clientY: at.y });
}

test.describe('drag-paint with a mouse', () => {
  test.skip(({ hasTouch }) => hasTouch, 'mouse only');

  test('dragging across three pieces removes all of them, and one Undo restores them', async ({
    page,
  }) => {
    await page.goto(EXAMPLE5);
    const first = await centre(piece(page, ROW_PIECES[0] ?? 0));
    const last = await centre(piece(page, ROW_PIECES[2] ?? 0));

    await page.mouse.move(first.x, first.y);
    await page.mouse.down();
    await page.mouse.move(last.x, last.y, { steps: 10 });
    await page.mouse.up();

    await expectAll(page, ROW_PIECES, REMOVED);
    await page.getByRole('button', { name: 'Undo' }).click();
    await expectAll(page, ROW_PIECES, /undecided/);
  });

  test('a plain click still acts once', async ({ page }) => {
    await page.goto(EXAMPLE5);

    await piece(page, 11).click();

    await expect(piece(page, 11)).toHaveAccessibleName(REMOVED);
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(piece(page, 11)).toHaveAccessibleName(/undecided/);
  });

  test('with the keep tool chosen, a click keeps and a right-click removes', async ({ page }) => {
    await page.goto(EXAMPLE5);
    await page.getByRole('radio', { name: 'Keep' }).click();

    await piece(page, 11).click();
    await piece(page, 13).click({ button: 'right' });

    await expect(piece(page, 11)).toHaveAccessibleName(/kept/);
    await expect(piece(page, 13)).toHaveAccessibleName(REMOVED);
  });

  test('a stroke skips pieces that are not undecided', async ({ page }) => {
    await page.goto(EXAMPLE5);
    await piece(page, 12).click({ button: 'right' });
    const first = await centre(piece(page, 11));
    const last = await centre(piece(page, 13));

    await page.mouse.move(first.x, first.y);
    await page.mouse.down();
    await page.mouse.move(last.x, last.y, { steps: 10 });
    await page.mouse.up();

    await expect(piece(page, 11)).toHaveAccessibleName(REMOVED);
    await expect(piece(page, 12)).toHaveAccessibleName(/kept/);
    await expect(piece(page, 13)).toHaveAccessibleName(REMOVED);
  });
});

test.describe('drag-paint with touch', () => {
  test('a touch drag paints three pieces, and one Undo restores them', async ({ page }) => {
    await page.goto(EXAMPLE5);
    const [a, b, c] = await Promise.all(ROW_PIECES.map((id) => centre(piece(page, id))));
    if (a === undefined || b === undefined || c === undefined) {
      throw new Error('missing pieces');
    }

    await touchEvent(page, 'pointerdown', a, piece(page, 11));
    await touchEvent(page, 'pointermove', { x: a.x + 20, y: a.y });
    await touchEvent(page, 'pointermove', b);
    await touchEvent(page, 'pointermove', c);
    await touchEvent(page, 'pointerup', c);

    await expectAll(page, ROW_PIECES, REMOVED);
    await page.getByRole('button', { name: 'Undo' }).click();
    await expectAll(page, ROW_PIECES, /undecided/);
  });

  test('a long-press followed by a drag paints with the other action', async ({ page }) => {
    await page.goto(EXAMPLE5);
    const a = await centre(piece(page, 11));
    const b = await centre(piece(page, 12));

    await touchEvent(page, 'pointerdown', a, piece(page, 11));
    await page.waitForTimeout(LONG_PRESS_WAIT_MS);
    await touchEvent(page, 'pointermove', b);
    await touchEvent(page, 'pointerup', b);

    await expectAll(page, [11, 12], /kept/);
    await page.getByRole('button', { name: 'Undo' }).click();
    await expectAll(page, [11, 12], /undecided/);
  });

  test('a tap still applies the tool once', async ({ page }) => {
    await page.goto(EXAMPLE5);
    const a = await centre(piece(page, 11));

    await touchEvent(page, 'pointerdown', a, piece(page, 11));
    await touchEvent(page, 'pointerup', a);
    await piece(page, 11).dispatchEvent('click', { detail: 1 });

    await expect(piece(page, 11)).toHaveAccessibleName(REMOVED);
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(piece(page, 11)).toHaveAccessibleName(/undecided/);
  });
});
