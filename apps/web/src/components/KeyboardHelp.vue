<script setup lang="ts">
import ModalDialog from './ModalDialog.vue';
import ShortcutList from './ShortcutList.vue';

const emit = defineEmits<{
  close: [];
}>();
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
    <ShortcutList />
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

button {
  min-height: 2.75rem;
  padding: 0 1rem;
}
</style>
