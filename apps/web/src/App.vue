<script setup lang="ts">
import LiveRegion from './components/LiveRegion.vue';
import TopBar from './components/TopBar.vue';
import UpdateBanner from './components/UpdateBanner.vue';
import { useMotionAttribute } from './composables/useMotionAttribute';
import ThemeProvider from './themes/ThemeProvider.vue';

useMotionAttribute();
</script>

<template>
  <ThemeProvider>
    <div class="page-container app-shell">
      <UpdateBanner />
      <TopBar />
    </div>
    <main class="page-container">
      <RouterView />
    </main>
    <LiveRegion />
  </ThemeProvider>
</template>

<style scoped>
/* The top safe area (iPhone notch and status bar) sits above the banner and the top bar. */
.app-shell {
  padding-top: env(safe-area-inset-top, 0px);
}

/* The bottom safe area (home indicator) stays clear of the last control on the page. */
main {
  padding-top: 1rem;
  padding-bottom: calc(1rem + env(safe-area-inset-bottom, 0px));
}
</style>
