<script setup lang="ts">
import { ref } from 'vue';

import { Mark, buildBoard, decodeCode, evaluate } from '@game/engine';
import type { Marks } from '@game/engine';

import BoardView from '../../components/board/BoardView.vue';

import UiButton from '../../components/ui/UiButton.vue';
import UiCard from '../../components/ui/UiCard.vue';
import UiChip from '../../components/ui/UiChip.vue';
import UiChoiceGroup from '../../components/ui/UiChoiceGroup.vue';
import UiIconButton from '../../components/ui/UiIconButton.vue';
import UiSheet from '../../components/ui/UiSheet.vue';
import UiSwitch from '../../components/ui/UiSwitch.vue';
import UiToast from '../../components/ui/UiToast.vue';
import { useTheme } from '../../composables/useTheme';
import { useSettingsStore } from '../../stores/settingsStore';
import { THEME_OPTIONS } from '../../themes/registry';

/**
 * Dev-only gallery (route `#/dev/components`, development builds only): every `Ui*` basic in
 * every variant, size and state, and the piece states of the active theme.
 */
const BUTTON_VARIANTS = ['default', 'primary', 'ink', 'highlight'] as const;
const BUTTON_SIZES = [44, 48, 52, 56] as const;
const SIZE_OPTIONS = [5, 6, 7, 8].map((size) => ({ value: size, label: `${size}×${size}` }));
const TIER_OPTIONS = [
  { value: 'easy', label: 'Easy' },
  { value: 'medium', label: 'Medium', description: 'A few pair techniques' },
  { value: 'hard', label: 'Hard', disabled: true, disabledReason: 'Needs 7×7 or bigger' },
  { value: 'expert', label: 'Expert' },
];
const THEME_CHOICES = THEME_OPTIONS.map((option) => ({ value: option.id, label: option.label }));
/** The PLAN §3.3 example, with every piece state on one board. */
const EXAMPLE_CODE = 'AQUFEBEAGACANCFCNDIt';
const EXAMPLE_MARKS: Marks = [
  Mark.UNKNOWN,
  Mark.KEPT,
  Mark.REMOVED,
  Mark.UNKNOWN,
  Mark.UNKNOWN,
  Mark.REMOVED,
  Mark.KEPT,
  ...Array<Mark>(7).fill(Mark.UNKNOWN),
];
const EXAMPLE_HIGHLIGHT = { lines: [3], pieces: { target: [4], involved: [7, 8, 9] } };
const EXAMPLE_MISTAKES = [6];

function loadExampleBoard() {
  const decoded = decodeCode(EXAMPLE_CODE);
  if (!decoded.ok) {
    throw new Error('The gallery example code is invalid');
  }
  return buildBoard(decoded.value);
}

const { settings } = useSettingsStore();
const { theme } = useTheme();

const size = ref(6);
const tier = ref('medium');
const switchOn = ref(true);
const switchOff = ref(false);
const isToastShown = ref(false);
const isSheetOpen = ref(false);
const showGrid = ref(true);
const outlined = ref(false);
const exampleBoard = loadExampleBoard();
const exampleEvaluation = evaluate(exampleBoard, EXAMPLE_MARKS);

function handleShowToast(): void {
  isToastShown.value = true;
}
</script>

