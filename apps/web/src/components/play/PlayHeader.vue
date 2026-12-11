<script setup lang="ts">
import { computed } from 'vue';

import { formatElapsed, formatElapsedWords } from '../../composables/useGameTimer';
import UiButton from '../ui/UiButton.vue';
import UiIconButton from '../ui/UiIconButton.vue';
import PlayIcon from './PlayIcon.vue';
import PlayTitle from './PlayTitle.vue';

interface Props {
  /** The small uppercase line above the title: "Daily #4" or "Puzzle"; on desktop the meta line. */
  label: string;
  /** The page's `h1`: the daily's date, or the puzzle size. */
  title: string;
  elapsedMs: number;
  /** The "Show timer" setting. The timer counts either way. */
  showTimer: boolean;
  /** Desktop: a larger heading, and "Share puzzle" as a text button. */
  desktop?: boolean;
  /** What a screen reader says for `label` when the written text reads badly. */
  spokenLabel?: string | undefined;
}

const { elapsedMs, desktop = false, spokenLabel = undefined } = defineProps<Props>();

const emit = defineEmits<{
  sharePuzzle: [];
}>();

const timeText = computed(() => formatElapsed(elapsedMs));
// Not live: the label is rewritten every second, and a timer role never announces by itself.
const timeLabel = computed(() => `Time played: ${formatElapsedWords(elapsedMs)}`);
</script>

<template>
  <div :class="['play-header', { 'play-header--desktop': desktop }]">
    <PlayTitle
      :label="label"
      :title="title"
      :spokenLabel="spokenLabel"
      :size="desktop ? 'large' : 'default'"
    />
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
      <UiButton
        v-if="desktop"
        :size="44"
        @click="emit('sharePuzzle')"
      >
        Share puzzle
      </UiButton>
      <UiIconButton
        v-else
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

.play-header--desktop {
  flex-wrap: wrap;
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
