import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  InstallHelpKind,
  detectStandalone,
  initInstallPrompt,
  pickInstallHelp,
  resetInstallPrompt,
  useInstallPrompt,
} from './installPrompt';
import type { BeforeInstallPromptEvent, InstallEnvironment } from './installPrompt';

afterEach(resetInstallPrompt);

const DESKTOP_CHROME =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';

function makeEnvironment(overrides: Partial<InstallEnvironment> = {}): InstallEnvironment {
  return {
    target: new EventTarget(),
    matchMedia: () => ({ matches: false }),
    navigatorStandalone: undefined,
    userAgentInfo: { userAgent: DESKTOP_CHROME, maxTouchPoints: 0 },
    ...overrides,
  };
}

function makePromptEvent(outcome: 'accepted' | 'dismissed' = 'accepted') {
  const event = new Event('beforeinstallprompt', { cancelable: true });
  const prompt = vi.fn(() => Promise.resolve());
  const userChoice = Promise.resolve({ outcome });
  return { event: Object.assign(event, { prompt, userChoice }), prompt };
}

describe('initInstallPrompt and useInstallPrompt', () => {
  it('captures the event, calls preventDefault and flips canPrompt', () => {
    const env = makeEnvironment();
    initInstallPrompt(env);
    const { canPrompt } = useInstallPrompt();
    expect(canPrompt.value).toBe(false);

    const { event } = makePromptEvent();
    env.target?.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(true);
    expect(canPrompt.value).toBe(true);
  });

  it('shares the captured event with a caller that asks later', () => {
    const env = makeEnvironment();
    initInstallPrompt(env);
    env.target?.dispatchEvent(makePromptEvent().event);

    expect(useInstallPrompt().canPrompt.value).toBe(true);
  });

  it('prompts, awaits the choice and clears the event, whatever the outcome', async () => {
    for (const outcome of ['accepted', 'dismissed'] as const) {
      const env = makeEnvironment();
      initInstallPrompt(env);
      const { event, prompt } = makePromptEvent(outcome);
      env.target?.dispatchEvent(event);
      const { canPrompt, promptInstall } = useInstallPrompt();

      await promptInstall();

      expect(prompt).toHaveBeenCalledOnce();
      expect(canPrompt.value).toBe(false);
    }
  });

  it('clears the event even when prompt() rejects', async () => {
    const env = makeEnvironment();
    initInstallPrompt(env);
    const { event } = makePromptEvent();
    (event as BeforeInstallPromptEvent).prompt = () => Promise.reject(new Error('no'));
    env.target?.dispatchEvent(event);
    const { canPrompt, promptInstall } = useInstallPrompt();

    await expect(promptInstall()).rejects.toThrow('no');

    expect(canPrompt.value).toBe(false);
  });

  it('does nothing when promptInstall is called without an event', async () => {
    initInstallPrompt(makeEnvironment());
    await expect(useInstallPrompt().promptInstall()).resolves.toBeUndefined();
  });

  it('appinstalled sets isInstalled and drops the event', () => {
    const env = makeEnvironment();
    initInstallPrompt(env);
    env.target?.dispatchEvent(makePromptEvent().event);
    const { canPrompt, isInstalled } = useInstallPrompt();

    env.target?.dispatchEvent(new Event('appinstalled'));

    expect(isInstalled.value).toBe(true);
    expect(canPrompt.value).toBe(false);
  });

  it('knows it runs installed from the display-mode media query', () => {
    initInstallPrompt(makeEnvironment({ matchMedia: () => ({ matches: true }) }));
    expect(useInstallPrompt().isInstalled.value).toBe(true);
  });

  it('knows it runs installed from iOS navigator.standalone', () => {
    initInstallPrompt(makeEnvironment({ navigatorStandalone: true }));
    expect(useInstallPrompt().isInstalled.value).toBe(true);
  });

  it('does not offer the prompt when already installed', () => {
    const env = makeEnvironment({ matchMedia: () => ({ matches: true }) });
    initInstallPrompt(env);
    env.target?.dispatchEvent(makePromptEvent().event);
    expect(useInstallPrompt().canPrompt.value).toBe(false);
  });

  it('stops listening after a reset', () => {
    const env = makeEnvironment();
    initInstallPrompt(env);
    resetInstallPrompt();
    env.target?.dispatchEvent(makePromptEvent().event);
    expect(useInstallPrompt().canPrompt.value).toBe(false);
  });

  it('never throws without matchMedia, a target or navigator', () => {
    expect(() =>
      initInstallPrompt(
        makeEnvironment({
          target: null,
          matchMedia: null,
          userAgentInfo: { userAgent: '', maxTouchPoints: 0 },
        }),
      ),
    ).not.toThrow();
    expect(useInstallPrompt().isInstalled.value).toBe(false);
  });

  it('never throws with the default environment when navigator and matchMedia are missing', () => {
    vi.stubGlobal('navigator', undefined);
    vi.stubGlobal('matchMedia', undefined);
    try {
      expect(() => initInstallPrompt()).not.toThrow();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('detectStandalone', () => {
  it('is false when matchMedia is missing or throws', () => {
    expect(detectStandalone({ matchMedia: null, navigatorStandalone: undefined })).toBe(false);
    expect(
      detectStandalone({
        matchMedia: () => {
          throw new Error('boom');
        },
        navigatorStandalone: false,
      }),
    ).toBe(false);
  });
});

describe('pickInstallHelp', () => {
  const MAC_SAFARI =
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15';
  const cases: [string, string, number, InstallHelpKind][] = [
    [
      'iPhone Safari',
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
      5,
      InstallHelpKind.Ios,
    ],
    [
      'iPhone Chrome',
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/126.0.0.0 Mobile/15E148 Safari/604.1',
      5,
      InstallHelpKind.Ios,
    ],
    ['iPad asking for the desktop site', MAC_SAFARI, 5, InstallHelpKind.Ios],
    ['Safari on a Mac', MAC_SAFARI, 0, InstallHelpKind.MacSafari],
    [
      'Chrome on a Mac',
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36',
      0,
      InstallHelpKind.Browser,
    ],
    [
      'Firefox',
      'Mozilla/5.0 (X11; Linux x86_64; rv:130.0) Gecko/20100101 Firefox/130.0',
      0,
      InstallHelpKind.Browser,
    ],
    ['Chrome on Linux', DESKTOP_CHROME, 0, InstallHelpKind.Browser],
    ['no navigator', '', 0, InstallHelpKind.Browser],
  ];

  it.each(cases)('%s', (_name, userAgent, maxTouchPoints, expected) => {
    expect(pickInstallHelp({ userAgent, maxTouchPoints })).toBe(expected);
  });
});
