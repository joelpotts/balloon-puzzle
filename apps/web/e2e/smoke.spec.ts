import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

import { DAILY_HEADING } from './support/dailyExpectations';

const ROUTES = [
  { path: '#/', heading: DAILY_HEADING },
  { path: '#/daily', heading: DAILY_HEADING },
  { path: '#/daily/2026-01-01', heading: DAILY_HEADING },
  { path: '#/new', heading: 'New puzzle' },
  { path: '#/p/AQUFEBEAGACANCFCNDIt', heading: /^5×5$/ },
  { path: '#/stats', heading: 'Stats' },
  { path: '#/help', heading: 'How to play' },
  { path: '#/settings', heading: 'Settings' },
];

test('the daily page loads with no console errors and no external requests', async ({
  page,
  baseURL,
}) => {
  const consoleErrors: string[] = [];
  const externalRequests: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') {
      consoleErrors.push(message.text());
    }
  });
  page.on('pageerror', (error) => consoleErrors.push(error.message));
  page.on('request', (request) => {
    if (!request.url().startsWith('data:') && !request.url().startsWith(baseURL ?? '')) {
      externalRequests.push(request.url());
    }
  });

  await page.goto('/');

  await expect(page.getByRole('heading', { name: DAILY_HEADING })).toBeVisible();
  await expect(page.getByText('Balloons', { exact: true })).toBeVisible();
  expect(consoleErrors).toEqual([]);
  expect(externalRequests).toEqual([]);
});

for (const route of ROUTES) {
  test(`route ${route.path} renders its placeholder`, async ({ page }) => {
    await page.goto(`/${route.path}`);

    await expect(page.getByRole('heading', { name: route.heading, level: 1 })).toBeVisible();
  });
}

test('an unknown route redirects to the daily', async ({ page }) => {
  await page.goto('/#/no/such/page');

  await expect(page).toHaveURL(/#\/$/);
  await expect(page.getByRole('heading', { name: DAILY_HEADING })).toBeVisible();
});

test('the daily page has no serious accessibility violations', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: DAILY_HEADING })).toBeVisible();

  const results = await new AxeBuilder({ page }).analyze();

  const serious = results.violations.filter(
    (violation) => violation.impact === 'serious' || violation.impact === 'critical',
  );
  expect(serious).toEqual([]);
});
