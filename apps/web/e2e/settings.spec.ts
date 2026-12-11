import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

import { DAILY_HEADING } from './support/dailyExpectations';

test.describe('settings page', () => {
  test('turning grid lines off removes them from the daily board', async ({ page }) => {
    await page.goto('/#/settings');
    const preview = page.locator('.board-preview');
    await expect(preview.locator('.board-lines')).toHaveCount(1);

    await page.getByRole('switch', { name: 'Grid lines' }).click();

    await expect(preview.locator('.board-lines')).toHaveCount(0);
    await page.getByRole('link', { name: "Balloons, today's daily" }).click();
    await expect(page.getByRole('heading', { name: DAILY_HEADING, level: 1 })).toBeVisible();
    await expect(page.locator('button.piece-view').first()).toBeVisible();
    await expect(page.locator('.board-lines')).toHaveCount(0);
  });

  test('piece borders survive a reload', async ({ page }) => {
    await page.goto('/#/settings');
    await page.getByRole('switch', { name: 'Balloon borders' }).click();

    await page.reload();

    await expect(page.getByRole('switch', { name: 'Balloon borders' })).toBeChecked();
    await expect(page.getByRole('switch', { name: 'Balloon borders' })).toContainText('On');
  });

  test('the choice groups move with the arrow keys', async ({ page }) => {
    await page.goto('/#/settings');

    await page.getByRole('radio', { name: 'Balloons' }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('radio', { name: 'Bubble wrap' })).toBeChecked();
    await expect(page.getByRole('radio', { name: 'Bubble wrap' })).toBeFocused();

    await page.getByRole('radio', { name: 'Tool and long-press' }).focus();
    await page.keyboard.press('ArrowDown');
    await expect(page.getByRole('radio', { name: /Tap cycles/ })).toBeChecked();

    await page.getByRole('radio', { name: 'Like device' }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('radio', { name: 'On', exact: true })).toBeChecked();
    await page.keyboard.press('End');
    await expect(page.getByRole('radio', { name: 'Off', exact: true })).toBeChecked();
  });

  test('a switch works from the keyboard', async ({ page }) => {
    await page.goto('/#/settings');
    const sound = page.getByRole('switch', { name: 'Sound' });

    await sound.focus();
    await page.keyboard.press('Space');

    await expect(sound).toBeChecked();
  });

  test('clear all data asks first, then starts fresh', async ({ page }) => {
    await page.goto('/#/settings');
    await page.getByRole('switch', { name: 'Sound' }).click();
    await page.getByRole('button', { name: 'Clear all data' }).click();
    await expect(page.getByRole('dialog', { name: 'Clear all data?' })).toBeVisible();
    await page.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByRole('switch', { name: 'Sound' })).toBeChecked();

    await page.getByRole('button', { name: 'Clear all data' }).click();
    await page.getByRole('button', { name: 'Clear everything' }).click();

    await expect(page.getByRole('switch', { name: 'Sound' })).not.toBeChecked();
  });

  test('has no accessibility violations', async ({ page }) => {
    await page.goto('/#/settings');
    await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible();

    const results = await new AxeBuilder({ page }).analyze();

    expect(results.violations).toEqual([]);
  });

  test('offers the install prompt that the browser fired before Settings was opened', async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'beforeinstallprompt is a Chromium event');
    await page.goto('/#/');
    await expect(page.locator('button.piece-view').first()).toBeVisible();
    // A plain event with the two members the app uses, fired while Settings is not open.
    await page.evaluate(() => {
      const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
        prompt: () => {
          (window as unknown as { installPromptCalls: number }).installPromptCalls += 1;
          return Promise.resolve();
        },
        userChoice: Promise.resolve({ outcome: 'accepted' }),
      });
      (window as unknown as { installPromptCalls: number }).installPromptCalls = 0;
      window.dispatchEvent(event);
    });

    await page.evaluate(() => {
      window.location.hash = '#/settings';
    });
    const section = page.getByRole('region', { name: 'Install the app' });
    await expect(section).toBeVisible();
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);

    await section.getByRole('button', { name: 'Install' }).click();

    await expect
      .poll(() =>
        page.evaluate(
          () => (window as unknown as { installPromptCalls: number }).installPromptCalls,
        ),
      )
      .toBe(1);
    await expect(section.getByRole('button', { name: 'Install' })).toBeHidden();
    await expect(section).toContainText('Use your browser');
  });
});
