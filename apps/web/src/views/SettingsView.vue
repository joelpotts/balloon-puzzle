<script setup lang="ts">
import { ref } from 'vue';

import ModalDialog from '../components/ModalDialog.vue';
import { clearAll } from '../persistence/storage';
import { useSettingsStore } from '../stores/settingsStore';
import type { InputMode, ReducedMotion } from '../stores/settingsStore';
import { THEME_OPTIONS } from '../themes/registry';

const { settings } = useSettingsStore();

const INPUT_MODES: readonly { value: InputMode; label: string }[] = [
  { value: 'tool', label: 'Tool and long-press' },
  { value: 'cycle', label: 'Tap cycles' },
];
const REDUCED_MOTION_OPTIONS: readonly { value: ReducedMotion; label: string }[] = [
  { value: 'system', label: 'Follow system' },
  { value: 'on', label: 'On' },
  { value: 'off', label: 'Off' },
];

const isClearDialogOpen = ref(false);

function handleClearAll(): void {
  clearAll();
  window.location.reload();
}
</script>

<template>
  <section class="settings-view">
    <h1>Settings</h1>

    <div class="setting">
      <label for="setting-theme">Theme</label>
      <select
        id="setting-theme"
        v-model="settings.themeId"
      >
        <option
          v-for="option in THEME_OPTIONS"
          :key="option.id"
          :value="option.id"
        >
          {{ option.label }}
        </option>
      </select>
    </div>

    <fieldset class="setting">
      <legend>Input mode</legend>
      <label
        v-for="mode in INPUT_MODES"
        :key="mode.value"
      >
        <input
          v-model="settings.inputMode"
          type="radio"
          name="setting-input-mode"
          :value="mode.value"
        />
        {{ mode.label }}
      </label>
    </fieldset>

    <fieldset class="setting">
      <legend>Reduced motion</legend>
      <label
        v-for="option in REDUCED_MOTION_OPTIONS"
        :key="option.value"
      >
        <input
          v-model="settings.reducedMotion"
          type="radio"
          name="setting-reduced-motion"
          :value="option.value"
        />
        {{ option.label }}
      </label>
    </fieldset>

    <label class="setting-toggle">
      <input
        v-model="settings.sound"
        type="checkbox"
      />
      Sound
    </label>

    <label class="setting-toggle">
      <input
        v-model="settings.showTimer"
        type="checkbox"
      />
      Show timer
    </label>

    <div class="setting">
      <button
        type="button"
        @click="isClearDialogOpen = true"
      >
        Clear all data
      </button>
    </div>

    <ModalDialog
      v-if="isClearDialogOpen"
      labelledBy="clear-data-title"
      @close="isClearDialogOpen = false"
    >
      <h2
        id="clear-data-title"
        tabindex="-1"
      >
        Clear all data?
      </h2>
      <p>
        This deletes your saved progress, daily results and streaks, and your settings. It cannot be
        undone.
      </p>
      <div class="dialog-actions">
        <button
          type="button"
          @click="handleClearAll"
        >
          Clear all data
        </button>
        <button
          type="button"
          @click="isClearDialogOpen = false"
        >
          Cancel
        </button>
      </div>
    </ModalDialog>
  </section>
</template>

<style scoped>
.settings-view {
  display: grid;
  gap: 1rem;
  justify-items: start;
}

h1,
h2 {
  margin: 0;
}

h2 {
  margin-bottom: 0.5rem;
}

.setting {
  display: grid;
  gap: 0.25rem;
  margin: 0;
  padding: 0;
  border: 0;
}

legend {
  padding: 0;
  font-weight: 700;
}

.setting-toggle,
fieldset label {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-height: 2.75rem;
}

select,
button {
  min-height: 2.75rem;
  padding: 0 1rem;
}

.dialog-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}
</style>
