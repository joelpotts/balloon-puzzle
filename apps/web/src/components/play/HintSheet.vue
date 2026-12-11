<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue';

import type { Board } from '@game/engine';

import { useTheme } from '../../composables/useTheme';
import { HINT_CLOSE_LABEL, HINT_DISMISS_LABEL, hintSheetText } from '../../hints/hintSheetText';
import type { HintView } from '../../hints/hintSheetText';
import UiButton from '../ui/UiButton.vue';
import UiIconButton from '../ui/UiIconButton.vue';
import UiSheet from '../ui/UiSheet.vue';
import PlayIcon from './PlayIcon.vue';

interface Props {
  hint: HintView;
  board: Board;
  /** Desktop: a card in the right column, not a sheet docked to the bottom edge. */
  card?: boolean;
}

const { hint, board, card = false } = defineProps<Props>();

const emit = defineEmits<{
  apply: [];
  reveal: [];
  check: [];
  close: [];
  /** The sheet's height in px, so the toast can sit above it. */
  resize: [heightPx: number];
}>();

const { strings } = useTheme();
const content = useTemplateRef<HTMLElement>('content');

const text = computed(() => hintSheetText(hint, board, strings.value));
const hasAction = computed(() => text.value.action !== null);

function handleAction(): void {
  const action = text.value.action;
  if (action === null) {
    return;
  }
  if (action.kind === 'apply') {
    emit('apply');
  } else if (action.kind === 'reveal') {
    emit('reveal');
  } else {
    emit('check');
  }
}

/**
 * The sheet covers the controls that opened it, so focus moves to its first button. Each time
 * the outcome changes ("Show me" removes its own button) focus moves again, never to the page.
 */
async function focusFirstAction(): Promise<void> {
  await nextTick();
  content.value?.querySelector<HTMLElement>('.hint-sheet__action, .hint-sheet__dismiss')?.focus();
}

let observer: ResizeObserver | undefined;

onMounted(() => {
  void focusFirstAction();
  const element = content.value;
  // A card in the page does not cover the toast, so only the docked sheet reports its height.
  if (!card && typeof ResizeObserver !== 'undefined' && element !== null) {
    // The sheet is the content plus its padding, so a change of the content is a change of the sheet.
    observer = new ResizeObserver(() => {
      emit('resize', Math.round(element.parentElement?.getBoundingClientRect().height ?? 0));
    });
    observer.observe(element);
  }
});

onBeforeUnmount(() => observer?.disconnect());

watch(() => text.value.title, focusFirstAction);
</script>

<template>
  <UiSheet
    :class="['hint-sheet', { 'hint-sheet--card': card }]"
    :modal="false"
    label="Hint"
    labelledBy="hint-sheet-title"
    @close="emit('close')"
  >
    <div
      ref="content"
      class="hint-sheet__content"
    >
      <div class="hint-sheet__head">
        <span
          class="hint-sheet__bulb"
          aria-hidden="true"
        >
          <PlayIcon
            name="hint"
            :size="20"
          />
        </span>
        <h2
          id="hint-sheet-title"
          class="hint-sheet__title"
        >
          {{ text.title }}
        </h2>
        <UiIconButton
          :label="HINT_CLOSE_LABEL"
          @click="emit('close')"
        >
          <PlayIcon
            name="close"
            :size="20"
          />
        </UiIconButton>
      </div>
      <p class="hint-sheet__body">{{ text.body }}</p>
      <div :class="['hint-sheet__actions', { 'hint-sheet__actions--single': !hasAction }]">
        <UiButton
          v-if="text.action !== null"
          class="hint-sheet__action"
          variant="primary"
          @click="handleAction"
        >
          {{ text.action.label }}
        </UiButton>
        <UiButton
          class="hint-sheet__dismiss"
          @click="emit('close')"
        >
          {{ HINT_DISMISS_LABEL }}
        </UiButton>
      </div>
    </div>
  </UiSheet>
</template>

<style scoped>
/* Docked to the bottom edge over the controls; the board above stays visible. */
.ui-sheet.hint-sheet {
  position: fixed;
  inset-inline: 0;
  bottom: 0;
  z-index: 15;
  box-sizing: border-box;
  width: 100%;
  max-width: 40rem;
  margin-inline: auto;
  padding: 1rem 1rem calc(1.5rem + env(safe-area-inset-bottom, 0px));
}

/* Desktop: a card in the right column, in the flow, with all four corners rounded. */
.ui-sheet.hint-sheet--card {
  position: static;
  max-width: none;
  margin-inline: 0;
  padding: 1rem 1.25rem;
  border-bottom: var(--border);
  border-radius: var(--radius-card);
}

.hint-sheet__content {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.hint-sheet__head {
  display: flex;
  align-items: center;
  gap: 0.625rem;
}

.hint-sheet__bulb {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 2.25rem;
  height: 2.25rem;
  box-sizing: border-box;
  border: var(--border);
  border-radius: var(--radius-control);
  background: var(--color-highlight);
}

.hint-sheet__title {
  flex: 1;
  margin: 0;
  font-size: 1.375rem;
  font-weight: 700;
  letter-spacing: -0.01em;
}

.hint-sheet__body {
  margin: 0;
  font-size: var(--text-body);
  line-height: 1.45;
}

.hint-sheet__actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.625rem;
}

.hint-sheet__actions--single {
  grid-template-columns: 1fr;
}
</style>
