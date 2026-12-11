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
    <p class="first-run-label">New here?</p>
    <h2
      id="first-run-title"
      class="first-run-title"
    >
      Learn the game in a minute
    </h2>
    <p class="first-run-actions">
      <RouterLink
        class="first-run-link"
        to="/help#tutorial"
      >
        Start tutorial
      </RouterLink>
      <UiButton
        class="first-run-dismiss"
        :size="44"
        @click="emit('dismiss')"
      >
        Not now
      </UiButton>
    </p>
  </UiCard>
</template>

<style scoped>
.first-run-label {
  margin: 0;
  font-size: var(--text-label);
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.first-run-title {
  margin: 0.125rem 0 0.625rem;
  font-size: 1.25rem;
  line-height: 1.15;
}

.first-run-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.625rem;
  margin: 0;
}

.first-run-actions > * {
  flex: 1 1 0;
  justify-content: center;
}

/* The link looks like a button; the UI button set has no link variant yet. */
.first-run-link {
  display: inline-flex;
  align-items: center;
  min-height: 2.75rem;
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
