<script setup lang="ts">
const emit = defineEmits<{
  dismiss: [];
}>();
</script>

<template>
  <section
    class="first-run-card"
    aria-labelledby="first-run-title"
  >
    <h2 id="first-run-title">New here?</h2>
    <p>Learn in 1 minute.</p>
    <p class="first-run-actions">
      <RouterLink
        class="first-run-link"
        to="/help"
      >
        Learn how to play
      </RouterLink>
      <button
        type="button"
        class="first-run-dismiss"
        @click="emit('dismiss')"
      >
        Dismiss
      </button>
    </p>
  </section>
</template>

<style scoped>
.first-run-card {
  padding: 0.75rem 1rem;
  border: 3px solid var(--accent);
  border-radius: 0.5rem;
}

h2 {
  margin-top: 0;
}

.first-run-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-bottom: 0;
}

.first-run-link,
.first-run-dismiss {
  display: inline-flex;
  align-items: center;
  min-height: 2.75rem;
  padding: 0 1rem;
  border: 2px solid var(--page-fg);
  border-radius: 0.5rem;
  background: var(--page-bg);
  color: var(--page-fg);
  font: inherit;
  cursor: pointer;
}
</style>
