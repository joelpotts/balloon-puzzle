import { describe, expect, it } from 'vitest';

import { shouldShowInstallReminder } from './useInstallReminder';
import type { InstallReminderContext } from './useInstallReminder';

const SHOWN: InstallReminderContext = {
  isHome: true,
  isPlayable: true,
  isFirstRun: false,
  isInstalled: false,
  isDismissed: false,
};

describe('shouldShowInstallReminder', () => {
  it('shows above a playable board on the home route', () => {
    expect(shouldShowInstallReminder(SHOWN)).toBe(true);
  });

  it.each([
    ['not on the home route (archive daily, code puzzle, other page)', { isHome: false }],
    ['the daily is creating, failed or not started', { isPlayable: false }],
    ['the first-run card is showing', { isFirstRun: true }],
    ['the app is installed', { isInstalled: true }],
    ['it was dismissed', { isDismissed: true }],
  ])('is hidden when %s', (_name, change) => {
    expect(shouldShowInstallReminder({ ...SHOWN, ...change })).toBe(false);
  });
});
