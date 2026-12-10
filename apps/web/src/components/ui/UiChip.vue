<script setup lang="ts">
interface Props {
  variant?: 'paper' | 'highlight';
}

const { variant = 'paper' } = defineProps<Props>();
</script>

<template>
  <span :class="['ui-chip', `ui-chip--${variant}`]">
    <span
      v-if="$slots.icon"
      class="ui-chip__icon"
      aria-hidden="true"
    >
      <slot name="icon" />
    </span>
    <slot />
  </span>
</template>

<style scoped>
.ui-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  padding: 0.25rem 0.75rem;
  border: var(--border);
  border-radius: 999px;
  background: var(--color-paper);
  color: var(--color-ink);
  font-size: 0.9375rem;
  font-weight: 600;
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
}

.ui-chip--highlight {
  background: var(--color-highlight);
}

.ui-chip__icon {
  display: inline-flex;
}
</style>
