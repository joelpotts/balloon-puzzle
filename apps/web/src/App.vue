<script setup lang="ts">
import AppHeader from './components/AppHeader.vue';
import LiveRegion from './components/LiveRegion.vue';
import ThemeProvider from './themes/ThemeProvider.vue';
import UpdateBanner from './components/UpdateBanner.vue';
</script>

<template>
  <ThemeProvider>
    <UpdateBanner />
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
