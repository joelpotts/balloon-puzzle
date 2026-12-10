import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { THEME_LOADERS, loadTheme } from './registry';

/** WCAG relative luminance of a `#rrggbb` colour. */
function luminance(hex: string): number {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((start) => {
    const channel = parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(first: string, second: string): number {
  const [lighter = 0, darker = 0] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (lighter + 0.05) / (darker + 0.05);
}

/** A core colour token's value from tokens.css, e.g. `--color-ink`. */
function coreColour(name: string): string {
  const css = readFileSync(join(import.meta.dirname, '../styles/tokens.css'), 'utf8');
  return new RegExp(`${name}:\\s*(#[0-9a-f]{6})`, 'i').exec(css)?.[1] ?? '';
}

const INK = coreColour('--color-ink');
const PAPER = coreColour('--color-paper');

describe('contrast helper', () => {
  it('gives 21:1 for black on white and reads the core tokens', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 1);
    expect(INK).toMatch(/^#[0-9a-f]{6}$/i);
    expect(PAPER).toMatch(/^#[0-9a-f]{6}$/i);
  });
});

describe('theme accent colours (BP-42)', () => {
  it.each(Object.keys(THEME_LOADERS))(
    'the %s theme sets --color-accent with readable ink text and a visible outline',
    async (id) => {
      const theme = await loadTheme(id as keyof typeof THEME_LOADERS);
      const accent = theme.tokens['--color-accent'] ?? '';

      expect(accent).toMatch(/^#[0-9a-f]{6}$/i);
      // Ink text on the accent (buttons, cards); the accent as a graphic on paper (outlines).
      expect(contrast(INK, accent)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(PAPER, accent)).toBeGreaterThanOrEqual(3);
    },
  );
});
