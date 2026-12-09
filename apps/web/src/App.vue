<script setup lang="ts">
import AppHeader from './components/AppHeader.vue';
import LiveRegion from './components/LiveRegion.vue';
import ThemeProvider from './themes/ThemeProvider.vue';
</script>

<template>
  <ThemeProvider>
    <AppHeader />
    <main>
      <RouterView />
    </main>
    <LiveRegion />
  </ThemeProvider>
</template>

<style scoped>
main {
  padding: 1rem;
  max-width: 60rem;
  margin: 0 auto;
}
</style>
