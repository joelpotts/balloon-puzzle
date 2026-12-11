<script setup lang="ts">
import { computed, ref, watch } from 'vue';

import { Mark } from '@game/engine';
import type { Piece } from '@game/engine';

import { useMotionReduced } from '../../composables/useMotionReduced';
import { useTheme } from '../../composables/useTheme';
import type { PieceHintKind } from './boardHighlight';
import { pieceLabel } from './boardLabels';
import { otherAction } from './pieceAction';
import type { PieceAction } from './pieceAction';

interface Props {
  piece: Piece;
  state: Mark;
  /** Set while the open hint is about this piece. */
  hint?: PieceHintKind | null;
  mistake?: boolean;
  /** Draw a 2 px ink border on the piece body (a display option). */
  outlined?: boolean;
  locked?: boolean;
  /** Whether this is the board's one tab stop (roving tabindex); the others get -1. */
  tabbable?: boolean;
  /** What a touch tap does (the toolbar's tool). The board handles long-presses and drags. */
  touchTool?: PieceAction;
  /** What a mouse click does (the tool row's choice); a right-click does the other action. */
  clickTool?: PieceAction;
}

const {
  piece,
  state,
  hint = null,
  mistake = false,
  outlined = false,
  locked = false,
  tabbable = true,
  touchTool = 'primary',
  clickTool = 'primary',
} = defineProps<Props>();

const emit = defineEmits<{
  pieceAction: [pieceId: number, action: PieceAction];
  pieceFocus: [pieceId: number];
}>();

/** The "burst" outline fades in over this long at most, once the skin's body has gone. */
const OVERLAY_FADE_MS = 150;
const REDUCED_FADE_MS = 120;

const { theme, strings } = useTheme();
const isReduced = useMotionReduced();

/** Pointer type of the latest press; tells a touch tap from a mouse click or a key press. */
const lastPointerType = ref<string | null>(null);
/** True once this piece has just been removed, so its outline fades in after the body is gone. */
const isSettling = ref(false);

const isRemoved = computed(() => state === Mark.REMOVED);
const isKept = computed(() => state === Mark.KEPT);
const label = computed(() =>
  pieceLabel(piece, state, strings.value, { mistake, highlighted: hint !== null }),
);
const gridStyle = computed(() => ({
  gridRow: `${piece.row + 2} / span ${piece.height}`,
  gridColumn: `${piece.col + 2} / span ${piece.width}`,
}));
const paletteIndex = computed(() => piece.id % theme.value.palette.length);
const classes = computed(() => ({
  'piece-view--hint-target': hint === 'target',
  'piece-view--hint-involved': hint === 'involved',
}));
const settleStyle = computed(() => {
  const fadeMs = isReduced.value
    ? REDUCED_FADE_MS
    : Math.min(OVERLAY_FADE_MS, theme.value.removeAnimationMs);
  const delayMs = isReduced.value ? 0 : theme.value.removeAnimationMs - fadeMs;
  return { '--fade-ms': `${fadeMs}ms`, '--fade-delay-ms': `${delayMs}ms` };
});

function isTouchLike(): boolean {
  return lastPointerType.value === 'touch' || lastPointerType.value === 'pen';
}

function handlePointerDown(event: PointerEvent): void {
  lastPointerType.value = event.pointerType;
}

function handleClick(event: MouseEvent): void {
  if (locked) {
    return;
  }
  // A key press also fires `click`, but with `detail` 0 and no touch pointer before it. The board
  // handles Space and Enter itself, so this click comes from assistive technology (a screen
  // reader "activate"), which has no key events.
  if (event.detail === 0) {
    emit('pieceAction', piece.id, 'primary');
  } else {
    emit('pieceAction', piece.id, isTouchLike() ? touchTool : clickTool);
  }
}

function handleContextMenu(event: MouseEvent): void {
  event.preventDefault();
  // On touch, the board's long-press already applied the action; the menu event is only noise.
  if (!locked && !isTouchLike()) {
    emit('pieceAction', piece.id, otherAction(clickTool));
  }
}

watch(
  () => state,
  (next) => {
    isSettling.value = next === Mark.REMOVED;
  },
);
</script>

