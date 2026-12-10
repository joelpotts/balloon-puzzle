<script setup lang="ts">
interface Props {
  variant?: 'paper' | 'accent' | 'highlight';
  /** The element to render; a `section` or `aside` named by `labelledBy` is a landmark. */
  as?: 'section' | 'div' | 'aside' | 'article';
  /** Id of the element (usually in the heading slot) that names the card. */
  labelledBy?: string;
}

const { variant = 'paper', as = 'section', labelledBy = undefined } = defineProps<Props>();
</script>

<template>
  <component
    :is="as"
    :class="['ui-card', `ui-card--${variant}`]"
    :aria-labelledby="labelledBy"
  >
    <div
      v-if="$slots.heading"
      class="ui-card__heading"
    >
      <slot name="heading" />
    </div>
    <slot />
  </component>
</template>

<style scoped>
.ui-card {
  padding: 1rem 1.25rem;
  border: var(--border);
  border-radius: var(--radius-card);
  background: var(--color-paper);
  box-shadow: var(--shadow-card);
  color: var(--color-ink);
}

.ui-card--accent {
  background: var(--color-accent);
}

.ui-card--highlight {
  background: var(--color-highlight);
}

.ui-card__heading {
  margin-bottom: 0.5rem;
  font-size: var(--text-section);
  font-weight: 700;
}

.ui-card__heading :deep(:is(h1, h2, h3, h4)) {
  margin: 0;
  font: inherit;
}
</style>
