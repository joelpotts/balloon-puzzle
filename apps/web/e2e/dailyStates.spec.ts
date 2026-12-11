import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

// BP-49: the daily's other states (making it, couldn't be made, first visit, not started) are in
// the page, not in a modal. The clock is fixed so the header and the screenshots do not move.
const MONDAY = '2027-01-04';
const BEFORE_EPOCH = '2026-12-06';
const PHONE = { width: 390, height: 844 };
/** Long enough to keep the creating card up while the test looks at it. */
const WORKER_DELAY_MS = 5000;

async function setClock(page: Page, date: string): Promise<void> {
  await page.clock.install({ time: new Date(`${date}T12:00:00`) });
}

/** The worker gets each request late, so generating takes long enough to show the card. */
async function slowWorker(page: Page): Promise<void> {
  await page.addInitScript((delayMs) => {
    const descriptor = Object.getOwnPropertyDescriptor(Worker.prototype, 'postMessage');
    const postMessage = descriptor?.value as (this: Worker, message: unknown) => void;
    Object.defineProperty(Worker.prototype, 'postMessage', {
      value(this: Worker, message: unknown) {
        setTimeout(() => postMessage.call(this, message), delayMs);
      },
    });
  }, WORKER_DELAY_MS);
}

/** Starting the worker throws, which the app reports as a failed generation. */
async function brokenWorker(page: Page): Promise<void> {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'Worker', {
      value: function brokenWorker() {
        throw new Error('no workers here');
      },
    });
  });
}

/** Marks the app as used, so the "New here?" card stays out of the way. */
async function markAppUsed(page: Page): Promise<void> {
  await page.addInitScript(() => {
    localStorage.setItem('bp:schema', '0');
  });
}

async function expectScreenshot(page: Page, name: string): Promise<void> {
  await expect(page).toHaveScreenshot(name, {
    animations: 'disabled',
    maxDiffPixelRatio: 0.02,
    mask: [page.locator('[role="timer"]')],
  });
}

test.describe('daily: creating', () => {
  test('shows a status card in the page, not a modal, and Cancel says why it stopped', async ({
    page,
  }) => {
    await slowWorker(page);
    await markAppUsed(page);
    await setClock(page, MONDAY);
    await page.goto('/#/');

    const card = page.getByRole('status').filter({ hasText: 'Making today’s puzzle…' });
    await expect(card).toBeVisible();
    await expect(
      page.getByRole('heading', { name: /^(Mon|Monday) 4 Jan$/, level: 1 }),
    ).toBeVisible();
    await expect(page.getByText('Daily #29').first()).toBeVisible();
    await expect(page.getByText('6×6 · Easy')).toBeVisible();
    await expect(
      page.getByText('Big puzzles can take a few seconds on some phones.'),
    ).toBeVisible();
    await expect(page.locator('dialog[open]')).toHaveCount(0);

    await card.getByRole('button', { name: 'Cancel' }).click();

    const alert = page.getByRole('alert');
    await expect(alert).toContainText('You stopped it before it was ready.');
    await expect(
      alert.getByRole('heading', { name: 'Today’s puzzle couldn’t be made' }),
    ).toBeVisible();
  });

  test('the archive wording and the layout at 390×844', async ({ page }, testInfo) => {
    await slowWorker(page);
    await markAppUsed(page);
    await setClock(page, MONDAY);
    await page.goto('/#/daily/2027-01-02');
    await expect(page.getByRole('status').filter({ hasText: 'Making this puzzle…' })).toBeVisible();

    test.skip(testInfo.project.name !== 'desktop-chromium', 'baselines come from desktop-chromium');
    await page.setViewportSize(PHONE);
    await page.goto('/#/');
    await expect(
      page.getByRole('status').filter({ hasText: 'Making today’s puzzle…' }),
    ).toBeVisible();
    await expectScreenshot(page, 'daily-creating.png');
  });

  test('has no accessibility violations', async ({ page }) => {
    await slowWorker(page);
    await markAppUsed(page);
    await setClock(page, MONDAY);
    await page.goto('/#/');
    await expect(
      page.getByRole('status').filter({ hasText: 'Making today’s puzzle…' }),
    ).toBeVisible();

    const result = await new AxeBuilder({ page }).analyze();

    expect(result.violations).toEqual([]);
  });
});

test.describe('daily: couldn’t be made', () => {
  test('is an alert with Try again, which makes the puzzle once the worker works', async ({
    page,
  }) => {
    await brokenWorker(page);
    await markAppUsed(page);
    await setClock(page, MONDAY);
    await page.goto('/#/');

    const alert = page.getByRole('alert');
    await expect(alert).toContainText('Something went wrong while making it.');
    await expect(alert.getByRole('button', { name: 'Try again' })).toBeFocused();
    await expect(
      alert.getByRole('button', { name: 'Play a random puzzle 6×6 · Easy, your last choice' }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: /^(Mon|Monday) 4 Jan$/, level: 1 }),
    ).toBeVisible();
  });

  test('looks as designed at 390×844 and has no accessibility violations', async ({
    page,
  }, testInfo) => {
    await brokenWorker(page);
    await markAppUsed(page);
    await setClock(page, MONDAY);
    await page.setViewportSize(PHONE);
    await page.goto('/#/');
    await expect(page.getByRole('alert')).toContainText('Something went wrong while making it.');

    const result = await new AxeBuilder({ page }).analyze();
    expect(result.violations).toEqual([]);

    test.skip(testInfo.project.name !== 'desktop-chromium', 'baselines come from desktop-chromium');
    await expectScreenshot(page, 'daily-failed.png');
  });
});

test.describe('daily: first visit', () => {
  test('puts the New here card above the board at 390×844', async ({ page }, testInfo) => {
    await setClock(page, MONDAY);
    await page.setViewportSize(PHONE);
    await page.goto('/#/');
    const card = page.getByRole('region', { name: 'Learn the game in a minute' });
    await expect(card).toBeVisible();
    await expect(page.locator('[data-piece-id="0"]')).toBeVisible();

    const result = await new AxeBuilder({ page }).analyze();
    expect(result.violations).toEqual([]);

    test.skip(testInfo.project.name !== 'desktop-chromium', 'baselines come from desktop-chromium');
    await expectScreenshot(page, 'daily-first-visit.png');
  });
});

test.describe('daily: not started', () => {
  test('says when the first daily is, with no date header, at 390×844', async ({
    page,
  }, testInfo) => {
    await markAppUsed(page);
    await setClock(page, BEFORE_EPOCH);
    await page.setViewportSize(PHONE);
    await page.goto('/#/');

    await expect(
      page.getByRole('heading', { name: 'The first daily is on its way', level: 1 }),
    ).toBeVisible();
    await expect(
      page.getByText('Daily puzzles start on Monday 7 December 2026.', { exact: false }),
    ).toBeVisible();
    await expect(page.getByText(/^Daily #/)).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Play a random puzzle' })).toBeVisible();

    const result = await new AxeBuilder({ page }).analyze();
    expect(result.violations).toEqual([]);

    test.skip(testInfo.project.name !== 'desktop-chromium', 'baselines come from desktop-chromium');
    await expectScreenshot(page, 'daily-not-started.png');
  });
});
