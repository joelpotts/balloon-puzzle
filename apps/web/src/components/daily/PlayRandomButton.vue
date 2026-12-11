<script setup lang="ts">
import { computed } from 'vue';

import { useStartPuzzle } from '../../composables/useStartPuzzle';
import { tierLabel } from '../../daily/formatDaily';
import { useSettingsStore } from '../../stores/settingsStore';
import GeneratingOverlay from '../GeneratingOverlay.vue';
import UiButton from '../ui/UiButton.vue';

interface Props {
  variant?: 'default' | 'primary';
  /** Adds the player's last size and difficulty under the label. */
  showLastChoice?: boolean;
}

const { variant = 'default', showLastChoice = false } = defineProps<Props>();

const { settings } = useSettingsStore();
const { isOverlayVisible, failureMessage, start, cancel } = useStartPuzzle();

const lastChoice = computed(
  () =>
    `${settings.lastSize}×${settings.lastSize} · ${tierLabel(settings.lastTier)}, your last choice`,
);

// PLAN §7.3: when the daily is not there, free play is the way out. Progress and failure stay
// as on New puzzle: the modal overlay and a message under the button.
function handleClick(): void {
  void start(settings.lastSize, settings.lastTier);
}
</script>

<template>
  <div class="play-random">
    <UiButton
      class="play-random__button"
      :variant="variant"
      :size="52"
      @click="handleClick"
    >
      <span class="play-random__content">
        <span>Play a random puzzle</span>
        <span
          v-if="showLastChoice"
          class="play-random__sub"
        >
          {{ lastChoice }}
        </span>
      </span>
    </UiButton>
    <p
      v-if="failureMessage !== null"
      class="play-random__failure"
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
.play-random {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.play-random__button {
  width: 100%;
  padding-block: 0.375rem;
  font-size: 1.125rem;
}

.play-random__content {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.125rem;
}

.play-random__sub {
  font-size: var(--text-label);
  font-weight: 500;
}

.play-random__failure {
  margin: 0;
}
</style>
