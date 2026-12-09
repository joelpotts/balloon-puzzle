<script setup lang="ts">
import { MAX_SIZE, MIN_SIZE } from '../../stores/settingsStore';

const size = defineModel<number>({ required: true });

const SIZES = Array.from({ length: MAX_SIZE - MIN_SIZE + 1 }, (_, offset) => MIN_SIZE + offset);
</script>

<template>
  <fieldset class="picker">
    <legend>Size</legend>
    <label
      v-for="option in SIZES"
      :key="option"
      class="picker-option"
    >
      <input
        v-model="size"
        type="radio"
        name="puzzle-size"
        :value="option"
      />
      <span>{{ option }}×{{ option }}</span>
    </label>
  </fieldset>
</template>

<style scoped src="./picker.css"></style>
