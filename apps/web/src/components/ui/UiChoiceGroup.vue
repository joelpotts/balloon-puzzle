<script setup lang="ts" generic="T extends string | number">
import { computed, useId, useTemplateRef } from 'vue';

import { useMotionReduced } from '../../composables/useMotionReduced';
import type { ChoiceOption } from './choiceOption';

const {
  options,
  labelledBy,
  columns = undefined,
  selectedVariant = 'highlight',
  unavailableStyle = 'faded',
} = defineProps<{
  options: readonly ChoiceOption<T>[];
  /** Id of the element that names the group. */
  labelledBy: string;
  /** Number of columns; by default the options sit side by side and wrap. */
  columns?: number;
  /** Fill of the selected option. */
  selectedVariant?: 'highlight' | 'accent';
  /** How a disabled option looks: faded, or striped with a dashed border (not just a colour change). */
  unavailableStyle?: 'faded' | 'striped';
}>();

const model = defineModel<T>({ required: true });

const isReduced = useMotionReduced();
const groupId = useId();
const group = useTemplateRef<HTMLElement>('group');

function isEnabled(option: ChoiceOption<T>): boolean {
  return option.disabled !== true;
}

/** The one option in the tab order: the selected one, or the first enabled one. */
const tabStopValue = computed<T | undefined>(() => {
  const selected = options.find((option) => option.value === model.value && isEnabled(option));
  return (selected ?? options.find(isEnabled))?.value;
});

function noteId(index: number): string {
  return `${groupId}-note-${index}`;
}

function describedBy(option: ChoiceOption<T>, index: number): string | undefined {
  return option.description !== undefined || option.disabledReason !== undefined
    ? noteId(index)
    : undefined;
}

function noteOf(option: ChoiceOption<T>): string | undefined {
  return option.disabled === true && option.disabledReason !== undefined
    ? option.disabledReason
    : option.description;
}

function select(option: ChoiceOption<T>): void {
  if (isEnabled(option)) {
    model.value = option.value;
  }
}

/** Index of the next enabled option from `from` in `step` direction, wrapping round. */
function nextEnabledIndex(from: number, step: 1 | -1): number {
  for (let offset = 1; offset <= options.length; offset++) {
    const index = (((from + step * offset) % options.length) + options.length) % options.length;
    if (isEnabled(options[index]!)) {
      return index;
    }
  }
  return from;
}

function moveTo(index: number): void {
  const option = options[index];
  if (option === undefined) {
    return;
  }
  select(option);
  group.value?.querySelectorAll<HTMLElement>('[role="radio"]')[index]?.focus();
}

function handleKeydown(event: KeyboardEvent, index: number): void {
  const targets: Record<string, number> = {
    ArrowRight: nextEnabledIndex(index, 1),
    ArrowDown: nextEnabledIndex(index, 1),
    ArrowLeft: nextEnabledIndex(index, -1),
    ArrowUp: nextEnabledIndex(index, -1),
    Home: nextEnabledIndex(-1, 1),
    End: nextEnabledIndex(options.length, -1),
  };
  const target = targets[event.key];
  if (target !== undefined) {
    event.preventDefault();
    moveTo(target);
  }
}
</script>

<template>
  <div
    ref="group"
    role="radiogroup"
    :aria-labelledby="labelledBy"
    :class="['ui-choice-group', { 'ui-choice-group--columns': columns !== undefined }]"
    :style="columns === undefined ? undefined : { '--ui-columns': columns }"
  >
    <button
      v-for="(option, index) in options"
      :key="option.value"
      type="button"
      role="radio"
      :aria-checked="option.value === model"
      :aria-disabled="isEnabled(option) ? undefined : 'true'"
      :aria-describedby="describedBy(option, index)"
      :tabindex="option.value === tabStopValue ? 0 : -1"
      :class="[
        'ui-choice',
        {
          'ui-choice--selected': option.value === model,
          'ui-choice--accent': selectedVariant === 'accent',
          'ui-choice--disabled': !isEnabled(option),
          'ui-choice--striped': !isEnabled(option) && unavailableStyle === 'striped',
          'ui-choice--still': isReduced,
        },
      ]"
      @click="select(option)"
      @keydown="handleKeydown($event, index)"
    >
      <slot
        name="option"
        :option="option"
        :selected="option.value === model"
      >
        <span class="ui-choice__label">{{ option.label }}</span>
      </slot>
      <span
        v-if="noteOf(option) !== undefined"
        :id="noteId(index)"
        class="ui-choice__note"
      >
        {{ noteOf(option) }}
      </span>
    </button>
  </div>
</template>

<style scoped>
.ui-choice-group {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
}

.ui-choice-group--columns {
  display: grid;
  grid-template-columns: repeat(var(--ui-columns), minmax(0, 1fr));
}

.ui-choice {
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.25rem;
  min-height: 2.75rem;
  padding: 0.5rem 1rem;
  border: var(--border);
  border-radius: var(--radius-control);
  background: var(--color-paper);
  box-shadow: var(--shadow-control);
  color: var(--color-ink);
  font-weight: 700;
  line-height: 1.2;
  text-align: center;
  cursor: pointer;
  transition:
    transform 80ms ease,
    box-shadow 80ms ease;
}

.ui-choice:hover:not(.ui-choice--disabled):not(.ui-choice--selected) {
  transform: translate(-1px, -1px);
  box-shadow: var(--shadow-control-hover);
}

/* The selected option stays pressed: moved into its shadow, filled, with a double border. */
.ui-choice--selected {
  background: var(--color-highlight);
  box-shadow: inset 0 0 0 2px var(--color-paper);
  transform: translate(3px, 3px);
}

.ui-choice--selected.ui-choice--accent {
  background: var(--color-accent);
}

.ui-choice--disabled {
  box-shadow: none;
  opacity: 0.4;
  cursor: not-allowed;
}

.ui-choice--striped {
  border: 2px dashed var(--color-muted);
  background: var(--hatch-unavailable);
  opacity: 1;
}

.ui-choice--still,
.ui-choice--still:hover:not(.ui-choice--disabled),
.ui-choice--still.ui-choice--selected {
  transition: none;
}

.ui-choice--still:hover:not(.ui-choice--disabled):not(.ui-choice--selected),
.ui-choice--still.ui-choice--selected {
  transform: none;
}

.ui-choice__note {
  font-size: var(--text-label);
  font-weight: 500;
}
</style>
