import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

import { DAILY_HEADING } from './support/dailyExpectations';

const PUZZLE_URL = /#\/p\/[A-Za-z0-9_-]+$/;
const MAX_TUTORIAL_STEPS = 10;
const SAVE_DEBOUNCE_WAIT_MS = 500;
/** The tutorial's first piece is part of its solution (kept), so removing it is a wrong move. */
const KEPT_PIECE = 0;

/** The tutorial board by piece id (4×4); the solution keeps 0, 1, 2, 3, 6 and 7. */
const ALL_PIECES = '[data-piece-id]';

function tutorialStep(page: Page): Locator {
  return page.getByRole('group', { name: 'Current step' });
}

/** The pieces the step decides: they have the thick ring. Involved pieces are only dotted. */
function highlightedPieces(page: Page): Locator {
  return page.locator(`${ALL_PIECES}:has(.piece-ring--target)`);
}

/** Every `bp:v1:game:*` entry and the games index, as the app stores them. */
async function savedGames(page: Page): Promise<Record<string, string | null>> {
  return page.evaluate(() => {
    const entries: Record<string, string | null> = {
      'bp:v1:games-index': localStorage.getItem('bp:v1:games-index'),
    };
    for (let index = 0; index < localStorage.length; index++) {
      const key = localStorage.key(index) ?? '';
      if (key.startsWith('bp:v1:game:')) {
        entries[key] = localStorage.getItem(key);
      }
    }
    return entries;
  });
}

/** Does what the prompt says: remove with a click, keep with a right-click (a tap on touch). */
async function carryOut(piece: Locator, isKeep: boolean, isMobile: boolean): Promise<void> {
  if (!isKeep) {
    await piece.click();
  } else if (isMobile) {
    await piece.tap();
  } else {
    await piece.click({ button: 'right' });
  }
}

/** Follows the prompts until the last step is done. */
async function completeTutorial(page: Page, isMobile: boolean): Promise<void> {
  const done = tutorialStep(page).getByText("You've got it!");
  for (let step = 0; step < MAX_TUTORIAL_STEPS && !(await done.isVisible()); step++) {
    const prompt = (await tutorialStep(page).textContent()) ?? '';
    const isKeep = /Mark the .* as kept/.test(prompt);
    // Read the ids first: each move shrinks what is highlighted.
    const pieceIds = await highlightedPieces(page).evaluateAll((pieces) =>
      pieces.map((piece) => piece.getAttribute('data-piece-id')),
    );
    for (const pieceId of pieceIds) {
      await carryOut(page.locator(`[data-piece-id="${pieceId}"]`), isKeep, isMobile);
    }
  }
  await expect(done).toBeVisible();
}

