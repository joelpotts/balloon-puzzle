<script setup lang="ts">
import { computed } from 'vue';

interface Props {
  /** The label of the piece that has keyboard focus, or `null` when none has. */
  focusedLabel: string | null;
  /** The latest announcement; shown when no piece has keyboard focus. */
  text: string;
}

const { focusedLabel, text } = defineProps<Props>();

const shown = computed(() => (focusedLabel === null ? text : `Focused: ${focusedLabel}`));
</script>

<template>
  <div
    class="status-card-slot"
    aria-hidden="true"
  >
    <!-- Visible text only: a screen reader reads the focused piece's label itself, and LiveRegion speaks every move, so a live card would say each twice. -->
    <p
      v-if="shown !== ''"
      class="status-card"
    >
      {{ shown }}
    </p>
  </div>
</template>

<style scoped>
/* Reserves the card's two lines, so the controls below do not move when the first message arrives. */
.status-card-slot {
  min-height: 4.5rem;
}

.status-card {
  display: -webkit-box;
  margin: 0;
  padding: 0.75rem 0.875rem;
  overflow: hidden;
  border: var(--border);
  border-radius: var(--radius-control);
  background: var(--color-paper);
  font-size: 1rem;
  line-height: 1.4;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
}
</style>
