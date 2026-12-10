<script setup lang="ts">
import UiButton from './ui/UiButton.vue';
import UiCard from './ui/UiCard.vue';

const emit = defineEmits<{
  dismiss: [];
}>();
</script>

<template>
  <UiCard
    class="first-run-card"
    variant="highlight"
    labelledBy="first-run-title"
  >
    <h2
      id="first-run-title"
      class="first-run-title"
    >
      New here?
    </h2>
    <p class="first-run-text">Learn in 1 minute.</p>
    <p class="first-run-actions">
      <RouterLink
        class="first-run-link"
        to="/help"
      >
        Learn how to play
      </RouterLink>
      <UiButton
        class="first-run-dismiss"
        @click="emit('dismiss')"
      >
        Dismiss
      </UiButton>
    </p>
  </UiCard>
</template>

<style scoped>
.first-run-title {
  margin: 0 0 0.25rem;
  font-size: var(--text-section);
}

.first-run-text {
  margin: 0 0 0.75rem;
}

.first-run-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.625rem;
  margin: 0;
}

/* The link looks like a button; the UI button set has no link variant yet. */
.first-run-link {
  display: inline-flex;
  align-items: center;
  min-height: 3rem;
  padding: 0 1.125rem;
  border: var(--border);
  border-radius: var(--radius-control);
  background: var(--color-ink);
  box-shadow: 3px 3px 0 var(--color-accent);
  color: var(--color-paper);
  font-weight: 700;
  text-decoration: none;
}
</style>
