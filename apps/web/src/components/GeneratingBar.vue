<script setup lang="ts"></script>

<template>
  <div
    class="generating-bar"
    aria-hidden="true"
  ></div>
</template>

<style scoped>
/* The striped indeterminate bar of the generating modal and the daily's creating card. */
.generating-bar {
  box-sizing: border-box;
  width: 100%;
  height: 1rem;
  border: var(--border);
  border-radius: 999px;
  background: repeating-linear-gradient(
    135deg,
    var(--color-accent) 0 8px,
    var(--color-paper) 8px 16px
  );
  background-size: 22.63px 22.63px;
  animation: slide 0.8s linear infinite;
}

@keyframes slide {
  to {
    background-position-x: 22.63px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .generating-bar {
    animation: none;
  }
}
</style>
