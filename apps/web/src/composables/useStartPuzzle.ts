import { onBeforeUnmount, ref } from 'vue';
import { useRouter } from 'vue-router';

import type { Tier } from '@game/engine';

import { useEngineWorker } from '../engine/useEngineWorker';
import { randomSeed } from '../newPuzzle/randomSeed';
import { useGameStore } from '../stores/gameStore';

/** A request that takes longer than this shows the "Creating puzzle…" overlay. */
export const OVERLAY_DELAY_MS = 150;

/**
 * Generates a random puzzle in the worker and opens it (PLAN §6.6). The solution and grade the
 * worker already found are handed to the game store so the play screen does not analyse again.
 */
export function useStartPuzzle() {
  const router = useRouter();
  const engine = useEngineWorker();
  const game = useGameStore();

  const isGenerating = ref(false);
  const isOverlayVisible = ref(false);
  const failureMessage = ref<string | null>(null);
  let overlayTimer: ReturnType<typeof setTimeout> | null = null;

  function stopOverlayTimer(): void {
    if (overlayTimer !== null) {
      clearTimeout(overlayTimer);
      overlayTimer = null;
    }
    isOverlayVisible.value = false;
  }

  async function start(size: number, tier: Tier): Promise<void> {
    if (isGenerating.value) {
      return;
    }
    isGenerating.value = true;
    failureMessage.value = null;
    overlayTimer = setTimeout(() => {
      isOverlayVisible.value = true;
    }, OVERLAY_DELAY_MS);
    try {
      const { code, solution, grade } = await engine.generate(randomSeed(), { size, tier });
      game.handOffAnalysis(code, { solution, grade });
      stopOverlayTimer();
      isGenerating.value = false;
      await router.push(`/p/${code}`);
    } catch (error) {
      stopOverlayTimer();
      isGenerating.value = false;
      const failure = error as { code?: string; message?: string };
      if (failure.code !== 'CANCELLED') {
        failureMessage.value = failure.message ?? 'Could not create a puzzle.';
      }
    }
  }

  function cancel(): void {
    engine.cancel();
  }

  // Leaving the screen by any route (a header link, the back button) also stops the work.
  onBeforeUnmount(() => {
    if (isGenerating.value) {
      engine.cancel();
    }
    stopOverlayTimer();
  });

  return { isGenerating, isOverlayVisible, failureMessage, start, cancel };
}
