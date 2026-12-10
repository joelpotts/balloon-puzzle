<script setup lang="ts">
import { computed, ref } from 'vue';

import { useTheme } from '../../composables/useTheme';
import type { PieceAction } from '../board/pieceAction';
import ModalDialog from '../ModalDialog.vue';
import UiButton from '../ui/UiButton.vue';
import UiChoiceGroup from '../ui/UiChoiceGroup.vue';
import type { ChoiceOption } from '../ui/choiceOption';
import PlayIcon from './PlayIcon.vue';
import { capitalise } from './toolStatus';

interface Props {
  canUndo: boolean;
  canRedo: boolean;
  canReset: boolean;
  /** Check and Hint need the solution, which the worker proves unique; they stay off until then. */
  canAssist: boolean;
  /** The tool row only matters in "tool" input mode; cycle mode has one tap action. */
  showToolRow: boolean;
}

const { canReset } = defineProps<Props>();

const emit = defineEmits<{
  undo: [];
  redo: [];
  reset: [];
  check: [];
  hint: [];
}>();

const tool = defineModel<PieceAction>('tool', { required: true });

const { strings } = useTheme();

const toolOptions = computed<ChoiceOption<PieceAction>[]>(() => [
  { value: 'primary', label: capitalise(strings.value.remove) },
  { value: 'secondary', label: capitalise(strings.value.keep) },
]);

const isConfirmingReset = ref(false);

/** Opens the "Start over?" dialog, as the R shortcut does. Nothing happens with no moves. */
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
  <div class="play-controls">
    <div
      v-if="showToolRow"
      class="tool-row"
    >
      <span
        id="tool-label"
        class="tool-label"
      >
        Tap to
      </span>
      <UiChoiceGroup
        v-model="tool"
        class="tool-choice"
        labelledBy="tool-label"
        selectedVariant="accent"
        :options="toolOptions"
        :columns="2"
      >
        <template #option="{ option }">
          <span class="tool-option">
            <PlayIcon
              :name="option.value === 'primary' ? 'burst' : 'pin'"
              :size="20"
            />
            {{ option.label }}
          </span>
        </template>
      </UiChoiceGroup>
    </div>
    <div class="action-row">
      <UiButton
        class="action"
        :disabled="!canUndo"
        @click="emit('undo')"
      >
        <template #icon><PlayIcon name="undo" /></template>
        Undo
      </UiButton>
      <UiButton
        class="action"
        :disabled="!canRedo"
        @click="emit('redo')"
      >
        <template #icon><PlayIcon name="redo" /></template>
        Redo
      </UiButton>
      <UiButton
        class="action"
        :disabled="!canReset"
        @click="askReset"
      >
        <template #icon><PlayIcon name="reset" /></template>
        Reset
      </UiButton>
      <UiButton
        class="action"
        aria-label="Check for mistakes"
        aria-keyshortcuts="C"
        :disabled="!canAssist"
        @click="emit('check')"
      >
        <template #icon><PlayIcon name="check" /></template>
        Check
      </UiButton>
      <UiButton
        class="action"
        variant="highlight"
        aria-keyshortcuts="H"
        :disabled="!canAssist"
        @click="emit('hint')"
      >
        <template #icon><PlayIcon name="hint" /></template>
        Hint
      </UiButton>
    </div>
    <ModalDialog
      v-if="isConfirmingReset"
      labelledBy="reset-dialog-title"
      @close="isConfirmingReset = false"
    >
      <h2
        id="reset-dialog-title"
        class="confirm-title"
      >
        Start over?
      </h2>
      <p class="confirm-text">
        This clears every move on the board. You can undo it straight after.
      </p>
      <div class="confirm-actions">
        <UiButton @click="isConfirmingReset = false">Cancel</UiButton>
        <UiButton
          variant="ink"
          @click="handleConfirmReset"
        >
          Clear board
        </UiButton>
      </div>
    </ModalDialog>
  </div>
</template>

<style scoped>
.play-controls {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.tool-row {
  display: flex;
  align-items: center;
  gap: 0.625rem;
}

.tool-label {
  flex: none;
  width: 3.25rem;
  font-size: var(--text-label);
  font-weight: 700;
  letter-spacing: 0.08em;
  line-height: 1.1;
  text-transform: uppercase;
}

.tool-choice {
  flex: 1;
  gap: 0.625rem;
}

.tool-choice :deep(.ui-choice) {
  min-height: 3rem;
  padding: 0 0.75rem;
  font-size: 1.0625rem;
}

.tool-option {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
}

.action-row {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 0.5rem;
}

/* Icon above the label: the UI button's row layout turned into a column. */
.action-row .action {
  flex-direction: column;
  gap: 0.25rem;
  min-height: 3.75rem;
  padding: 0;
  font-size: var(--text-label);
}

.confirm-title {
  margin: 0 0 0.75rem;
  font-size: 1.5rem;
}

.confirm-text {
  margin: 0 0 1rem;
}

.confirm-actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.625rem;
}
</style>