<template>
  <button
    type="button"
    class="piece-view"
    :class="classes"
    :style="gridStyle"
    :aria-label="label"
    :tabindex="tabbable ? 0 : -1"
    :aria-disabled="locked ? 'true' : undefined"
    :data-piece-id="piece.id"
    @pointerdown="handlePointerDown"
    @click="handleClick"
    @contextmenu="handleContextMenu"
    @focus="emit('pieceFocus', piece.id)"
  >
    <component
      :is="theme.PieceSkin"
      :width="piece.width"
      :height="piece.height"
      :state="state"
      :paletteIndex="paletteIndex"
      :outlined="outlined"
    />
    <span
      v-if="isRemoved"
      class="piece-overlay piece-removed"
      :class="{ 'piece-removed--settling': isSettling }"
      :style="settleStyle"
      aria-hidden="true"
    >
      <svg
        class="piece-removed__glyph"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2.6"
        stroke-linecap="round"
      >
        <path
          d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l2.8 2.8M16.2 16.2 19 19M19 5l-2.8 2.8M7.8 16.2 5 19"
        />
      </svg>
    </span>
    <span
      v-if="isKept"
      class="piece-badge piece-badge--kept"
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="3.5"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <path d="M12 16v6" />
        <path d="M8 3h8l-1 6 3 4H6l3-4z" />
      </svg>
    </span>
    <template v-if="mistake">
      <span
        class="piece-overlay piece-mistake-hatch"
        aria-hidden="true"
      />
      <span
        class="piece-badge piece-badge--mistake"
        aria-hidden="true"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="4"
          stroke-linecap="round"
        >
          <path d="M6 6l12 12M18 6 6 18" />
        </svg>
      </span>
    </template>
    <span
      v-if="hint === 'target'"
      class="piece-ring piece-ring--target"
      aria-hidden="true"
    />
    <span
      v-if="hint === 'involved'"
      class="piece-ring piece-ring--involved"
      aria-hidden="true"
    />
  </button>
</template>

<style scoped>
/* The skin draws the body inside this box, inset by 3 px; overlays line up with that body. */
.piece-view {
  --piece-inset: 3px;

  position: relative;
  z-index: 1;
  display: block;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: calc(var(--piece-radius, 3px) + var(--piece-inset));
  background: none;
  color: var(--color-ink);
  cursor: pointer;
  touch-action: manipulation;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
  -webkit-tap-highlight-color: transparent;
}

.piece-view--hint-involved {
  z-index: 3;
}

.piece-view--hint-target {
  z-index: 4;
}

/* 3 px ring outside the piece; it is drawn above every neighbour. */
.piece-view:focus-visible {
  z-index: 5;
  outline: 3px solid var(--color-focus);
  outline-offset: 0;
}

.piece-view[aria-disabled='true'] {
  cursor: default;
}

.piece-overlay {
  position: absolute;
  inset: var(--piece-inset);
  border-radius: var(--piece-radius, 3px);
  pointer-events: none;
}

.piece-removed {
  display: flex;
  align-items: center;
  justify-content: center;
  border: 2px dashed var(--color-muted);
  color: var(--color-muted);
}

.piece-removed--settling {
  animation: piece-removed-in var(--fade-ms) var(--fade-delay-ms) backwards;
}

.piece-removed__glyph {
  width: min(14px, 60%);
  height: min(14px, 60%);
}

.piece-mistake-hatch {
  background: repeating-linear-gradient(
    45deg,
    color-mix(in srgb, var(--color-ink) 60%, transparent) 0 2px,
    transparent 2px 6px
  );
}

.piece-badge {
  position: absolute;
  top: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  pointer-events: none;
}

.piece-badge svg {
  width: 55%;
  height: 55%;
}

.piece-badge--kept {
  right: 0;
  width: 18px;
  height: 18px;
  border: 2px solid var(--color-paper);
  background: var(--color-ink);
  color: var(--color-paper);
}

.piece-badge--mistake {
  left: 0;
  width: 20px;
  height: 20px;
  border: 2px solid var(--color-ink);
  background: var(--color-paper);
  color: var(--color-ink);
}

.piece-ring {
  position: absolute;
  pointer-events: none;
  border-radius: calc(var(--piece-radius, 3px) + 4px);
}

/* "This one": a thick ink ring inside a highlight ring. */
.piece-ring--target {
  inset: -1px;
  border: 3px solid var(--color-ink);
  box-shadow:
    inset 0 0 0 3px var(--color-highlight),
    0 0 0 3px var(--color-highlight);
}

/* "Involved": a dotted ink outline. */
.piece-ring--involved {
  inset: 0;
  border: 3px dotted var(--color-ink);
}

@keyframes piece-removed-in {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}
</style>
