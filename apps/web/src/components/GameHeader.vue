<script setup lang="ts">
import { computed } from 'vue';

import { formatElapsed } from '../composables/useGameTimer';

interface Props {
  elapsedMs: number;
  /** The "Show timer" setting. The timer counts either way. */
  showTimer: boolean;
}

const { elapsedMs } = defineProps<Props>();

const text = computed(() => formatElapsed(elapsedMs));
</script>

<template>
  <p
    v-if="showTimer"
    class="game-header"
  >
    <span class="game-header-label">Time</span>
    <time class="game-header-time">{{ text }}</time>
  </p>
</template>

<style scoped>
.game-header {
  display: flex;
  justify-content: center;
  gap: 0.5rem;
  margin: 0.5rem 0;
  font-variant-numeric: tabular-nums;
}

.game-header-time {
  font-weight: 700;
}
</style>
