<script setup lang="ts">
import ModalDialog from './ModalDialog.vue';

const emit = defineEmits<{
  cancel: [];
}>();
</script>

<template>
  <ModalDialog
    labelledBy="generating-title"
    @close="emit('cancel')"
  >
    <p
      id="generating-title"
      class="generating-title"
      role="status"
    >
      <span
        class="spinner"
        aria-hidden="true"
      ></span>
      Creating puzzle…
    </p>
    <button
      type="button"
      @click="emit('cancel')"
    >
      Cancel
    </button>
  </ModalDialog>
</template>

<style scoped>
.generating-title {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  margin-top: 0;
  font-size: 1.25rem;
}

.spinner {
  flex: none;
  width: 1.25rem;
  height: 1.25rem;
  border: 3px solid currentcolor;
  border-top-color: transparent;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

button {
  min-height: 2.75rem;
  padding: 0 1rem;
}
</style>
