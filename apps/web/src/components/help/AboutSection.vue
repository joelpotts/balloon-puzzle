<script setup lang="ts">
import { computed } from 'vue';

import { useTheme } from '../../composables/useTheme';

// OPEN-QUESTION Q23: the AI-disclosure wording and placement need product/legal sign-off (with Q20).
// The text is PLAN §13.4: change it there first, then copy it here word for word.
const { strings } = useTheme();

const paragraphs = computed<string[]>(() => [
  `${strings.value.appTitle} was designed and built with the assistance of an AI assistant (a large language model). People reviewed and edited the design, the code and the text before release.`,
  "The puzzles are not made by AI: every puzzle comes from the app's own puzzle generator, which builds it from a seed and checks it has exactly one solution.",
]);
</script>

<template>
  <section
    class="about"
    aria-labelledby="about-title"
  >
    <h2 id="about-title">About this app</h2>
    <p
      v-for="paragraph in paragraphs"
      :key="paragraph"
    >
      {{ paragraph }}
    </p>
  </section>
</template>

<style scoped>
h2 {
  margin-top: 0;
}
</style>
