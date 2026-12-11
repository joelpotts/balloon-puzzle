<script setup lang="ts">
import { computed, ref } from 'vue';

import { currentPlatformIsApple, shortcutHints } from '../../a11y/platform';
import { useTheme } from '../../composables/useTheme';
import { otherAction } from '../board/pieceAction';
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
  /** Desktop: "Click to", a help line, text-only buttons with their shortcut keys. */
  desktop?: boolean;
  /** Which key the shortcut hints show (⌘ or Ctrl); the browser's platform unless a test says. */
  isApple?: boolean;
}

const { canReset, desktop = false, isApple = currentPlatformIsApple() } = defineProps<Props>();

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

const keys = computed(() => shortcutHints(isApple));
/** What each verb the tool row offers is, in the theme's words. */
function actionVerb(action: PieceAction): string {
  return action === 'primary' ? strings.value.remove : strings.value.keep;
}

/** "Click pops. Right-click keeps." in the theme's words, following the tool chosen. */
const toolHelp = computed(
  () => `Click ${actionVerb(tool.value)}s. Right-click ${actionVerb(otherAction(tool.value))}s.`,
);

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
  <div :class="['play-controls', { 'play-controls--desktop': desktop }]">
    <div
      v-if="showToolRow"
      class="tool-row"
    >
      <span
        id="tool-label"
        class="tool-label"
      >
        {{ desktop ? 'Click to' : 'Tap to' }}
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
              v-if="!desktop"
              :name="option.value === 'primary' ? 'burst' : 'pin'"
              :size="20"
            />
            {{ option.label }}
          </span>
        </template>
      </UiChoiceGroup>
      <p
        v-if="desktop"
        class="tool-help"
      >
        {{ toolHelp }}
      </p>
    </div>
    <div class="action-row">
      <UiButton
        class="action"
        :disabled="!canUndo"
        @click="emit('undo')"
      >
        <template
          v-if="!desktop"
          #icon
        >
          <PlayIcon name="undo" />
        </template>
        Undo
        <kbd
          v-if="desktop"
          class="action__key"
          aria-hidden="true"
        >
          {{ keys.undo }}
        </kbd>
      </UiButton>
      <UiButton
        class="action"
        :disabled="!canRedo"
        @click="emit('redo')"
      >
        <template
          v-if="!desktop"
          #icon
        >
          <PlayIcon name="redo" />
        </template>
        Redo
        <kbd
          v-if="desktop"
          class="action__key"
          aria-hidden="true"
        >
          {{ keys.redo }}
        </kbd>
      </UiButton>
      <UiButton
        class="action"
        :disabled="!canReset"
        @click="askReset"
      >
        <template
          v-if="!desktop"
          #icon
        >
          <PlayIcon name="reset" />
        </template>
        Reset
        <kbd
          v-if="desktop"
          class="action__key"
          aria-hidden="true"
        >
          {{ keys.reset }}
        </kbd>
      </UiButton>
      <UiButton
        class="action"
        :aria-label="desktop ? undefined : 'Check for mistakes'"
        aria-keyshortcuts="C"
        :disabled="!canAssist"
        @click="emit('check')"
      >
        <template
          v-if="!desktop"
          #icon
        >
          <PlayIcon name="check" />
        </template>
        Check
        <kbd
          v-if="desktop"
          class="action__key"
          aria-hidden="true"
        >
          {{ keys.check }}
        </kbd>
      </UiButton>
      <UiButton
        class="action"
        variant="highlight"
        aria-keyshortcuts="H"
        :disabled="!canAssist"
        @click="emit('hint')"
      >
        <template
          v-if="!desktop"
          #icon
        >
          <PlayIcon name="hint" />
        </template>
        Hint
        <kbd
          v-if="desktop"
          class="action__key"
          aria-hidden="true"
        >
          {{ keys.hint }}
        </kbd>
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

/* Desktop: one row of text buttons, each with its key cap beside the label. */
.play-controls--desktop .tool-row {
  flex-wrap: wrap;
  gap: 0.75rem;
}

.play-controls--desktop .tool-label {
  width: auto;
}

.play-controls--desktop .tool-choice {
  flex: none;
  display: flex;
  gap: 0.625rem;
}

.play-controls--desktop .tool-choice :deep(.ui-choice) {
  padding: 0 1.375rem;
}

.tool-help {
  margin: 0;
  font-size: 0.9375rem;
  line-height: 1.4;
}

.play-controls--desktop .action-row {
  gap: 0.625rem;
}

.play-controls--desktop .action-row .action {
  flex-direction: row;
  flex-wrap: wrap;
  gap: 0.25rem 0.5rem;
  min-height: 3.5rem;
  padding: 0 0.5rem;
  font-size: 1rem;
}

.action__key {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 1.375rem;
  height: 1.375rem;
  box-sizing: border-box;
  padding: 0 0.3125rem;
  border: 1.5px solid var(--color-ink);
  border-radius: 5px;
  background: var(--color-paper);
  font-family: inherit;
  font-size: 0.75rem;
  font-weight: 700;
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
