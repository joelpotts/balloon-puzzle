<script setup lang="ts">
import { computed, watch } from 'vue';

import { useStartPuzzle } from '../../composables/useStartPuzzle';
import { isOffered } from '../../newPuzzle/offered';
import { TIERS, useSettingsStore } from '../../stores/settingsStore';
import GeneratingOverlay from '../GeneratingOverlay.vue';
import PlayIcon from '../play/PlayIcon.vue';
import UiButton from '../ui/UiButton.vue';
import UiCard from '../ui/UiCard.vue';
import DifficultyPicker from './DifficultyPicker.vue';
import SizePicker from './SizePicker.vue';

/** Boards this big or bigger get the "bigger screen" note (PLAN §6.9). */
const LARGE_SIZE_FROM = 11;

const { settings } = useSettingsStore();
const { isOverlayVisible, failureMessage, start, cancel } = useStartPuzzle();

const isLargeSize = computed(() => settings.lastSize >= LARGE_SIZE_FROM);

/** "8×8 medium", used by the Start label and the generating title. */
const puzzleName = computed(() => `${settings.lastSize}×${settings.lastSize} ${settings.lastTier}`);
const startLabel = computed(() => `Make a ${puzzleName.value} puzzle`);
const generatingTitle = computed(() => `Making a ${puzzleName.value} puzzle…`);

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
    <h2 id="new-puzzle-title">Make a new puzzle</h2>
    <SizePicker v-model="settings.lastSize" />
    <UiCard
      v-if="isLargeSize"
      as="div"
      class="size-note"
    >
      <PlayIcon
        name="screen"
        :size="22"
      />
      Best on a bigger screen. On a phone the squares get small.
    </UiCard>
    <DifficultyPicker
      v-model="settings.lastTier"
      :size="settings.lastSize"
    />
    <UiButton
      class="start-button"
      type="submit"
      variant="primary"
      :size="56"
    >
      {{ startLabel }}
    </UiButton>
    <p
      v-if="failureMessage !== null"
      class="failure"
      role="alert"
    >
      {{ failureMessage }}
    </p>
    <GeneratingOverlay
      v-if="isOverlayVisible"
      :title="generatingTitle"
      indicator="bar"
      @cancel="cancel"
    />
  </form>
</template>

<style scoped>
.new-puzzle-panel {
  display: grid;
  gap: 1.125rem;
}

h2 {
  margin: 0;
  font-size: var(--text-section);
}

/* A flat paper note with a dashed border, as in the play screen's analysis note. */
.size-note.ui-card {
  display: flex;
  align-items: center;
  gap: 0.625rem;
  padding: 0.625rem 0.75rem;
  border-style: dashed;
  box-shadow: none;
  font-size: 0.9375rem;
}

.start-button {
  width: 100%;
  font-size: 1.1875rem;
}

.failure {
  margin: 0;
  font-weight: 600;
}
</style>
