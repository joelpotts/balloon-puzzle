<script setup lang="ts">
import { computed } from 'vue';

import type { Tier } from '@game/engine';

import { tierLabel } from '../../daily/formatDaily';
import { isOffered } from '../../newPuzzle/offered';
import { TIERS } from '../../stores/settingsStore';
import UiChoiceGroup from '../ui/UiChoiceGroup.vue';
import type { ChoiceOption } from '../ui/choiceOption';

interface Props {
  size: number;
}

const { size } = defineProps<Props>();

const tier = defineModel<Tier>({ required: true });

const DIFFICULTY_COLUMNS = 2;
const UNAVAILABLE_SUFFIX = ', not available at this size';

const options = computed<ChoiceOption<Tier>[]>(() =>
  TIERS.map((value) => ({
    value,
    label: tierLabel(value),
    disabled: !isOffered(size, value),
  })),
);
</script>

<template>
  <div class="difficulty-picker">
    <p
      id="difficulty-label"
      class="field-label"
    >
      Difficulty
    </p>
    <!-- The slot builds the whole name so ", not available at this size" comes last. -->
    <UiChoiceGroup
      v-model="tier"
      class="difficulty-group"
      :options="options"
      :columns="DIFFICULTY_COLUMNS"
      selectedVariant="accent"
      unavailableStyle="striped"
      labelledBy="difficulty-label"
    >
      <template #option="{ option }">
        <span
          class="tier-label"
          :class="{ 'tier-label--struck': option.disabled === true }"
          >{{ option.label
          }}<span
            v-if="option.disabled === true"
            class="visually-hidden"
            >{{ UNAVAILABLE_SUFFIX }}</span
          ></span
        >
        <span
          v-if="option.disabled === true"
          class="tier-note"
          aria-hidden="true"
        >
          Not at {{ size }}×{{ size }}
        </span>
      </template>
    </UiChoiceGroup>
  </div>
</template>

<style scoped>
.field-label {
  margin: 0 0 0.5rem;
  font-size: 0.9375rem;
  font-weight: 700;
}

.difficulty-group :deep(.ui-choice) {
  align-items: flex-start;
  min-height: 4rem;
  padding: 0 0.75rem;
  text-align: left;
}

.tier-label {
  font-size: 1.125rem;
}

.tier-label--struck {
  text-decoration: line-through;
}

.tier-note {
  font-size: var(--text-label);
  font-weight: 600;
}
</style>
