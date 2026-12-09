import { computed, inject } from 'vue';
import type { ComputedRef, InjectionKey, Ref } from 'vue';

import type { Theme, ThemeStrings } from '../themes/types';

/**
 * Injection key under which `ThemeProvider` provides the active theme.
 * The value is `null` until the theme has loaded; the provider renders no content until then.
 */
export const THEME_KEY: InjectionKey<Ref<Theme | null>> = Symbol('theme');

/** What `useTheme()` returns. */
export interface UseTheme {
  theme: ComputedRef<Theme>;
  strings: ComputedRef<ThemeStrings>;
}

/** Access to the active theme. Must be used below `ThemeProvider`. */
export function useTheme(): UseTheme {
  const provided = inject(THEME_KEY);
  if (provided === undefined) {
    throw new Error('useTheme() needs a ThemeProvider above it.');
  }
  const theme = computed(() => {
    if (provided.value === null) {
      throw new Error('useTheme() was called before the theme finished loading.');
    }
    return provided.value;
  });
  return { theme, strings: computed(() => theme.value.strings) };
}
