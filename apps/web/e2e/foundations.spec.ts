import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { expect, test } from '@playwright/test';

import { DAILY_HEADING } from './support/dailyExpectations';

const DIST_DIR = join(import.meta.dirname, '../dist');

function listFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? listFiles(path) : [path];
  });
}

test('Space Grotesk loads from this origin and nothing leaves it', async ({ page, baseURL }) => {
  const requestUrls: string[] = [];
  page.on('request', (request) => requestUrls.push(request.url()));

  await page.goto('/');
  await expect(page.getByRole('heading', { name: DAILY_HEADING })).toBeVisible();
  const isLoaded = await page.evaluate(async () => {
    await document.fonts.ready;
    return document.fonts.check('16px "Space Grotesk"');
  });

  expect(isLoaded).toBe(true);
  const fontRequests = requestUrls.filter((url) => url.endsWith('.woff2'));
  expect(fontRequests).toHaveLength(1);
  expect(
    requestUrls.filter((url) => !url.startsWith('data:') && !url.startsWith(baseURL ?? '')),
  ).toEqual([]);
  expect(await page.evaluate(() => getComputedStyle(document.body).fontFamily)).toContain(
    'Space Grotesk',
  );
});

test('the licence list names the font and its licence', async ({ request }) => {
  const response = await request.get('/licenses.txt');
  const text = await response.text();

  expect(text).toContain('Space Grotesk');
  expect(text).toContain('SIL OPEN FONT LICENSE');
});

test('the component gallery route is not in the production build', async ({ page }) => {
  await page.goto('/#/dev/components');

  await expect(page.getByRole('heading', { name: DAILY_HEADING, level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Component gallery' })).toHaveCount(0);

  const bundles = listFiles(DIST_DIR).filter((path) => /\.(js|html)$/.test(path));
  expect(bundles.length).toBeGreaterThan(0);
  for (const bundle of bundles) {
    const source = readFileSync(bundle, 'utf8');
    expect(source, bundle).not.toContain('dev/components');
    expect(source, bundle).not.toContain('Component gallery');
  }
});
