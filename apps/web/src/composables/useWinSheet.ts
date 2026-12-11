import { ref, watch } from 'vue';
import type { Ref } from 'vue';

import { useGameStore } from '../stores/gameStore';

/** What {@link useWinSheet} returns. */
export interface UseWinSheet {
  isOpen: Ref<boolean>;
  close: () => void;
}

/**
 * Whether the win sheet is open. It opens only when the player's own move wins the puzzle that is
 * already on screen. Loading a puzzle that was finished earlier (a reload, or a daily that finishes
 * loading after the screen opened) also turns `locked` on, but the puzzle key changes with it, so
 * the player sees the solved bar instead.
 */
export function useWinSheet(): UseWinSheet {
  const game = useGameStore();
  const isOpen = ref(false);

  watch(
    () => ({ key: game.puzzleKey, isLocked: game.locked }),
    (now, before) => {
      isOpen.value = now.isLocked && !before.isLocked && now.key === before.key;
    },
  );

  function close(): void {
    isOpen.value = false;
  }

  return { isOpen, close };
}
