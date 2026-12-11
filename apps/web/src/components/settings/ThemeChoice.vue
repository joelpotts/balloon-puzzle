<script setup lang="ts">
import { onMounted, shallowRef } from 'vue';

import { Mark } from '@game/engine';

import { THEME_OPTIONS, loadTheme } from '../../themes/registry';
import type { ThemeId } from '../../themes/registry';
import type { Theme } from '../../themes/types';
import type { ChoiceOption } from '../ui/choiceOption';
import UiChoiceGroup from '../ui/UiChoiceGroup.vue';

interface Props {
  /** Id of the heading that names the group. */
  labelledBy: string;
}

defineProps<Props>();

const model = defineModel<ThemeId>({ required: true });

/** What each preview shows: a standing, a kept and a removed piece. */
const PREVIEW_MARKS = [Mark.UNKNOWN, Mark.KEPT, Mark.REMOVED] as const;

const options: readonly ChoiceOption<ThemeId>[] = THEME_OPTIONS.map((option) => ({
  value: option.id,
  label: option.label,
}));

const themes = shallowRef<Partial<Record<ThemeId, Theme>>>({});

// Every theme is loaded, so each card can draw its pieces with its own skin and tokens.
onMounted(async () => {
  const loaded = await Promise.all(THEME_OPTIONS.map((option) => loadTheme(option.id)));
  themes.value = Object.fromEntries(THEME_OPTIONS.map((option, i) => [option.id, loaded[i]]));
});
</script>

<template>
  <UiChoiceGroup
    v-model="model"
    :options="options"
    :labelledBy="labelledBy"
    :columns="3"
  >
    <template #option="{ option }">
      <span
        class="theme-preview"
        aria-hidden="true"
        :style="themes[option.value]?.tokens"
      >
        <template v-if="themes[option.value]">
          <span
            v-for="(mark, index) in PREVIEW_MARKS"
            :key="index"
            :class="['piece-preview', { 'piece-preview--removed': mark === Mark.REMOVED }]"
          >
            <component
              :is="themes[option.value]!.PieceSkin"
              :width="1"
              :height="1"
              :state="mark"
              :paletteIndex="index"
              :outlined="false"
            />
            <span
              v-if="mark === Mark.KEPT"
              class="piece-preview__pin"
            ></span>
          </span>
        </template>
      </span>
      <span class="theme-name">{{ option.label }}</span>
    </template>
  </UiChoiceGroup>
</template>

<style scoped>
.theme-preview {
  display: flex;
  gap: 0.25rem;
  align-items: center;
  height: 2.75rem;
}

.piece-preview {
  position: relative;
  width: 1.375rem;
  height: 1.375rem;
}

/* A removed piece is a dashed outline, as on the board. */
.piece-preview--removed {
  box-sizing: border-box;
  border: 2px dashed var(--color-muted);
  border-radius: var(--piece-radius, 3px);
}

/* A kept piece carries a pin, so it differs from a standing one without colour. */
.piece-preview__pin {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 0.375rem;
  height: 0.375rem;
  margin: -0.1875rem 0 0 -0.1875rem;
  border-radius: 50%;
  background: var(--color-ink);
}

.theme-name {
  font-size: 0.9375rem;
}
</style>
