<script setup lang="ts">
interface Props {
  text: string;
  /** A logical step is open, so Apply can make its moves. */
  canApply: boolean;
  /** A mistake blocks the hint and has not been shown yet. */
  canReveal: boolean;
}

defineProps<Props>();

const emit = defineEmits<{
  apply: [];
  reveal: [];
  close: [];
}>();
</script>

<template>
  <section
    class="hint-banner"
    aria-label="Hint"
    @keydown.esc.stop="emit('close')"
  >
    <p class="hint-text">{{ text }}</p>
    <div class="hint-actions">
      <button
        v-if="canApply"
        type="button"
        @click="emit('apply')"
      >
        Apply
      </button>
      <button
        v-if="canReveal"
        type="button"
        @click="emit('reveal')"
      >
        Show me
      </button>
      <button
        type="button"
        @click="emit('close')"
      >
        Close
      </button>
    </div>
  </section>
</template>

<style scoped>
.hint-banner {
  max-width: 32rem;
  margin: 0.75rem auto;
  padding: 0.75rem 1rem;
  border: 3px solid var(--accent);
  border-left-style: double;
  border-radius: 0.5rem;
  background: var(--page-bg);
  color: var(--page-fg);
}

.hint-text {
  margin: 0 0 0.75rem;
}

.hint-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.hint-actions button {
  min-width: 4rem;
  min-height: 2.75rem;
  padding: 0 0.75rem;
  border: 2px solid var(--page-fg);
  border-radius: 0.5rem;
  background: var(--page-bg);
  color: var(--page-fg);
  font: inherit;
  cursor: pointer;
}
</style>
