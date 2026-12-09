<script setup lang="ts">
import { computed, ref } from 'vue';

import type { Mark, Piece } from '@game/engine';

import { useTheme } from '../../composables/useTheme';
import { pieceLabel } from './boardLabels';
import type { PieceAction } from './pieceAction';

interface Props {
  piece: Piece;
  state: Mark;
  highlighted?: boolean;
  mistake?: boolean;
  locked?: boolean;
}

const { piece, state, highlighted = false, mistake = false, locked = false } = defineProps<Props>();

const emit = defineEmits<{
  pieceAction: [pieceId: number, action: PieceAction];
  pieceFocus: [pieceId: number];
}>();

const { theme, strings } = useTheme();

const isFocused = ref(false);

const label = computed(() => pieceLabel(piece, state, strings.value));
const gridStyle = computed(() => ({
  gridRow: `${piece.row + 2} / span ${piece.height}`,
  gridColumn: `${piece.col + 2} / span ${piece.width}`,
}));
const paletteIndex = computed(() => piece.id % theme.value.palette.length);

function handleClick(): void {
  if (!locked) {
    emit('pieceAction', piece.id, 'primary');
  }
}

function handleContextMenu(event: MouseEvent): void {
  event.preventDefault();
  if (!locked) {
    emit('pieceAction', piece.id, 'secondary');
  }
}

function handleFocus(): void {
  isFocused.value = true;
  emit('pieceFocus', piece.id);
}
</script>

<template>
  <button
    type="button"
    class="piece-view"
    :style="gridStyle"
    :aria-label="label"
    :aria-disabled="locked ? 'true' : undefined"
    :data-piece-id="piece.id"
    @click="handleClick"
    @contextmenu="handleContextMenu"
    @focus="handleFocus"
    @blur="isFocused = false"
  >
    <component
      :is="theme.PieceSkin"
      :width="piece.width"
      :height="piece.height"
      :state="state"
      :paletteIndex="paletteIndex"
      :highlighted="highlighted"
      :focused="isFocused"
      :mistake="mistake"
    />
  </button>
</template>

<style scoped>
.piece-view {
  display: block;
  margin: 2px;
  padding: 0;
  border: 0;
  border-radius: 0.5rem;
  background: none;
  color: var(--piece-stroke);
  cursor: pointer;
  touch-action: manipulation;
}

.piece-view[aria-disabled='true'] {
  cursor: default;
}

.piece-view :deep(svg) {
  display: block;
  width: 100%;
  height: 100%;
}
</style>
