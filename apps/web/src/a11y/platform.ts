/** What `isApplePlatform` reads from `navigator`; every field is optional so tests can pass a stub. */
export interface PlatformInfo {
  userAgentData?: { platform?: string };
  platform?: string;
  userAgent?: string;
}

const APPLE_PATTERN = /Mac|iPhone|iPad|iPod/i;

/** True on macOS and iOS/iPadOS, where the shortcut key is ⌘ and not Ctrl. */
export function isApplePlatform(info: PlatformInfo | undefined): boolean {
  if (info === undefined) {
    return false;
  }
  const name = info.userAgentData?.platform ?? info.platform ?? info.userAgent ?? '';
  return APPLE_PATTERN.test(name);
}

/** The platform of this browser; `false` where there is no `navigator` (tests, server-side). */
export function currentPlatformIsApple(): boolean {
  return typeof navigator === 'undefined' ? false : isApplePlatform(navigator);
}

/** The key caps shown on the action buttons, written for the platform. */
export interface ShortcutHints {
  undo: string;
  redo: string;
  reset: string;
  check: string;
  hint: string;
}

/** "⌘Z" and "⇧⌘Z" on Apple platforms, "Ctrl Z" and "Ctrl ⇧Z" elsewhere (PLAN §6.4). */
export function shortcutHints(isApple: boolean): ShortcutHints {
  return {
    undo: isApple ? '⌘Z' : 'Ctrl Z',
    redo: isApple ? '⇧⌘Z' : 'Ctrl ⇧Z',
    reset: 'R',
    check: 'C',
    hint: 'H',
  };
}
