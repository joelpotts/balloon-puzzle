<script setup lang="ts">
import { computed } from 'vue';

import { DAILY_EPOCH } from '@game/engine';

import { useStartPuzzle } from '../composables/useStartPuzzle';
import { formatDailyDate } from '../daily/formatDaily';
import { useSettingsStore } from '../stores/settingsStore';
import GeneratingOverlay from './GeneratingOverlay.vue';

interface Props {
  /** `failed`: generating the daily failed or was cancelled. `notStarted`: the clock is before the first daily. */
  reason: 'failed' | 'notStarted';
  /** True for today's puzzle, false for an archive date. */
  isToday: boolean;
}

const { reason, isToday } = defineProps<Props>();

const emit = defineEmits<{
  retry: [];
}>();

const { settings } = useSettingsStore();
const { isOverlayVisible, failureMessage, start, cancel } = useStartPuzzle();

const message = computed(() => {
  if (reason === 'notStarted') {
    return `The first daily is on ${formatDailyDate(DAILY_EPOCH)}.`;
  }
  return isToday ? "Today's puzzle couldn't be made" : "This puzzle couldn't be made";
});

// PLAN §7.3: when the daily fails, offer another try and a free-play puzzle.
function handleRandomPuzzle(): void {
  void start(settings.lastSize, settings.lastTier);
}
</script>

<template>
  <div class="daily-unavailable">
    <p role="alert">{{ message }}</p>
    <button
      v-if="reason === 'failed'"
      type="button"
      @click="emit('retry')"
    >
      Retry
    </button>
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
.daily-unavailable {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem 1rem;
}

.daily-unavailable p {
  flex-basis: 100%;
  margin: 0;
}

button {
  min-height: 2.75rem;
  padding: 0 1rem;
}
</style>
