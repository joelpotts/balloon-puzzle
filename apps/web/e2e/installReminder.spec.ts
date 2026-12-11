import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

test.skip(({ browserName }) => browserName !== 'chromium', 'beforeinstallprompt is Chromium only');

// The "New here?" card holds the reminder back, so these tests start as a returning player.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('seeded')) {
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('bp:v1:intro-dismissed', 'true');
    }
  });
});

/** A plain event with the two members the app uses, as Chromium would fire it. */
async function fireInstallPrompt(page: Page): Promise<void> {
  await page.evaluate(() => {
    const target = window as unknown as { installPromptCalls: number };
    target.installPromptCalls = 0;
    window.dispatchEvent(
      Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
        prompt: () => {
          target.installPromptCalls += 1;
          return Promise.resolve();
        },
        userChoice: Promise.resolve({ outcome: 'dismissed' }),
      }),
    );
  });
}

test.describe('install reminder on the home page', () => {
  test('shows an Install button that prompts, and has no accessibility violations', async ({
    page,
  }) => {
    await page.goto('/#/');
    await expect(page.locator('button.piece-view').first()).toBeVisible();
    await fireInstallPrompt(page);

    const reminder = page.getByRole('region', { name: 'Play offline' });
    await expect(reminder).toBeVisible();
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);

    await reminder.getByRole('button', { name: 'Install' }).click();

    await expect
      .poll(() =>
        page.evaluate(
          () => (window as unknown as { installPromptCalls: number }).installPromptCalls,
        ),
      )
      .toBe(1);
  });

  test('"Not now" stays dismissed after a reload', async ({ page }) => {
    await page.goto('/#/');
    const reminder = page.getByRole('region', { name: 'Play offline' });
    await expect(reminder).toBeVisible();

    await reminder.getByRole('button', { name: 'Not now' }).click();
    await expect(reminder).toBeHidden();
    await page.reload();

    await expect(page.locator('button.piece-view').first()).toBeVisible();
    await expect(reminder).toBeHidden();
  });

  test('is not shown on the Settings page', async ({ page }) => {
    await page.goto('/#/settings');
    await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Play offline' })).toBeHidden();
  });
});