test.describe('Help', () => {
  test('lists the rules, the shortcuts and the credits', async ({ page }) => {
    await page.goto('/#/help');

    await expect(page.getByRole('heading', { name: 'How to play' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Rules' })).toBeVisible();
    await expect(page.locator('#rules ol li')).toHaveCount(6);
    await expect(page.getByText('Keyboard shortcuts', { exact: true })).toBeVisible();
    await expect(page.locator('#keys details')).not.toHaveAttribute('open', '');
    await expect(page.getByRole('heading', { name: 'Credits' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'About this app' })).toBeVisible();
    await expect(page.getByText('The puzzles are not made by AI')).toBeVisible();
    await expect(page.getByText('how many of its squares should still have')).toBeVisible();
    await expect(
      page.getByText('Balloons is not affiliated with or endorsed by Nikoli.'),
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'https://www.nikoli.co.jp/en/puzzles/tilepaint/' }),
    ).toHaveAttribute('rel', 'noopener noreferrer');
  });

  test('shows the tutorial board above the fold on a phone', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/help');

    const heading = await page.getByRole('heading', { name: 'Tutorial' }).boundingBox();
    const board = await page.getByRole('application', { name: /Puzzle board/ }).boundingBox();

    expect(heading).not.toBeNull();
    expect(board).not.toBeNull();
    expect((board?.y ?? 0) + (board?.height ?? 0)).toBeLessThanOrEqual(844);
  });

  test('jumps with the in-page links, moving focus and keeping the route', async ({ page }) => {
    await page.goto('/#/help');
    const nav = page.getByRole('navigation', { name: 'On this page' });

    for (const [link, heading] of [
      ['Rules', 'Rules'],
      ['Credits', 'Credits'],
      ['About', 'About this app'],
      ['Tutorial', 'Tutorial'],
    ] as const) {
      await nav.getByRole('link', { name: link }).click();

      await expect(page.getByRole('heading', { name: heading })).toBeFocused();
      expect(new URL(page.url()).hash).toBe('#/help');
    }
    await nav.getByRole('link', { name: 'Keyboard' }).click();
    await expect(page.locator('#keys summary')).toBeFocused();
    expect(new URL(page.url()).hash).toBe('#/help');
  });

  test('opens #/help#tutorial on the tutorial heading', async ({ page }) => {
    await page.goto('/#/help#tutorial');

    await expect(page.getByRole('heading', { name: 'Tutorial' })).toBeFocused();
    await expect(page.getByRole('heading', { name: 'Tutorial' })).toBeInViewport();
  });

  test('opens the keyboard card and lists every shortcut', async ({ page }) => {
    await page.goto('/#/help');

    await page.locator('#keys summary').click();

    await expect(page.locator('#keys kbd')).toHaveCount(12);
  });

  test('serves the generated license list', async ({ page }) => {
    const response = await page.request.get('/licenses.txt');

    expect(response.ok()).toBe(true);
    expect(await response.text()).toContain('vue@');
  });

  test('has no accessibility violations', async ({ page }) => {
    await page.goto('/#/help');
    await expect(page.getByRole('heading', { name: 'Tutorial' })).toBeVisible();
    await page.locator('#keys summary').click();

    const results = await new AxeBuilder({ page }).analyze();

    expect(results.violations).toEqual([]);
  });

  test('completes the tutorial by following its prompts, then starts a puzzle', async ({
    page,
    isMobile,
  }) => {
    await page.goto('/#/help');
    await expect(page.locator('#tutorial')).toContainText(/Step 1 of \d/);

    await completeTutorial(page, isMobile);
    await page.getByRole('button', { name: 'Start a 6×6 easy puzzle' }).click();

    await expect(page).toHaveURL(PUZZLE_URL);
    await expect(page.locator('[data-analysis="unique"]')).toBeVisible();
  });

  test('takes back a wrong move', async ({ page }) => {
    await page.goto('/#/help');
    const piece = page.locator(`[data-piece-id="${KEPT_PIECE}"]`);

    await piece.click();

    const message = tutorialStep(page).getByText('Not quite, try again.');
    await expect(message).toBeVisible();
    await expect(piece).toHaveAccessibleName(/undecided/);
    await expect(message).toBeHidden();
  });

  test('does not touch saved games or the games index', async ({ page, isMobile }) => {
    await page.goto('/#/new');
    await page.getByRole('radio', { name: '6×6' }).check();
    await page.getByRole('radio', { name: 'Easy' }).check();
    await page.getByRole('button', { name: 'Make a 6×6 easy puzzle' }).click();
    await expect(page).toHaveURL(PUZZLE_URL);
    await page.locator('[data-piece-id="0"]').click();
    await page.getByRole('link', { name: 'Help' }).click();
    // Leaving the play screen writes its game one last time; the tutorial starts after that.
    await expect(page.getByRole('heading', { name: 'Tutorial' })).toBeVisible();
    await page.waitForTimeout(SAVE_DEBOUNCE_WAIT_MS);
    const before = await savedGames(page);

    const wrongPiece = page.locator(`[data-piece-id="${KEPT_PIECE}"]`);
    await wrongPiece.click();
    await expect(wrongPiece).toHaveAccessibleName(/undecided/);
    await completeTutorial(page, isMobile);
    await page.waitForTimeout(SAVE_DEBOUNCE_WAIT_MS);

    expect(Object.keys(before).length).toBeGreaterThan(1);
    expect(await savedGames(page)).toEqual(before);
  });

  test('is playable with the keyboard alone', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Keyboard play is a desktop feature.');
    await page.goto('/#/help');
    const [firstId] = await highlightedPieces(page).evaluateAll((pieces) =>
      pieces.map((piece) => piece.getAttribute('data-piece-id')),
    );
    const piece = page.locator(`[data-piece-id="${firstId}"]`);

    await piece.focus();
    await page.keyboard.press('k');

    // Step 1 keeps pieces, so K is right; the move sticks and the live region says so. A kept piece
    // in the step's lines stays "involved", so its label still ends with the hint words.
    await expect(piece).toHaveAccessibleName(/kept(, part of the hint)?$/);
    await expect(page.getByRole('status').filter({ hasText: /Kept/ })).not.toBeEmpty();
  });
});

test.describe('first visit', () => {
  test('shows the "New here?" card, which links to the tutorial and can be dismissed for good', async ({
    page,
  }) => {
    await page.goto('/#/');
    const card = page.getByRole('region', { name: 'Learn the game in a minute' });
    await expect(card).toBeVisible();
    await expect(card.getByRole('link', { name: 'Start tutorial' })).toHaveAttribute(
      'href',
      '#/help#tutorial',
    );

    await card.getByRole('button', { name: 'Not now' }).click();
    await expect(card).toBeHidden();
    await page.reload();

    await expect(page.getByRole('heading', { name: DAILY_HEADING })).toBeVisible();
    await expect(card).toBeHidden();
  });

  test('Start tutorial lands on the tutorial section with focus on its heading', async ({
    page,
  }) => {
    await page.goto('/#/');

    await page.getByRole('link', { name: 'Start tutorial' }).click();

    await expect(page.locator('#tutorial-title')).toBeFocused();
    await expect(page.locator('#tutorial-title')).toBeInViewport();
  });

  test('stays away once the app has stored anything', async ({ page }) => {
    await page.goto('/#/');
    await page.evaluate(() => localStorage.setItem('bp:schema', '0'));
    await page.reload();

    await expect(page.getByRole('heading', { name: DAILY_HEADING })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Learn the game in a minute' })).toBeHidden();
  });
});
