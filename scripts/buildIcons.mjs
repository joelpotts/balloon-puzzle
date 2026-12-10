// Renders the PNG app icons from the two SVG sources in apps/web/public/icons/ (BP-37).
// Uses the Chromium that Playwright already installs for E2E. The PNGs are committed, so this
// only needs to run when the artwork changes:
//
//   node scripts/buildIcons.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

// Playwright is a dev dependency of the web app, not of the workspace root.
const WEB_DIR = fileURLToPath(new URL('../apps/web/', import.meta.url));
const { chromium } = createRequire(join(WEB_DIR, 'package.json'))('@playwright/test');
const ICON_DIR = join(WEB_DIR, 'public/icons/');
const OUTPUTS = [
  { source: 'icon.svg', file: 'icon-192.png', sizePx: 192 },
  { source: 'icon.svg', file: 'icon-512.png', sizePx: 512 },
  { source: 'icon-maskable.svg', file: 'icon-maskable-512.png', sizePx: 512 },
];

const browser = await chromium.launch();
try {
  for (const { source, file, sizePx } of OUTPUTS) {
    const svg = readFileSync(join(ICON_DIR, source), 'utf8');
    const page = await browser.newPage({ viewport: { width: sizePx, height: sizePx } });
    await page.setContent(
      `<body style="margin:0"><img width="${sizePx}" height="${sizePx}" src="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}"></body>`,
    );
    writeFileSync(join(ICON_DIR, file), await page.screenshot({ omitBackground: true }));
    await page.close();
  }
} finally {
  await browser.close();
}
