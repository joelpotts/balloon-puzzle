<script setup lang="ts">
import UiButton from './UiButton.vue';

interface Props {
  /** The accessible name; becomes the `aria-label`. */
  label: string;
  variant?: 'default' | 'primary' | 'ink' | 'highlight';
  disabled?: boolean;
}

const { label, variant = 'default', disabled = false } = defineProps<Props>();
</script>

<template>
  <UiButton
    iconOnly
    :size="44"
    :variant="variant"
    :disabled="disabled"
    :aria-label="label"
  >
    <slot />
  </UiButton>
</template>
