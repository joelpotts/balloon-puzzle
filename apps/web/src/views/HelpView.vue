<script setup lang="ts">
import AboutSection from '../components/help/AboutSection.vue';
import CreditsSection from '../components/help/CreditsSection.vue';
import RulesSection from '../components/help/RulesSection.vue';
import TutorialBoard from '../components/help/TutorialBoard.vue';
</script>

<template>
  <section class="help-view">
    <h1>Help</h1>
    <RulesSection />
    <TutorialBoard />
    <CreditsSection />
    <AboutSection />
  </section>
</template>

<style scoped>
.help-view {
  display: grid;
  gap: 2rem;
}

h1 {
  margin: 0;
}
</style>
