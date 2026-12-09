<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';

const route = useRoute();

const description = computed(() => {
  if (typeof route.params.code === 'string') {
    return `Shared puzzle ${route.params.code}`;
  }
  if (typeof route.params.date === 'string') {
    return `Daily puzzle for ${route.params.date}`;
  }
  return 'Daily puzzle for today';
});
</script>

<template>
  <section>
    <h1>Play</h1>
    <p>{{ description }}</p>
  </section>
</template>
