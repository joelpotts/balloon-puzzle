<script setup lang="ts">
import ShortcutList from '../ShortcutList.vue';
</script>

<template>
  <section
    id="keys"
    class="keys"
  >
    <details class="keys-card">
      <summary
        id="keys-title"
        class="keys-summary"
      >
        Keyboard shortcuts
        <svg
          class="keys-chevron"
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2.75"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </summary>
      <div class="keys-body">
        <ShortcutList />
      </div>
    </details>
  </section>
</template>

<style scoped>
.keys {
  scroll-margin-top: 1rem;
}

.keys-card {
  border: var(--border);
  border-radius: var(--radius-card);
  background: var(--color-paper);
  box-shadow: var(--shadow-card);
  color: var(--color-ink);
}

.keys-summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 3.25rem;
  box-sizing: border-box;
  padding: 0 1rem;
  border-radius: var(--radius-card);
  font-size: 1.125rem;
  font-weight: 700;
  list-style: none;
  cursor: pointer;
}

.keys-summary::-webkit-details-marker {
  display: none;
}

.keys-chevron {
  flex: none;
}

.keys-card[open] .keys-chevron {
  transform: rotate(180deg);
}

.keys-body {
  padding: 0.25rem 1rem 0.5rem;
  font-size: 0.9375rem;
}
</style>
