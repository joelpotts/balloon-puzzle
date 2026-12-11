<script setup lang="ts">
import { MAX_SIZE, MIN_SIZE } from '../../stores/settingsStore';
import UiChoiceGroup from '../ui/UiChoiceGroup.vue';
import type { ChoiceOption } from '../ui/choiceOption';

const size = defineModel<number>({ required: true });

const SIZE_COLUMNS = 4;

const SIZE_OPTIONS: readonly ChoiceOption<number>[] = Array.from(
  { length: MAX_SIZE - MIN_SIZE + 1 },
  (_, offset) => {
    const value = MIN_SIZE + offset;
    return { value, label: `${value}×${value}` };
  },
);
</script>

<template>
  <div class="size-picker">
    <p
      id="size-label"
      class="field-label"
    >
      Size
    </p>
    <UiChoiceGroup
      v-model="size"
      class="size-group"
      :options="SIZE_OPTIONS"
      :columns="SIZE_COLUMNS"
      selectedVariant="accent"
      labelledBy="size-label"
    />
  </div>
</template>

<style scoped>
.field-label {
  margin: 0 0 0.5rem;
  font-size: 0.9375rem;
  font-weight: 700;
}

.size-group :deep(.ui-choice) {
  min-height: 3.25rem;
  padding: 0 0.5rem;
  font-size: 1.125rem;
}
</style>
