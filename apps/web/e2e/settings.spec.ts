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
});
