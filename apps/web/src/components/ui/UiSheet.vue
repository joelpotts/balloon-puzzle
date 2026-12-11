<script setup lang="ts">
import ModalDialog from '../ModalDialog.vue';

interface Props {
  /** True: a modal dialog (focus trap, Escape, focus returns). False: a plain region. */
  modal: boolean;
  /** Id of the element inside the sheet that names it. */
  labelledBy: string;
  variant?: 'paper' | 'highlight';
  /** A fixed accessible name for a plain region; it replaces `labelledBy` there. */
  label?: string;
}

const { modal, labelledBy, variant = 'paper', label = undefined } = defineProps<Props>();

const emit = defineEmits<{
  close: [];
}>();

function handleKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    emit('close');
  }
}
</script>

<template>
  <ModalDialog
    v-if="modal"
    :labelledBy="labelledBy"
    :class="['ui-sheet', 'ui-sheet--modal', `ui-sheet--${variant}`]"
    @close="emit('close')"
  >
    <slot />
  </ModalDialog>
  <section
    v-else
    :class="['ui-sheet', `ui-sheet--${variant}`]"
    :aria-label="label"
    :aria-labelledby="label === undefined ? labelledBy : undefined"
    @keydown="handleKeydown"
  >
    <slot />
  </section>
</template>

<style scoped>
.ui-sheet {
  padding: 1.25rem;
  border: var(--border);
  border-bottom: 0;
  border-radius: var(--radius-card) var(--radius-card) 0 0;
  background: var(--color-paper);
  box-shadow: var(--shadow-card);
  color: var(--color-ink);
}

.ui-sheet--highlight {
  background: var(--color-highlight);
}

/* The modal sheet is the dialog, docked to the bottom edge. */
.ui-sheet.ui-sheet--modal {
  width: 100%;
  max-width: 40rem;
  margin: auto auto 0;
  padding: 1.25rem;
  border-bottom: 0;
  border-radius: var(--radius-card) var(--radius-card) 0 0;
  box-shadow: var(--shadow-card);
}

.ui-sheet.ui-sheet--modal.ui-sheet--highlight {
  background: var(--color-highlight);
}
</style>
