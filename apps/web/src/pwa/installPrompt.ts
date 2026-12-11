import { computed, readonly, ref, shallowRef } from 'vue';
import type { ComputedRef, Ref } from 'vue';

/**
 * The non-standard event Chromium fires when the app can be installed. It is not in TypeScript's
 * DOM types, so only the parts used here are declared.
 */
export interface BeforeInstallPromptEvent extends Event {
  /** Shows the browser's install dialog. Can be called once per event. */
  prompt: () => Promise<void>;
  /** Settles when the player has answered the install dialog. */
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform?: string }>;
}

/** Which help sentence fits a browser that cannot show the install dialog from a button. */
export const InstallHelpKind = {
  /** iPhone and iPad, in Safari or any other iOS browser. */
  Ios: 'ios',
  /** Safari on a Mac (not a Chromium browser). */
  MacSafari: 'mac-safari',
  /** Firefox, or Chrome and Edge before the install event has fired. */
  Browser: 'browser',
} as const;
export type InstallHelpKind = (typeof InstallHelpKind)[keyof typeof InstallHelpKind];

/** The sentence shown for each kind of manual install help. */
export const INSTALL_HELP_TEXT: Readonly<Record<InstallHelpKind, string>> = {
  [InstallHelpKind.Ios]: 'In Safari, tap Share, then Add to Home Screen.',
  [InstallHelpKind.MacSafari]: 'In Safari, choose File, then Add to Dock.',
  [InstallHelpKind.Browser]:
    "Use your browser's menu to install this app. In Chrome or Edge, look for Install in the address bar or menu.",
};

/** The parts of `navigator` that pick the help sentence. */
export interface UserAgentInfo {
  userAgent: string;
  maxTouchPoints: number;
}

/** The browser features the install prompt needs, injectable so tests need no real browser. */
export interface InstallEnvironment {
  /** Where `beforeinstallprompt` and `appinstalled` are fired (`window`), or null when absent. */
  target: EventTarget | null;
  /** `window.matchMedia`, or null when absent. */
  matchMedia: ((query: string) => { matches: boolean }) | null;
  /** iOS Safari's `navigator.standalone`; anything but `true` counts as not installed. */
  navigatorStandalone: unknown;
  userAgentInfo: UserAgentInfo;
}

const STANDALONE_QUERY = '(display-mode: standalone)';
const NOT_SAFARI = /Chrome|Chromium|CriOS|FxiOS|Edg|OPR|Android/;

/**
 * Picks the manual install instructions from the user agent. A user agent is good enough here:
 * a wrong guess only shows a less helpful sentence.
 */
export function pickInstallHelp({ userAgent, maxTouchPoints }: UserAgentInfo): InstallHelpKind {
  if (/iPhone|iPad|iPod/.test(userAgent)) {
    return InstallHelpKind.Ios;
  }
  const isMac = userAgent.includes('Macintosh');
  // iPadOS asks for desktop sites by default and then reports itself as a Mac with a touch screen.
  if (isMac && maxTouchPoints > 1) {
    return InstallHelpKind.Ios;
  }
  if (isMac && userAgent.includes('Safari') && !NOT_SAFARI.test(userAgent)) {
    return InstallHelpKind.MacSafari;
  }
  return InstallHelpKind.Browser;
}

/** True when the app runs as an installed app (own window or home-screen icon). Never throws. */
export function detectStandalone(
  env: Pick<InstallEnvironment, 'matchMedia' | 'navigatorStandalone'>,
): boolean {
  if (env.navigatorStandalone === true) {
    return true;
  }
  try {
    return env.matchMedia?.(STANDALONE_QUERY).matches === true;
  } catch {
    return false;
  }
}

/** The real browser's features; each piece is null or empty where it is missing. */
function browserEnvironment(): InstallEnvironment {
  const hasWindow = typeof window !== 'undefined';
  const hasNavigator = typeof navigator !== 'undefined';
  return {
    target: hasWindow ? window : null,
    matchMedia:
      hasWindow && typeof window.matchMedia === 'function' ? window.matchMedia.bind(window) : null,
    navigatorStandalone: hasNavigator
      ? (navigator as Navigator & { standalone?: unknown }).standalone
      : undefined,
    userAgentInfo: {
      userAgent: hasNavigator ? navigator.userAgent : '',
      maxTouchPoints: hasNavigator ? navigator.maxTouchPoints : 0,
    },
  };
}

// Module-level state, shared by every caller, because the browser fires `beforeinstallprompt` once
// and often before the Settings page is opened.
const deferredEvent = shallowRef<BeforeInstallPromptEvent | null>(null);
const isInstalled = ref(false);
const helpKind = ref<InstallHelpKind>(InstallHelpKind.Browser);
let removeListeners: (() => void) | null = null;

/** Removes the listeners and forgets everything. Used by tests and by a repeated `init`. */
export function resetInstallPrompt(): void {
  removeListeners?.();
  removeListeners = null;
  deferredEvent.value = null;
  isInstalled.value = false;
  helpKind.value = InstallHelpKind.Browser;
}

/**
 * Starts listening for `beforeinstallprompt` and `appinstalled`. Call it once at app start-up. A
 * second call replaces the first. Does nothing where there is no event target.
 */
export function initInstallPrompt(env: InstallEnvironment = browserEnvironment()): void {
  resetInstallPrompt();
  isInstalled.value = detectStandalone(env);
  helpKind.value = pickInstallHelp(env.userAgentInfo);
  const target = env.target;
  if (target === null) {
    return;
  }
  const handleBeforeInstallPrompt = (event: Event): void => {
    // Stops the browser's own mini-infobar; the Settings page offers the install instead.
    event.preventDefault();
    deferredEvent.value = event as BeforeInstallPromptEvent;
  };
  const handleAppInstalled = (): void => {
    isInstalled.value = true;
    deferredEvent.value = null;
  };
  target.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
  target.addEventListener('appinstalled', handleAppInstalled);
  removeListeners = () => {
    target.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    target.removeEventListener('appinstalled', handleAppInstalled);
  };
}

/** Shows the browser's install dialog and waits for the answer. The event is single-use. */
async function promptInstall(): Promise<void> {
  const event = deferredEvent.value;
  if (event === null) {
    return;
  }
  try {
    await event.prompt();
    await event.userChoice;
  } finally {
    deferredEvent.value = null;
  }
}

/** What `useInstallPrompt()` returns. */
export interface UseInstallPrompt {
  /** True when the browser offered to install the app and it is not installed yet. */
  canPrompt: ComputedRef<boolean>;
  /** True when the app already runs installed, or was installed during this visit. */
  isInstalled: Readonly<Ref<boolean>>;
  /** Which manual instructions apply when `canPrompt` is false. */
  helpKind: Readonly<Ref<InstallHelpKind>>;
  /** Opens the browser's install dialog (does nothing without `canPrompt`). */
  promptInstall: () => Promise<void>;
}

/** The shared install state; the listeners are started by `initInstallPrompt()` in `main.ts`. */
export function useInstallPrompt(): UseInstallPrompt {
  return {
    canPrompt: computed(() => deferredEvent.value !== null && !isInstalled.value),
    isInstalled: readonly(isInstalled),
    helpKind: readonly(helpKind),
    promptInstall,
  };
}
