<script setup lang="ts">
import { computed, ref } from 'vue';

import BoardPreview from '../components/settings/BoardPreview.vue';
import ThemeChoice from '../components/settings/ThemeChoice.vue';
import ModalDialog from '../components/ModalDialog.vue';
import type { ChoiceOption } from '../components/ui/choiceOption';
import UiButton from '../components/ui/UiButton.vue';
import UiCard from '../components/ui/UiCard.vue';
import UiChoiceGroup from '../components/ui/UiChoiceGroup.vue';
import UiSwitch from '../components/ui/UiSwitch.vue';
import { useTheme } from '../composables/useTheme';
import { clearAll } from '../persistence/storage';
import { InstallHelpKind, useInstallPrompt } from '../pwa/installPrompt';
import { useSettingsStore } from '../stores/settingsStore';
import type { InputMode, ReducedMotion } from '../stores/settingsStore';

const { settings } = useSettingsStore();
const { strings } = useTheme();
const { canPrompt, isInstalled, helpKind, promptInstall } = useInstallPrompt();

const INSTALL_HELP_TEXT: Readonly<Record<InstallHelpKind, string>> = {
  [InstallHelpKind.Ios]: 'In Safari, tap Share, then Add to Home Screen.',
  [InstallHelpKind.MacSafari]: 'In Safari, choose File, then Add to Dock.',
  [InstallHelpKind.Browser]:
    "Use your browser's menu to install this app. In Chrome or Edge, look for Install in the address bar or menu.",
};

const REDUCED_MOTION_OPTIONS: readonly ChoiceOption<ReducedMotion>[] = [
  { value: 'system', label: 'Like device' },
  { value: 'on', label: 'On' },
  { value: 'off', label: 'Off' },
];

const inputModeOptions = computed<readonly ChoiceOption<InputMode>[]>(() => [
  {
    value: 'tool',
    label: 'Tool and long-press',
    description: 'A tap uses the tool you picked. A long-press does the other action.',
  },
  {
    value: 'cycle',
    label: 'Tap cycles',
    description: `Each tap goes: standing, ${strings.value.removed}, ${strings.value.kept}, then back.`,
  },
]);

const themeWords = computed(
  () => `${strings.value.piece}, ${strings.value.remove}, ${strings.value.keep}`,
);
const bordersLabel = computed(() => `${capitalize(strings.value.piece)} borders`);
const bordersDescription = computed(
  () => `Draw a dark outline round every ${strings.value.piece}.`,
);
const inputHeading = computed(() => `Tapping a ${strings.value.piece}`);

const isClearDialogOpen = ref(false);

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function handleClearAll(): void {
  clearAll();
  window.location.reload();
}
</script>

<template>
  <div class="settings-view">
    <h1>Settings</h1>
    <p class="intro">Changes save straight away.</p>

    <section aria-labelledby="settings-theme-h">
      <h2 id="settings-theme-h">Theme</h2>
      <ThemeChoice
        v-model="settings.themeId"
        labelledBy="settings-theme-h"
      />
      <p class="note">Words change too: {{ themeWords }}.</p>
    </section>

    <UiCard labelledBy="settings-board-h">
      <template #heading>
        <h2 id="settings-board-h">Board</h2>
      </template>
      <div class="switch-row">
        <UiSwitch
          v-model="settings.showGrid"
          label="Grid lines"
          description="Show the lines between squares."
        />
      </div>
      <UiSwitch
        v-model="settings.pieceOutlines"
        :label="bordersLabel"
        :description="bordersDescription"
      />
      <BoardPreview
        :showGrid="settings.showGrid"
        :outlined="settings.pieceOutlines"
      />
    </UiCard>

    <section aria-labelledby="settings-input-h">
      <h2 id="settings-input-h">{{ inputHeading }}</h2>
      <UiChoiceGroup
        v-model="settings.inputMode"
        :options="inputModeOptions"
        labelledBy="settings-input-h"
        :columns="1"
      />
    </section>

    <section aria-labelledby="settings-motion-h">
      <h2 id="settings-motion-h">Reduce motion</h2>
      <UiChoiceGroup
        v-model="settings.reducedMotion"
        :options="REDUCED_MOTION_OPTIONS"
        labelledBy="settings-motion-h"
        :columns="3"
      />
    </section>

    <UiCard labelledBy="settings-sound-h">
      <h2
        id="settings-sound-h"
        class="visually-hidden"
      >
        Sound and timer
      </h2>
      <div class="switch-row">
        <UiSwitch
          v-model="settings.sound"
          label="Sound"
        />
      </div>
      <UiSwitch
        v-model="settings.showTimer"
        label="Show timer"
      />
    </UiCard>

    <UiCard
      v-if="!isInstalled"
      labelledBy="settings-install-h"
    >
      <template #heading>
        <h2 id="settings-install-h">Install the app</h2>
      </template>
      <p class="note">Play offline and open it from your home screen, like any other app.</p>
      <UiButton
        v-if="canPrompt"
        variant="primary"
        @click="promptInstall"
      >
        Install
      </UiButton>
      <p
        v-else
        class="note"
      >
        {{ INSTALL_HELP_TEXT[helpKind] }}
      </p>
    </UiCard>

    <section aria-labelledby="settings-data-h">
      <h2 id="settings-data-h">Your data</h2>
      <p class="note">Everything stays on this device. Nothing is sent anywhere.</p>
      <UiButton @click="isClearDialogOpen = true">
        <template #icon>
          <svg
            viewBox="0 0 24 24"
            width="20"
            height="20"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
          </svg>
        </template>
        Clear all data
      </UiButton>
    </section>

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
        This deletes your saved games, daily results, streaks and settings. It can't be undone. The
        app then starts fresh.
      </p>
      <div class="dialog-actions">
        <UiButton @click="isClearDialogOpen = false">Cancel</UiButton>
        <UiButton
          variant="ink"
          @click="handleClearAll"
        >
          Clear everything
        </UiButton>
      </div>
    </ModalDialog>
  </div>
</template>

<style scoped>
.settings-view {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
  max-width: 40rem;
  margin: 0 auto;
}

h1 {
  margin: 0;
  font-size: var(--text-page-title);
  line-height: 1.1;
  letter-spacing: -0.03em;
}

h2 {
  margin: 0 0 0.625rem;
  font-size: var(--text-section);
}

.intro {
  margin: -1rem 0 0;
}

.note {
  margin: 0.5rem 0 0.75rem;
  font-size: 0.9375rem;
}

section > .note:last-child {
  margin-bottom: 0;
}

.switch-row {
  border-bottom: 1px solid color-mix(in srgb, var(--color-ink) 20%, transparent);
}

.dialog-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
}
</style>
