<script setup lang="ts">
import { computed } from 'vue';

import { useTheme } from '../composables/useTheme';
import { capitalize } from './board/boardLabels';

const { strings } = useTheme();

/** Every keyboard binding of the play screen (PLAN §6.4), in display order. */
const bindings = computed(() => [
  { keys: 'Arrow keys', action: 'Move between pieces' },
  { keys: 'Home, End', action: 'First or last piece in the row' },
  { keys: 'Page Up, Page Down', action: 'First or last piece in the column' },
  { keys: 'Space, Enter', action: `${capitalize(strings.value.remove)} or restore a piece` },
  { keys: 'K, .', action: `Mark or unmark a piece as ${strings.value.kept}` },
  { keys: 'Backspace, Delete', action: 'Clear a piece' },
  { keys: 'Ctrl+Z or Cmd+Z', action: 'Undo' },
  { keys: 'Ctrl+Shift+Z, Cmd+Shift+Z or Ctrl+Y', action: 'Redo' },
  { keys: 'H', action: 'Hint' },
  { keys: 'C', action: 'Check' },
  { keys: 'R', action: 'Reset the puzzle' },
  { keys: '?', action: 'Show this help' },
]);
</script>

<template>
  <dl class="shortcut-list">
    <template
      v-for="binding in bindings"
      :key="binding.keys"
    >
      <dt>
        <kbd>{{ binding.keys }}</kbd>
      </dt>
      <dd>{{ binding.action }}</dd>
    </template>
  </dl>
</template>

<style scoped>
.shortcut-list {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 0.25rem 1rem;
  margin: 0 0 1rem;
}

.shortcut-list dd {
  margin: 0;
}

/* One column on phones: two columns squeeze the descriptions to a few letters per line. */
@media (max-width: 599px) {
  .shortcut-list {
    grid-template-columns: 1fr;
    gap: 0;
  }

  .shortcut-list dd {
    margin-bottom: 0.5rem;
  }
}

kbd {
  font-family: inherit;
  font-weight: 600;
}
</style>
