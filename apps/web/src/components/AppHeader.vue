<script setup lang="ts">
import { useTheme } from '../composables/useTheme';

const { strings } = useTheme();
</script>

<template>
  <header class="app-header">
    <p class="app-title">{{ strings.appTitle }}</p>
    <nav aria-label="Main">
      <RouterLink to="/">Home</RouterLink>
      <RouterLink to="/daily">Daily</RouterLink>
      <RouterLink to="/stats">Stats</RouterLink>
      <RouterLink to="/help">Help</RouterLink>
      <RouterLink to="/settings">Settings</RouterLink>
    </nav>
  </header>
</template>

<style scoped>
.app-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem 1.5rem;
  padding: 0.75rem 1rem;
  border-bottom: 1px solid var(--board-bg);
}

.app-title {
  margin: 0;
  font-size: 1.25rem;
  font-weight: 700;
}

nav {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem 1rem;
}

nav a {
  color: var(--accent);
  padding: 0.5rem 0;
}

nav a.router-link-exact-active {
  font-weight: 700;
  text-decoration: underline;
}
</style>
