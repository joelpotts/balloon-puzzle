<script setup lang="ts">
import { computed } from 'vue';

import { capitalize } from './board/boardLabels';
import ModalDialog from './ModalDialog.vue';
import { useTheme } from '../composables/useTheme';

const emit = defineEmits<{
  close: [];
}>();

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
  <ModalDialog
    labelledBy="keyboard-help-title"
    @close="emit('close')"
  >
    <h2
      id="keyboard-help-title"
      class="help-title"
    >
      Keyboard shortcuts
    </h2>
    <dl class="help-list">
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
    <button
      type="button"
      @click="emit('close')"
    >
      Close
    </button>
  </ModalDialog>
</template>

<style scoped>
.help-title {
  margin-top: 0;
  font-size: 1.25rem;
}

.help-list {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 0.25rem 1rem;
  margin: 0 0 1rem;
}

.help-list dd {
  margin: 0;
}

kbd {
  font-family: inherit;
  font-weight: 600;
}

button {
  min-height: 2.75rem;
  padding: 0 1rem;
}
</style>
