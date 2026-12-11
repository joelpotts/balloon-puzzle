<script setup lang="ts">
import { computed } from 'vue';

import { useTheme } from '../../composables/useTheme';

// The wording is fixed in PLAN §13.4: change it there first, then copy it here word for word.
const { strings } = useTheme();

const paragraphs = computed<string[]>(() => [
  `${strings.value.appTitle} was designed and built with the assistance of an AI assistant (a large language model).`,
  "The puzzles are not made by AI: every puzzle comes from the app's own puzzle generator, which builds it from a seed and checks it has exactly one solution.",
]);
</script>

<template>
  <section
    id="about"
    class="about"
    aria-labelledby="about-title"
  >
    <h2
      id="about-title"
      tabindex="-1"
    >
      About this app
    </h2>
    <p
      v-for="paragraph in paragraphs"
      :key="paragraph"
    >
      {{ paragraph }}
    </p>
  </section>
</template>

<style scoped>
.about {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  scroll-margin-top: 1rem;
}

h2 {
  margin: 0;
  font-size: var(--text-section);
}

p {
  margin: 0;
  font-size: 0.9375rem;
  line-height: 1.5;
}
</style>
