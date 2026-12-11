import { expect, test } from '@playwright/test';

import { DAILY_HEADING } from './support/dailyExpectations';

const TODAY_LINK_NAME = "Balloons, today's daily";
const PHONE_VIEWPORT = { width: 390, height: 844 };
const DESKTOP_VIEWPORT = { width: 1280, height: 820 };
const NAV_PAGES = [
  { linkName: 'New puzzle', heading: 'New puzzle' },
  { linkName: 'Stats', heading: 'Stats' },
  { linkName: 'Help', heading: 'How to play' },
  { linkName: 'Settings', heading: 'Settings' },
];

for (const [sizeName, viewport] of [
  ['390×844 phone', PHONE_VIEWPORT],
  ['1280×820 desktop', DESKTOP_VIEWPORT],
] as const) {
  test.describe(`top bar at ${sizeName}`, () => {
    test.use({ viewport });

    test('the navigation reaches all five pages', async ({ page }) => {
      await page.goto('/');
      const mainNav = page.getByRole('navigation', { name: 'Main' });
      await expect(page.getByRole('heading', { name: DAILY_HEADING, level: 1 })).toBeVisible();

      for (const { linkName, heading } of NAV_PAGES) {
        await mainNav.getByRole('link', { name: linkName, exact: true }).click();
        await expect(page.getByRole('heading', { name: heading, level: 1 })).toBeVisible();
        await expect(mainNav.getByRole('link', { name: linkName, exact: true })).toHaveAttribute(
          'aria-current',
          'page',
        );
      }

      await page.getByRole('link', { name: TODAY_LINK_NAME }).click();
      await expect(page.getByRole('heading', { name: DAILY_HEADING, level: 1 })).toBeVisible();
      await expect(page.getByRole('link', { name: TODAY_LINK_NAME })).toHaveAttribute(
        'aria-current',
        'page',
      );
    });
  });
}

test.describe('top bar layout', () => {
  test('phone shows icon links, and desktop shows the text "Today" link', async ({ page }) => {
    await page.setViewportSize(PHONE_VIEWPORT);
    await page.goto('/');
    const mainNav = page.getByRole('navigation', { name: 'Main' });

    await expect(mainNav.getByRole('link', { name: 'Today' })).toHaveCount(0);
    await expect(mainNav.getByRole('link', { name: 'New puzzle' })).toBeVisible();

    await page.setViewportSize(DESKTOP_VIEWPORT);
    await expect(mainNav.getByRole('link', { name: 'Today' })).toBeVisible();
    await expect(mainNav.getByRole('link', { name: 'Today' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  test('the safe-area insets are declared on the iPhone project', async ({ page }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'mobile-webkit',
      'Safe areas are checked on the iPhone project',
    );
    await page.goto('/');

    const viewportMeta = await page.locator('meta[name="viewport"]').getAttribute('content');
    expect(viewportMeta).toContain('viewport-fit=cover');

    // Playwright cannot report real insets, so check the declarations: the app shell pads the top
    // by the top inset, and the page pads the bottom by the bottom inset.
    const declared = await page.evaluate(() => {
      const declarations: { selector: string; paddingTop: string; paddingBottom: string }[] = [];
      for (const sheet of Array.from(document.styleSheets)) {
        for (const rule of Array.from(sheet.cssRules)) {
          if (rule instanceof CSSStyleRule) {
            declarations.push({
              selector: rule.selectorText,
              paddingTop: rule.style.paddingTop,
              paddingBottom: rule.style.paddingBottom,
            });
          }
        }
      }
      return declarations;
    });
    expect(
      declared.some(
        (rule) =>
          rule.selector.includes('app-shell') && rule.paddingTop.includes('safe-area-inset-top'),
      ),
    ).toBe(true);
    expect(declared.some((rule) => rule.paddingBottom.includes('safe-area-inset-bottom'))).toBe(
      true,
    );
  });
});
