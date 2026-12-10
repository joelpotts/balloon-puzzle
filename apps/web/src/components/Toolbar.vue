<script setup lang="ts">
import { ref } from 'vue';

import type { PieceAction } from './board/pieceAction';
import ModalDialog from './ModalDialog.vue';
import ToolToggle from './ToolToggle.vue';

interface Props {
  canUndo: boolean;
  canRedo: boolean;
  canReset: boolean;
  /** Check and Hint need the solution, which the worker proves unique; they stay off until then. */
  canAssist: boolean;
  /** The tool toggle only matters in "tool" input mode. */
  showToolToggle: boolean;
}

const { canReset } = defineProps<Props>();

const emit = defineEmits<{
  undo: [];
  redo: [];
  reset: [];
  check: [];
  hint: [];
  sharePuzzle: [];
}>();

const tool = defineModel<PieceAction>('tool', { required: true });

const isConfirmingReset = ref(false);

/** Opens the "clear all moves?" dialog, as the R shortcut does. Nothing happens with no moves. */
function askReset(): void {
  if (canReset) {
    isConfirmingReset.value = true;
  }
}

defineExpose({ askReset });

function handleConfirmReset(): void {
  isConfirmingReset.value = false;
  emit('reset');
}
</script>

<template>
  <div
    class="toolbar"
    role="toolbar"
    aria-label="Puzzle tools"
  >
    <button
      type="button"
      :disabled="!canUndo"
      @click="emit('undo')"
    >
      Undo
    </button>
    <button
      type="button"
      :disabled="!canRedo"
      @click="emit('redo')"
    >
      Redo
    </button>
    <button
      type="button"
      :disabled="!canReset"
      @click="askReset"
    >
      Reset
    </button>
    <button
      type="button"
      aria-keyshortcuts="C"
      :disabled="!canAssist"
      @click="emit('check')"
    >
      Check
    </button>
    <button
      type="button"
      aria-keyshortcuts="H"
      :disabled="!canAssist"
      @click="emit('hint')"
    >
      Hint
    </button>
    <button
      type="button"
      @click="emit('sharePuzzle')"
    >
      Share puzzle
    </button>
    <ToolToggle
      v-if="showToolToggle"
      v-model="tool"
    />
    <ModalDialog
      v-if="isConfirmingReset"
      labelledBy="reset-dialog-title"
      @close="isConfirmingReset = false"
    >
      <h2
        id="reset-dialog-title"
        class="confirm-title"
      >
        Clear all your moves?
      </h2>
      <div class="confirm-actions">
        <button
          type="button"
          @click="handleConfirmReset"
        >
          Clear
        </button>
        <button
          type="button"
          @click="isConfirmingReset = false"
        >
          Cancel
        </button>
      </div>
    </ModalDialog>
  </div>
</template>

<style scoped>
.toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  margin: 0.75rem 0;
}

.toolbar button {
  min-width: 4rem;
  min-height: 2.75rem;
  padding: 0 0.75rem;
  border: 2px solid var(--page-fg);
  border-radius: 0.5rem;
  background: var(--page-bg);
  color: var(--page-fg);
  font: inherit;
  cursor: pointer;
}

.toolbar button:disabled {
  border-style: dashed;
  opacity: 0.5;
  cursor: default;
}

.confirm-title {
  margin-top: 0;
  font-size: 1.25rem;
}

.confirm-actions {
  display: flex;
  gap: 0.5rem;
}
</style>
