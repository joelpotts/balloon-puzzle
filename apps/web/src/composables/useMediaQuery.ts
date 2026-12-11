import { getCurrentScope, onScopeDispose, ref } from 'vue';
import type { Ref } from 'vue';

/** The play screen's two-column layout starts here: 1024 px at the default font size (BP-50). */
export const DESKTOP_QUERY = '(min-width: 64rem)';

/** Looks a query up; the default is `window.matchMedia`. Tests pass a stub. */
export type MatchMedia = (query: string) => MediaQueryList | null;

function browserMatchMedia(query: string): MediaQueryList | null {
  return typeof window === 'undefined' || typeof window.matchMedia !== 'function'
    ? null
    : window.matchMedia(query);
}

/** Whether a CSS media query matches, kept up to date. `false` where `matchMedia` is missing. */
export function useMediaQuery(
  query: string,
  matchMedia: MatchMedia = browserMatchMedia,
): Ref<boolean> {
  const list = matchMedia(query);
  const matches = ref(list?.matches ?? false);
  if (list !== null) {
    const update = (event: MediaQueryListEvent): void => {
      matches.value = event.matches;
    };
    list.addEventListener('change', update);
    if (getCurrentScope() !== undefined) {
      onScopeDispose(() => list.removeEventListener('change', update));
    }
  }
  return matches;
}

/** Whether the screen is wide enough for the desktop layout. */
export function useIsDesktop(matchMedia?: MatchMedia): Ref<boolean> {
  return useMediaQuery(DESKTOP_QUERY, matchMedia);
}
