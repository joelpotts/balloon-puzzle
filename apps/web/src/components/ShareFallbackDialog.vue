<script setup lang="ts">
import { onMounted, useTemplateRef } from 'vue';

import ModalDialog from './ModalDialog.vue';

interface Props {
  /** The text the player copies by hand. */
  text: string;
}

const { text } = defineProps<Props>();

const emit = defineEmits<{
  close: [];
}>();

const field = useTemplateRef<HTMLTextAreaElement>('field');

// Pre-selected so one Ctrl/Cmd+C copies everything. ModalDialog has already opened by now.
onMounted(() => {
  field.value?.select();
});
</script>

<template>
  <ModalDialog
    labelledBy="share-fallback-title"
    @close="emit('close')"
  >
    <h2
      id="share-fallback-title"
      tabindex="-1"
    >
      Copy this text
    </h2>
    <p>This browser can't share or copy for you. Copy the text below.</p>
    <textarea
      ref="field"
      class="share-fallback-text"
      readonly
      rows="6"
      aria-labelledby="share-fallback-title"
      :value="text"
    />
    <button
      type="button"
      @click="emit('close')"
    >
      Close
    </button>
  </ModalDialog>
</template>

<style scoped>
h2 {
  margin-top: 0;
}

.share-fallback-text {
  box-sizing: border-box;
  width: 100%;
  margin-bottom: 0.75rem;
  font: inherit;
}

button {
  min-height: 2.75rem;
  padding: 0 1rem;
}
</style>
