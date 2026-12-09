<script setup lang="ts">
import { computed, watch } from 'vue';

import GeneratingOverlay from '../GeneratingOverlay.vue';
import { useStartPuzzle } from '../../composables/useStartPuzzle';
import { isOffered } from '../../newPuzzle/offered';
import { TIERS, useSettingsStore } from '../../stores/settingsStore';
import DifficultyPicker from './DifficultyPicker.vue';
import SizePicker from './SizePicker.vue';

/** Boards bigger than this get the "bigger screen" note on narrow phones (PLAN §6.9). */
const LARGE_SIZE_FROM = 11;

const { settings } = useSettingsStore();
const { isOverlayVisible, failureMessage, start, cancel } = useStartPuzzle();

const isLargeSize = computed(() => settings.lastSize >= LARGE_SIZE_FROM);

// A size that does not offer the chosen difficulty moves the choice to the first one it does offer.
watch(
  () => settings.lastSize,
  (size) => {
    const firstOffered = TIERS.find((tier) => isOffered(size, tier));
    if (!isOffered(size, settings.lastTier) && firstOffered !== undefined) {
      settings.lastTier = firstOffered;
    }
  },
);

function handleSubmit(): void {
  void start(settings.lastSize, settings.lastTier);
}
</script>

<template>
  <form
    class="new-puzzle-panel"
    aria-labelledby="new-puzzle-title"
    @submit.prevent="handleSubmit"
  >
    <h2 id="new-puzzle-title">New puzzle</h2>
    <SizePicker v-model="settings.lastSize" />
    <DifficultyPicker
      v-model="settings.lastTier"
      :size="settings.lastSize"
    />
    <p
      v-if="isLargeSize"
      class="size-note"
    >
      Best on a bigger screen
    </p>
    <button
      type="submit"
      class="start-button"
    >
      Start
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
  </form>
</template>

<style scoped>
h2 {
  margin-top: 0;
}

.size-note {
  display: none;
  margin: 0 0 1rem;
}

/* Only narrow phones need the note (PLAN §6.9). */
@media (max-width: 399px) {
  .size-note {
    display: block;
  }
}

.start-button {
  min-height: 2.75rem;
  padding: 0 1.5rem;
}
</style>
