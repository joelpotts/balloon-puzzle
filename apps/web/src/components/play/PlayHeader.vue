<script setup lang="ts">
import { computed } from 'vue';

import { formatElapsed, formatElapsedWords } from '../../composables/useGameTimer';
import UiIconButton from '../ui/UiIconButton.vue';
import PlayIcon from './PlayIcon.vue';

interface Props {
  /** The small uppercase line above the title: "Daily #4" or "Puzzle". */
  label: string;
  /** The page's `h1`: the daily's date, or the puzzle size. */
  title: string;
  elapsedMs: number;
  /** The "Show timer" setting. The timer counts either way. */
  showTimer: boolean;
}

const { elapsedMs } = defineProps<Props>();

const emit = defineEmits<{
  sharePuzzle: [];
}>();

const timeText = computed(() => formatElapsed(elapsedMs));
// Not live: the label is rewritten every second, and a timer role never announces by itself.
const timeLabel = computed(() => `Time played: ${formatElapsedWords(elapsedMs)}`);
</script>

<template>
  <div class="play-header">
    <div class="play-header__title">
      <p class="play-header__label">{{ label }}</p>
      <h1 class="play-header__heading">{{ title }}</h1>
    </div>
    <div class="play-header__tools">
      <div
        v-if="showTimer"
        class="play-header__timer"
        role="timer"
        :aria-label="timeLabel"
      >
        <PlayIcon
          name="clock"
          :size="18"
        />
        <span class="tabular">{{ timeText }}</span>
      </div>
      <UiIconButton
        label="Share puzzle"
        @click="emit('sharePuzzle')"
      >
        <PlayIcon name="share" />
      </UiIconButton>
    </div>
  </div>
</template>

<style scoped>
.play-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 0.75rem;
}

.play-header__label {
  margin: 0;
  font-size: var(--text-label);
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.play-header__heading {
  margin: 0.125rem 0 0;
  font-size: 1.875rem;
  font-weight: 700;
  line-height: 1.05;
  letter-spacing: -0.02em;
}

.play-header__tools {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.play-header__timer {
  display: flex;
  align-items: center;
  gap: 0.375rem;
  height: 2.5rem;
  padding: 0 0.75rem;
  border: var(--border);
  border-radius: 999px;
  background: var(--color-paper);
  font-weight: 700;
}
</style>
