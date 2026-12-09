<script setup lang="ts">
import { computed } from 'vue';

import { useTheme } from '../composables/useTheme';
import type { PieceAction } from './board/pieceAction';

/** The tool a touch tap uses: `primary` removes, `secondary` marks as kept. */
const tool = defineModel<PieceAction>({ required: true });

const { strings } = useTheme();

function capitalise(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

const options = computed(() => [
  { action: 'primary' as const, label: capitalise(strings.value.remove) },
  { action: 'secondary' as const, label: capitalise(strings.value.keep) },
]);
</script>

<template>
  <div
    class="tool-toggle"
    role="group"
    aria-label="Touch tool"
  >
    <button
      v-for="option in options"
      :key="option.action"
      type="button"
      class="tool-toggle-button"
      :class="{ 'tool-toggle-button--active': tool === option.action }"
      :aria-pressed="tool === option.action"
      @click="tool = option.action"
    >
      <span aria-hidden="true">{{ tool === option.action ? '● ' : '○ ' }}</span>{{ option.label }}
    </button>
  </div>
</template>

<style scoped>
.tool-toggle {
  display: inline-flex;
  border: 2px solid var(--page-fg);
  border-radius: 0.5rem;
  overflow: hidden;
}

.tool-toggle-button {
  min-width: 5rem;
  min-height: 2.75rem;
  padding: 0 0.75rem;
  border: 0;
  background: var(--page-bg);
  color: var(--page-fg);
  font: inherit;
  cursor: pointer;
}

.tool-toggle-button--active {
  background: var(--page-fg);
  color: var(--page-bg);
  font-weight: 700;
}
</style>
