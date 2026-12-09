<script setup lang="ts">
import { onMounted, useTemplateRef } from 'vue';

interface Props {
  /** Id of the element inside the dialog that names it. */
  labelledBy: string;
}

defineProps<Props>();

const emit = defineEmits<{
  close: [];
}>();

const dialog = useTemplateRef<HTMLDialogElement>('dialog');

// A native modal <dialog> traps focus, makes the rest of the page inert and closes on Escape.
onMounted(() => {
  dialog.value?.showModal();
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
  border: 2px solid var(--page-fg);
  border-radius: 0.75rem;
  background: var(--page-bg);
  color: var(--page-fg);
}

.modal-dialog::backdrop {
  background: rgb(0 0 0 / 50%);
}
</style>
