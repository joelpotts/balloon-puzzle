import { ref } from 'vue';
import type { Ref } from 'vue';

import { INTRO_DISMISSED_KEY, hasAppData, save } from '../persistence/storage';

/** What {@link useFirstRun} returns. */
export interface UseFirstRun {
  /** True until the player uses the app or dismisses the "New here?" card (BP-34). */
  isFirstRun: Ref<boolean>;
  dismiss: () => void;
}

/** Whether to show the first-run card. It is read once, when the screen opens. */
export function useFirstRun(): UseFirstRun {
  const isFirstRun = ref(!hasAppData());

  function dismiss(): void {
    isFirstRun.value = false;
    save(INTRO_DISMISSED_KEY, true);
  }

  return { isFirstRun, dismiss };
}
