import type { Theme } from './types';

/** Theme ids the app knows, each loaded on demand. */
export const THEME_LOADERS = {
  balloons: () => import('./balloons').then((module) => module.balloonsTheme),
  bubblewrap: () => import('./bubblewrap').then((module) => module.bubblewrapTheme),
  plain: () => import('./plain').then((module) => module.plainTheme),
} as const satisfies Record<string, () => Promise<Theme>>;

export type ThemeId = keyof typeof THEME_LOADERS;

/** The theme used until another one is chosen. */
export const DEFAULT_THEME_ID: ThemeId = 'balloons';

/** Whether `value` names a registered theme. */
export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === 'string' && value in THEME_LOADERS;
}

/** Loads a theme by id. */
export function loadTheme(id: ThemeId): Promise<Theme> {
  return THEME_LOADERS[id]();
}

/** Theme ids with the name shown in the settings screen, in display order. */
export const THEME_OPTIONS: readonly { id: ThemeId; label: string }[] = [
  { id: 'balloons', label: 'Balloons' },
  { id: 'bubblewrap', label: 'Bubble wrap' },
  { id: 'plain', label: 'Plain' },
];