<template>
  <div class="gallery">
    <h1>Component gallery</h1>
    <p>Development builds only.</p>

    <section aria-labelledby="gallery-theme">
      <h2 id="gallery-theme">Theme</h2>
      <UiChoiceGroup
        v-model="settings.themeId"
        :options="THEME_CHOICES"
        labelledBy="gallery-theme"
        selectedVariant="accent"
      />
    </section>

    <section aria-labelledby="gallery-buttons">
      <h2 id="gallery-buttons">Buttons</h2>
      <div
        v-for="variant in BUTTON_VARIANTS"
        :key="variant"
        class="gallery-row"
      >
        <UiButton
          v-for="height in BUTTON_SIZES"
          :key="height"
          :variant="variant"
          :size="height"
          >{{ variant }} {{ height }}</UiButton
        >
        <UiButton
          :variant="variant"
          disabled
          >{{ variant }} disabled</UiButton
        >
        <span class="gallery-focus">
          <UiButton :variant="variant">{{ variant }} focus</UiButton>
        </span>
        <UiButton :variant="variant">
          <template #icon>★</template>
          {{ variant }} with icon
        </UiButton>
      </div>
      <div class="gallery-row">
        <UiIconButton label="Close">×</UiIconButton>
        <UiIconButton
          label="Share"
          variant="primary"
          >↗</UiIconButton
        >
        <UiIconButton
          label="Disabled icon button"
          disabled
          >×</UiIconButton
        >
      </div>
    </section>

    <section aria-labelledby="gallery-choice">
      <h2 id="gallery-choice">Choice groups</h2>
      <p id="gallery-size">Size</p>
      <UiChoiceGroup
        v-model="size"
        :options="SIZE_OPTIONS"
        labelledBy="gallery-size"
      />
      <p id="gallery-tier">Difficulty (one option unavailable, accent fill)</p>
      <UiChoiceGroup
        v-model="tier"
        :options="TIER_OPTIONS"
        labelledBy="gallery-tier"
        :columns="2"
        selectedVariant="accent"
      />
    </section>

    <section aria-labelledby="gallery-switch">
      <h2 id="gallery-switch">Switches</h2>
      <UiSwitch
        v-model="switchOn"
        label="Show timer"
        description="Shown above the board"
      />
      <UiSwitch
        v-model="switchOff"
        label="Sound"
      />
      <UiSwitch
        :modelValue="false"
        label="Unavailable"
        disabled
      />
    </section>

    <section aria-labelledby="gallery-chips">
      <h2 id="gallery-chips">Chips</h2>
      <div class="gallery-row">
        <UiChip>8×8 · Medium</UiChip>
        <UiChip variant="highlight">Streak 3</UiChip>
        <UiChip>
          <template #icon>★</template>
          With icon
        </UiChip>
      </div>
    </section>

    <section aria-labelledby="gallery-cards">
      <h2 id="gallery-cards">Cards</h2>
      <div class="gallery-row">
        <UiCard
          v-for="variant in ['paper', 'accent', 'highlight'] as const"
          :key="variant"
          :variant="variant"
          :labelledBy="`gallery-card-${variant}`"
        >
          <template #heading>
            <h3 :id="`gallery-card-${variant}`">{{ variant }}</h3>
          </template>
          Card body text.
        </UiCard>
      </div>
    </section>

    <section aria-labelledby="gallery-sheets">
      <h2 id="gallery-sheets">Toast and sheets</h2>
      <div class="gallery-row">
        <UiButton @click="handleShowToast">Show toast</UiButton>
        <UiButton @click="isSheetOpen = true">Open modal sheet</UiButton>
      </div>
      <UiToast
        v-if="isToastShown"
        message="Copied!"
        @dismiss="isToastShown = false"
      />
      <UiSheet
        v-if="isSheetOpen"
        modal
        labelledBy="gallery-modal-sheet"
        @close="isSheetOpen = false"
      >
        <h3 id="gallery-modal-sheet">Modal sheet</h3>
        <UiButton @click="isSheetOpen = false">Close</UiButton>
      </UiSheet>
      <UiSheet
        :modal="false"
        labelledBy="gallery-plain-sheet"
        variant="highlight"
      >
        <h3 id="gallery-plain-sheet">Sheet that is not modal</h3>
        <p>It stays in the page, so the board behind it can still be used.</p>
      </UiSheet>
    </section>

    <section aria-labelledby="gallery-pieces">
      <h2 id="gallery-pieces">Board and piece states ({{ theme.name }})</h2>
      <p>
        One board with every state: undecided, kept, removed, a mistake, a hint target, involved
        pieces and a hinted line. Tab into the board to see the focus ring.
      </p>
      <div class="gallery-row">
        <UiSwitch
          v-model="showGrid"
          label="Grid lines"
        />
        <UiSwitch
          v-model="outlined"
          label="Piece borders"
        />
      </div>
      <BoardView
        :board="exampleBoard"
        :marks="EXAMPLE_MARKS"
        :evaluation="exampleEvaluation"
        :highlight="EXAMPLE_HIGHLIGHT"
        :mistakes="EXAMPLE_MISTAKES"
        :showGrid="showGrid"
        :outlined="outlined"
      />
    </section>
  </div>
</template>

<style scoped>
.gallery {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.gallery h1,
.gallery h2,
.gallery p {
  margin: 0;
}

.gallery section {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.gallery-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem;
}

/* Shows the keyboard focus ring without having to tab to the control. */
.gallery-focus :deep(button) {
  outline: 3px solid var(--color-focus);
  outline-offset: 3px;
}
</style>
