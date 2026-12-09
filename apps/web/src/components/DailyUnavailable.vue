<script setup lang="ts">
import { useStartPuzzle } from '../composables/useStartPuzzle';
import { useSettingsStore } from '../stores/settingsStore';
import GeneratingOverlay from './GeneratingOverlay.vue';

interface Props {
  /** True for today's puzzle, false for an archive date. */
  isToday: boolean;
}

const { isToday } = defineProps<Props>();

const { settings } = useSettingsStore();
const { isOverlayVisible, failureMessage, start, cancel } = useStartPuzzle();

// PLAN §7.3: never fall back to generating the daily in the browser; offer free play instead.
function handleRandomPuzzle(): void {
  void start(settings.lastSize, settings.lastTier);
}
</script>

<template>
  <div class="daily-unavailable">
    <p role="alert">
      {{ isToday ? "Today's puzzle isn't available yet" : "This puzzle isn't available" }}
    </p>
    <button
      type="button"
      @click="handleRandomPuzzle"
    >
      Play a random puzzle
    </button>
    <p
      v-if="failureMessage !== null"
      role="alert"
    >
      {{ failureMessage }}
    </p>
    <GeneratingOverlay
      v-if="isOverlayVisible"
      @cancel="cancel"
    />
  </div>
</template>

<style scoped>
button {
  min-height: 2.75rem;
  padding: 0 1rem;
}
</style>
