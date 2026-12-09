<script setup lang="ts">
import { onScopeDispose, provide, shallowRef, watch } from 'vue';

import { THEME_KEY } from '../composables/useTheme';
import { useSettingsStore } from '../stores/settingsStore';
import { loadTheme } from './registry';
import type { Theme } from './types';

const { settings } = useSettingsStore();

const activeTheme = shallowRef<Theme | null>(null);
let appliedTokenNames: string[] = [];

provide(THEME_KEY, activeTheme);

function applyTokens(tokens: Record<string, string>): void {
  const rootStyle = document.documentElement.style;
  for (const name of appliedTokenNames) {
    rootStyle.removeProperty(name);
  }
  appliedTokenNames = Object.keys(tokens);
  for (const [name, value] of Object.entries(tokens)) {
    rootStyle.setProperty(name, value);
  }
}

watch(
  () => settings.themeId,
  async (themeId) => {
    const theme = await loadTheme(themeId);
    if (themeId === settings.themeId) {
      applyTokens(theme.tokens);
      activeTheme.value = theme;
    }
  },
  { immediate: true },
);

onScopeDispose(() => applyTokens({}));
</script>

<template>
  <slot v-if="activeTheme" />
</template>
