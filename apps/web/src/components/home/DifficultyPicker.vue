<script setup lang="ts">
import type { Tier } from '@game/engine';

import { isOffered } from '../../newPuzzle/offered';
import { TIERS } from '../../stores/settingsStore';

interface Props {
  size: number;
}

const { size } = defineProps<Props>();

const tier = defineModel<Tier>({ required: true });

const NOT_AVAILABLE_HINT = 'Not available at this size';

function titleFor(option: Tier): string | undefined {
  return isOffered(size, option) ? undefined : NOT_AVAILABLE_HINT;
}
</script>

<template>
  <fieldset class="picker">
    <legend>Difficulty</legend>
    <label
      v-for="option in TIERS"
      :key="option"
      class="picker-option"
      :class="{ 'picker-option--disabled': !isOffered(size, option) }"
      :title="titleFor(option)"
    >
      <input
        v-model="tier"
        type="radio"
        name="puzzle-difficulty"
        :value="option"
        :disabled="!isOffered(size, option)"
      />
      <span class="picker-label">{{ option }}</span>
      <span
        v-if="!isOffered(size, option)"
        class="visually-hidden"
      >
        ({{ NOT_AVAILABLE_HINT }})
      </span>
    </label>
  </fieldset>
</template>

<style scoped src="./picker.css"></style>
