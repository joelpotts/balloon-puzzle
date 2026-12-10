<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue';

interface Props {
  /** Id of the element inside the dialog that names it. */
  labelledBy: string;
}

defineProps<Props>();

const emit = defineEmits<{
  close: [];
}>();

const dialog = useTemplateRef<HTMLDialogElement>('dialog');

/** The element that had focus when the dialog opened; it gets focus back when the dialog closes. */
let opener: HTMLElement | null = null;

// A native modal <dialog> traps focus, makes the rest of the page inert and closes on Escape.
onMounted(() => {
  opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  dialog.value?.showModal();
});

// The parent removes the dialog from the page to close it, which would drop focus on <body>.
onBeforeUnmount(() => {
  dialog.value?.close();
  if (opener?.isConnected) {
    opener.focus();
  }
});

function handleCancel(event: Event): void {
  event.preventDefault();
  emit('close');
}
</script>

<template>
  <dialog
    ref="dialog"
    class="modal-dialog"
    :aria-labelledby="labelledBy"
    @cancel="handleCancel"
  >
    <slot />
  </dialog>
</template>

<style scoped>
.modal-dialog {
  max-width: min(24rem, calc(100vw - 2rem));
  padding: 1.5rem;
  border: var(--border);
  border-radius: var(--radius-dialog);
  background: var(--color-paper);
  box-shadow: var(--shadow-dialog);
  color: var(--color-ink);
}

.modal-dialog::backdrop {
  background: var(--scrim);
}
</style>
