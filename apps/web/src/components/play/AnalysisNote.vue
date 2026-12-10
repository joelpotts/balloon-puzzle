<script setup lang="ts">
import UiCard from '../ui/UiCard.vue';

interface Props {
  text: string;
}

defineProps<Props>();
</script>

<template>
  <UiCard
    as="div"
    class="analysis-notice"
    role="status"
  >
    {{ text }}
  </UiCard>
</template>

<style scoped>
/* A flat paper note with a dashed border: a remark about the puzzle, not a control. */
.analysis-notice.ui-card {
  padding: 0.625rem 0.875rem;
  border-style: dashed;
  box-shadow: none;
  font-size: 0.9375rem;
}
</style>
