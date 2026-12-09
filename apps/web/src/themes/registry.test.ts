import { describe, expect, it } from 'vitest';

import { DEFAULT_THEME_ID, THEME_LOADERS, THEME_OPTIONS, isThemeId, loadTheme } from './registry';

describe('theme registry', () => {
  it('uses the balloons theme by default', async () => {
    expect(DEFAULT_THEME_ID).toBe('balloons');
    expect((await loadTheme(DEFAULT_THEME_ID)).id).toBe('balloons');
  });

  it('keeps the plain theme selectable', async () => {
    expect(isThemeId('plain')).toBe(true);
    expect((await loadTheme('plain')).id).toBe('plain');
  });

  it('offers the bubble wrap theme in settings', async () => {
    expect(isThemeId('bubblewrap')).toBe(true);
    expect((await loadTheme('bubblewrap')).id).toBe('bubblewrap');
    expect(THEME_OPTIONS.map((option) => option.id)).toContain('bubblewrap');
  });

  it('rejects unknown ids', () => {
    expect(isThemeId('nope')).toBe(false);
    expect(Object.keys(THEME_LOADERS).sort()).toEqual(['balloons', 'bubblewrap', 'plain']);
  });
});
