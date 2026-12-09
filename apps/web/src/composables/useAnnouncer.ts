import { nextTick, readonly, ref } from 'vue';
import type { Ref } from 'vue';

/** What the shared live region currently says; `LiveRegion` in `App.vue` renders it. */
const message = ref('');

/** What `useAnnouncer()` returns. */
export interface UseAnnouncer {
  /** The text of the live region. Read-only: write through `announce`. */
  message: Readonly<Ref<string>>;
  /** Makes screen readers say `text` politely. The same text twice in a row is said twice. */
  announce: (text: string) => void;
}

/** Writes `text` to the app's single polite live region. */
function announce(text: string): void {
  if (message.value === text) {
    // Screen readers only react to a change, so empty the region for one render first.
    message.value = '';
    void nextTick(() => {
      message.value = text;
    });
    return;
  }
  message.value = text;
}

/** Access to the shared live region. Every announcement in the app goes through it. */
export function useAnnouncer(): UseAnnouncer {
  return { message: readonly(message), announce };
}
