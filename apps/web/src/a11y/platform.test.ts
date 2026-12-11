import { describe, expect, it } from 'vitest';

import { currentPlatformIsApple, isApplePlatform, shortcutHints } from './platform';

describe('isApplePlatform', () => {
  it('is true for macOS and iOS', () => {
    expect(isApplePlatform({ platform: 'MacIntel' })).toBe(true);
    expect(isApplePlatform({ userAgentData: { platform: 'macOS' } })).toBe(true);
    expect(isApplePlatform({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)' })).toBe(true);
  });

  it('is false for Windows, Linux and Android', () => {
    expect(isApplePlatform({ platform: 'Win32' })).toBe(false);
    expect(isApplePlatform({ userAgentData: { platform: 'Linux' } })).toBe(false);
    expect(isApplePlatform({ userAgent: 'Mozilla/5.0 (Linux; Android 14)' })).toBe(false);
  });

  it('prefers the client hint over the old platform string', () => {
    expect(isApplePlatform({ userAgentData: { platform: 'Windows' }, platform: 'MacIntel' })).toBe(
      false,
    );
  });

  it('is false with no navigator information', () => {
    expect(isApplePlatform(undefined)).toBe(false);
    expect(isApplePlatform({})).toBe(false);
  });
});

describe('currentPlatformIsApple', () => {
  it('does not throw where navigator is missing', () => {
    const original = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
    Object.defineProperty(globalThis, 'navigator', { value: undefined, configurable: true });
    try {
      expect(currentPlatformIsApple()).toBe(false);
    } finally {
      if (original !== undefined) {
        Object.defineProperty(globalThis, 'navigator', original);
      }
    }
  });
});

describe('shortcutHints', () => {
  it('shows ⌘ on Apple platforms', () => {
    expect(shortcutHints(true)).toEqual({
      undo: '⌘Z',
      redo: '⇧⌘Z',
      reset: 'R',
      check: 'C',
      hint: 'H',
    });
  });

  it('shows Ctrl elsewhere', () => {
    const hints = shortcutHints(false);

    expect(hints.undo).toBe('Ctrl Z');
    expect(hints.redo).toBe('Ctrl ⇧Z');
    expect(hints.reset).toBe('R');
  });
});
