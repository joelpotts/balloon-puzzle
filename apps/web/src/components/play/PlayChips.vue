<script setup lang="ts">
import { computed } from 'vue';

import { useTheme } from '../../composables/useTheme';
import { difficultyDescription, difficultyLabel } from '../../daily/formatDaily';
import type { DifficultyInfo } from '../../daily/formatDaily';
import UiChip from '../ui/UiChip.vue';

interface Props {
  info: DifficultyInfo;
  /** The daily streak in days; `null` for puzzles that are not dailies. */
  streak: number | null;
}

const { info, streak } = defineProps<Props>();

const { strings } = useTheme();

const label = computed(() => difficultyLabel(info));
const description = computed(() => difficultyDescription(info));
const streakText = computed(() => `${streak ?? 0}-day streak`);
</script>

<template>
  <div class="play-chips">
    <!-- The spoken text says "harder half" for the "+", which a plain span could not carry in an aria-label. -->
    <UiChip variant="highlight">
      <span aria-hidden="true">{{ label }}</span>
      <span class="visually-hidden">{{ description }}</span>
    </UiChip>
    <UiChip v-if="streak !== null">
      <template #icon>{{ strings.streakGlyph }}</template>
      {{ streakText }}
    </UiChip>
  </div>
</template>

<style scoped>
.play-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}
</style>
