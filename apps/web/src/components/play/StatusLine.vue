<script setup lang="ts">
interface Props {
  /** The latest announcement, or an empty string before the first one. */
  text: string;
}

defineProps<Props>();
</script>

<template>
  <!-- A visible copy for sighted players. LiveRegion speaks the same text, so this stays hidden from screen readers. -->
  <p
    class="status-line"
    aria-hidden="true"
  >
    {{ text }}
  </p>
</template>

<style scoped>
/* Two lines of text at most; the play screen reserves this height under the board. */
.status-line {
  display: -webkit-box;
  min-height: 2.5rem;
  margin: 0.625rem 0 0;
  overflow: hidden;
  font-size: 0.9375rem;
  font-weight: 500;
  line-height: 1.25;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
}
</style>
