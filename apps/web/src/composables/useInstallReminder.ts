import { computed, ref } from 'vue';
import type { ComputedRef } from 'vue';

import { INSTALL_REMINDER_DISMISSED_KEY, load, save } from '../persistence/storage';
import { useInstallPrompt } from '../pwa/installPrompt';

/** What decides whether the install reminder shows above the daily. */
export interface InstallReminderContext {
  /** On the home route (`#/`), not an archive daily, a code puzzle or another page. */
  isHome: boolean;
  /** A playable board is on screen (not creating, failed or not started). */
  isPlayable: boolean;
  /** The "New here?" card is showing; the reminder waits for it to go. */
  isFirstRun: boolean;
  isInstalled: boolean;
  isDismissed: boolean;
}

/** The show/hide rules of the install reminder. */
export function shouldShowInstallReminder(context: InstallReminderContext): boolean {
  return (
    context.isHome &&
    context.isPlayable &&
    !context.isFirstRun &&
    !context.isInstalled &&
    !context.isDismissed
  );
}

/** What {@link useInstallReminder} returns. */
export interface UseInstallReminder {
  /** True when the reminder should show right now. */
  isShown: ComputedRef<boolean>;
  /** "Not now": hides the reminder for good. */
  dismiss: () => void;
}

/**
 * The install reminder's state. `screen` says what is on screen; the installed state comes from
 * the shared install module. The dismissal is read once, when the screen opens.
 */
export function useInstallReminder(
  screen: () => Pick<InstallReminderContext, 'isHome' | 'isPlayable' | 'isFirstRun'>,
): UseInstallReminder {
  const { isInstalled } = useInstallPrompt();
  const isDismissed = ref(
    load(INSTALL_REMINDER_DISMISSED_KEY, false, (value): value is boolean => value === true),
  );

  function dismiss(): void {
    isDismissed.value = true;
    save(INSTALL_REMINDER_DISMISSED_KEY, true);
  }

  const isShown = computed(() =>
    shouldShowInstallReminder({
      ...screen(),
      isInstalled: isInstalled.value,
      isDismissed: isDismissed.value,
    }),
  );

  return { isShown, dismiss };
}
