<script setup lang="ts">
import { PLAY_ICON_PATHS } from './playIcons';
import type { PlayIconName } from './playIcons';

interface Props {
  name: PlayIconName;
  /** Width and height in px. */
  size?: number;
}

const { name, size = 22 } = defineProps<Props>();
</script>

<template>
  <svg
    class="play-icon"
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    aria-hidden="true"
    focusable="false"
  >
    <path
      v-for="path in PLAY_ICON_PATHS[name]"
      :key="path"
      :d="path"
    />
  </svg>
</template>

<style scoped>
.play-icon {
  flex: none;
  fill: none;
  stroke: currentColor;
  stroke-width: 2.25;
  stroke-linecap: round;
  stroke-linejoin: round;
}
</style>
