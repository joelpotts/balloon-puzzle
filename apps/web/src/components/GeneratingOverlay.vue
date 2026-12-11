<script setup lang="ts">
import ModalDialog from './ModalDialog.vue';
import UiButton from './ui/UiButton.vue';

interface Props {
  /** What the status line says. */
  title?: string;
  /** `spinner` is the default; `bar` swaps it for a striped indeterminate bar under the title. */
  indicator?: 'spinner' | 'bar';
}

const { title = 'Creating puzzle…', indicator = 'spinner' } = defineProps<Props>();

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
        v-if="indicator === 'spinner'"
        class="spinner"
        aria-hidden="true"
      ></span>
      {{ title }}
    </p>
    <div
      v-if="indicator === 'bar'"
      class="bar"
      aria-hidden="true"
    ></div>
    <UiButton
      :size="44"
      @click="emit('cancel')"
    >
      Cancel
    </UiButton>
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

.bar {
  box-sizing: border-box;
  width: 100%;
  height: 1rem;
  margin-bottom: 1rem;
  border: var(--border);
  border-radius: 999px;
  background: repeating-linear-gradient(
    135deg,
    var(--color-accent) 0 8px,
    var(--color-paper) 8px 16px
  );
  background-size: 22.63px 22.63px;
  animation: slide 0.8s linear infinite;
}

@keyframes slide {
  to {
    background-position-x: 22.63px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .bar {
    animation: none;
  }
}
</style>
