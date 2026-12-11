import { effectScope } from 'vue';
import { describe, expect, it, vi } from 'vitest';

import { DESKTOP_QUERY, useIsDesktop, useMediaQuery } from './useMediaQuery';
import type { MatchMedia } from './useMediaQuery';

/** A stand-in media query list that tests can flip. */
function fakeMedia(initial: boolean) {
  let listener: ((event: MediaQueryListEvent) => void) | null = null;
  const removeEventListener = vi.fn();
  const list = {
    matches: initial,
    addEventListener: vi.fn((_type: string, next: (event: MediaQueryListEvent) => void) => {
      listener = next;
    }),
    removeEventListener,
  } as unknown as MediaQueryList;
  const matchMedia: MatchMedia = vi.fn(() => list);
  return {
    removeEventListener,
    matchMedia,
    flip(matches: boolean) {
      listener?.({ matches } as MediaQueryListEvent);
    },
  };
}

describe('useMediaQuery', () => {
  it('starts with the current match and follows changes', () => {
    const media = fakeMedia(false);
    const scope = effectScope();

    const matches = scope.run(() => useMediaQuery('(min-width: 10rem)', media.matchMedia));

    expect(matches?.value).toBe(false);
    media.flip(true);
    expect(matches?.value).toBe(true);
  });

  it('stops listening when its scope ends', () => {
    const media = fakeMedia(true);
    const scope = effectScope();
    scope.run(() => useMediaQuery('(min-width: 10rem)', media.matchMedia));

    scope.stop();

    expect(media.removeEventListener).toHaveBeenCalled();
  });

  it('is false where matchMedia is missing', () => {
    const matches = useMediaQuery('(min-width: 10rem)', () => null);

    expect(matches.value).toBe(false);
  });
});

describe('useIsDesktop', () => {
  it('asks for 64rem and up', () => {
    const media = fakeMedia(true);

    const isDesktop = useIsDesktop(media.matchMedia);

    expect(media.matchMedia).toHaveBeenCalledWith(DESKTOP_QUERY);
    expect(DESKTOP_QUERY).toBe('(min-width: 64rem)');
    expect(isDesktop.value).toBe(true);
  });
});
