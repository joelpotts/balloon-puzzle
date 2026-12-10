<script setup lang="ts">
import { computed } from 'vue';

import { useMotionReduced } from '../../composables/useMotionReduced';

interface Props {
  variant?: 'default' | 'primary' | 'ink' | 'highlight';
  /** Height in px. */
  size?: 44 | 48 | 52 | 56;
  disabled?: boolean;
  /** Square button for a single icon; the caller must give it an accessible name. */
  iconOnly?: boolean;
  type?: 'button' | 'submit';
}

const {
  variant = 'default',
  size = 48,
  disabled = false,
  iconOnly = false,
  type = 'button',
} = defineProps<Props>();

const isReduced = useMotionReduced();

const classes = computed(() => [
  'ui-button',
  `ui-button--${variant}`,
  `ui-button--h${size}`,
  { 'ui-button--icon-only': iconOnly, 'ui-button--still': isReduced.value },
]);
</script>

<template>
  <button
    :type="type"
    :class="classes"
    :disabled="disabled"
  >
    <span
      v-if="$slots.icon"
      class="ui-button__icon"
      aria-hidden="true"
    >
      <slot name="icon" />
    </span>
    <slot />
  </button>
</template>

<style scoped>
.ui-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 0 1.125rem;
  border: var(--border);
  border-radius: var(--radius-control);
  background: var(--color-paper);
  box-shadow: var(--shadow-control);
  color: var(--color-ink);
  font-weight: 700;
  line-height: 1;
  cursor: pointer;
  transition:
    transform 80ms ease,
    box-shadow 80ms ease;
}

.ui-button--primary {
  background: var(--color-accent);
}

.ui-button--highlight {
  background: var(--color-highlight);
}

.ui-button--ink {
  background: var(--color-ink);
  box-shadow: 3px 3px 0 var(--color-accent);
  color: var(--color-paper);
}

.ui-button--h44 {
  min-height: 2.75rem;
}

.ui-button--h48 {
  min-height: 3rem;
}

.ui-button--h52 {
  min-height: 3.25rem;
}

.ui-button--h56 {
  min-height: 3.5rem;
}

.ui-button--icon-only {
  width: 2.75rem;
  padding: 0;
}

.ui-button__icon {
  display: inline-flex;
}

/* Hover lifts the button by 1px; pressing moves it into its shadow. */
.ui-button:hover:not(:disabled) {
  transform: translate(-1px, -1px);
  box-shadow: var(--shadow-control-hover);
}

.ui-button--ink:hover:not(:disabled) {
  box-shadow: 5px 5px 0 var(--color-accent);
}

.ui-button:active:not(:disabled) {
  transform: translate(3px, 3px);
  box-shadow: none;
}

/* Reduced motion: no movement and no transition; pressing still removes the shadow. */
.ui-button--still {
  transition: none;
}

.ui-button--still:hover:not(:disabled),
.ui-button--still:active:not(:disabled) {
  transform: none;
}

.ui-button:disabled {
  box-shadow: none;
  opacity: 0.4;
  cursor: not-allowed;
}
</style>
