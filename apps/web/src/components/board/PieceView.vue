<script setup lang="ts">
import { computed, ref } from 'vue';

import type { Mark, Piece } from '@game/engine';

import { useLongPress } from '../../composables/useLongPress';
import { useTheme } from '../../composables/useTheme';
import { pieceLabel } from './boardLabels';
import type { PieceAction } from './pieceAction';

interface Props {
  piece: Piece;
  state: Mark;
  highlighted?: boolean;
  mistake?: boolean;
  locked?: boolean;
  /** Whether this is the board's one tab stop (roving tabindex); the others get -1. */
  tabbable?: boolean;
  /** What a touch tap does (the toolbar's tool); a long-press does the other action. */
  touchTool?: PieceAction;
}

const {
  piece,
  state,
  highlighted = false,
  mistake = false,
  locked = false,
  tabbable = true,
  touchTool = 'primary',
} = defineProps<Props>();

const emit = defineEmits<{
  pieceAction: [pieceId: number, action: PieceAction];
  pieceFocus: [pieceId: number];
}>();

const { theme, strings } = useTheme();

const isFocused = ref(false);
/** Pointer type of the latest press; tells a touch tap from a mouse click or a key press. */
const lastPointerType = ref<string | null>(null);

const longPress = useLongPress(() => {
  if (!locked) {
    emit('pieceAction', piece.id, touchTool === 'primary' ? 'secondary' : 'primary');
  }
});

const label = computed(() => pieceLabel(piece, state, strings.value, { mistake, highlighted }));
const gridStyle = computed(() => ({
  gridRow: `${piece.row + 2} / span ${piece.height}`,
  gridColumn: `${piece.col + 2} / span ${piece.width}`,
}));
const paletteIndex = computed(() => piece.id % theme.value.palette.length);

function isTouchLike(): boolean {
  return lastPointerType.value === 'touch' || lastPointerType.value === 'pen';
}

function handlePointerDown(event: PointerEvent): void {
  lastPointerType.value = event.pointerType;
  if (isTouchLike()) {
    longPress.start(event);
  }
}

function handleClick(event: MouseEvent): void {
  if (longPress.consumeFired() || locked) {
    return;
  }
  // A key press also fires `click`, but with `detail` 0 and no touch pointer before it. The board
  // handles Space and Enter itself, so this click comes from assistive technology (a screen
  // reader "activate"), which has no key events.
  const isTouchTap = isTouchLike() && event.detail !== 0;
  emit('pieceAction', piece.id, isTouchTap ? touchTool : 'primary');
}

function handleContextMenu(event: MouseEvent): void {
  event.preventDefault();
  // On touch, the long-press timer already applied the action; the menu event is only noise.
  if (!locked && !isTouchLike()) {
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
    :tabindex="tabbable ? 0 : -1"
    :aria-disabled="locked ? 'true' : undefined"
    :data-piece-id="piece.id"
    @pointerdown="handlePointerDown"
    @pointermove="longPress.move"
    @pointerup="longPress.cancel"
    @pointercancel="longPress.cancel"
    @pointerleave="longPress.cancel"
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
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
}

.piece-view:focus-visible {
  /* 3 px ring in the text colour: at least 3:1 against the board and every piece fill. */
  outline: 3px solid var(--page-fg);
  outline-offset: 1px;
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
