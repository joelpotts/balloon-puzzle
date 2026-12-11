import { ref } from 'vue';
import type { Ref } from 'vue';

import { otherAction } from '../components/board/pieceAction';
import type { PieceAction } from '../components/board/pieceAction';
import { LONG_PRESS_MOVE_TOLERANCE_PX, useLongPress } from './useLongPress';

/** Pointer moves are sampled at most this far apart, so a fast drag cannot jump over a piece. */
const SAMPLE_STEP_PX = 8;

/** What `useStrokeInput()` needs from the board. */
export interface StrokeInputOptions {
  /** The board's root element: pieces are found inside it. */
  root: Readonly<Ref<HTMLElement | null>>;
  /** False while the board is locked. */
  isEnabled: () => boolean;
  /** True when strokes are wanted; false keeps the plain click and long-press behaviour. */
  canPaint: () => boolean;
  /** What a touch drag or tap does (the toolbar's tool). */
  touchTool: () => PieceAction;
  /** What a mouse press or drag with the main button does; the right button does the other. */
  clickTool: () => PieceAction;
  /** A single action with no stroke (a long-press when painting is off). */
  onAct: (pieceId: number, action: PieceAction) => void;
  onStrokeStart: (pieceId: number, action: PieceAction) => void;
  onStrokeOver: (pieceId: number) => void;
  onStrokeEnd: () => void;
}

/** A pointer that is down on a piece. */
interface Press {
  pointerId: number;
  isTouch: boolean;
  originPieceId: number;
  originX: number;
  originY: number;
  lastX: number;
  lastY: number;
  lastPieceId: number;
  isPainting: boolean;
}

/** The id of the piece button an element is in, or `null`. */
function pieceIdOf(target: EventTarget | null): number | null {
  const button = target instanceof Element ? target.closest('[data-piece-id]') : null;
  const id = Number(button?.getAttribute('data-piece-id'));
  return button === null || Number.isNaN(id) ? null : id;
}

/**
 * Drag-painting for the board (PLAN §6.4). A mouse press starts a stroke at once; a touch starts
 * one after moving more than 8 px, or after a long-press (which then paints the other action).
 * A press that never becomes a stroke is left to the pieces' own click handling.
 *
 * Returns handlers to bind on the board root, and `isPainting` (true while a stroke runs).
 */
export function useStrokeInput(options: StrokeInputOptions) {
  const isPainting = ref(false);
  let press: Press | null = null;
  /** The click that ends a stroke must not act a second time. */
  let shouldSwallowClick = false;

  const longPress = useLongPress(() => {
    if (press === null) {
      return;
    }
    const action = otherAction(options.touchTool());
    if (options.canPaint()) {
      beginStroke(action);
    } else {
      shouldSwallowClick = true;
      options.onAct(press.originPieceId, action);
    }
  });

  function pieceAt(x: number, y: number): number | null {
    const element = document.elementFromPoint(x, y);
    const isInside = element !== null && options.root.value?.contains(element) === true;
    return isInside ? pieceIdOf(element) : null;
  }

  function beginStroke(action: PieceAction): void {
    if (press === null) {
      return;
    }
    press.isPainting = true;
    isPainting.value = true;
    shouldSwallowClick = true;
    longPress.cancel();
    try {
      options.root.value?.setPointerCapture(press.pointerId);
    } catch {
      // The pointer is already gone (or synthetic); the stroke still works without capture.
    }
    options.onStrokeStart(press.originPieceId, action);
  }

  function mouseAction(event: PointerEvent): PieceAction | null {
    if (event.button === 2 || (event.button === 0 && event.ctrlKey)) {
      return otherAction(options.clickTool());
    }
    return event.button === 0 ? options.clickTool() : null;
  }

  function handlePointerDown(event: PointerEvent): void {
    shouldSwallowClick = false;
    const pieceId = pieceIdOf(event.target);
    if (!options.isEnabled() || pieceId === null || press !== null) {
      return;
    }
    const isTouch = event.pointerType !== 'mouse';
    press = {
      pointerId: event.pointerId,
      isTouch,
      originPieceId: pieceId,
      originX: event.clientX,
      originY: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      lastPieceId: pieceId,
      isPainting: false,
    };
    if (isTouch) {
      longPress.start(event);
      return;
    }
    const action = mouseAction(event);
    if (action === null || !options.canPaint()) {
      press = null;
    } else {
      beginStroke(action);
    }
  }

  /** Reports every piece between the last pointer position and this one. */
  function paintTo(current: Press, x: number, y: number): void {
    const distance = Math.hypot(x - current.lastX, y - current.lastY);
    const steps = Math.max(1, Math.ceil(distance / SAMPLE_STEP_PX));
    for (let step = 1; step <= steps; step += 1) {
      const pieceId = pieceAt(
        current.lastX + ((x - current.lastX) * step) / steps,
        current.lastY + ((y - current.lastY) * step) / steps,
      );
      if (pieceId !== null && pieceId !== current.lastPieceId) {
        current.lastPieceId = pieceId;
        options.onStrokeOver(pieceId);
      }
    }
    current.lastX = x;
    current.lastY = y;
  }

  function handlePointerMove(event: PointerEvent): void {
    if (press?.pointerId !== event.pointerId) {
      return;
    }
    if (!press.isPainting) {
      longPress.move(event);
      const moved = Math.hypot(event.clientX - press.originX, event.clientY - press.originY);
      if (press.isTouch && options.canPaint() && moved > LONG_PRESS_MOVE_TOLERANCE_PX) {
        beginStroke(options.touchTool());
      }
    }
    if (press.isPainting) {
      paintTo(press, event.clientX, event.clientY);
    }
  }

  /** Pointer up or cancel: the stroke ends and keeps what it painted (PLAN §6.4). */
  function handlePointerEnd(event: PointerEvent): void {
    longPress.cancel();
    if (press?.pointerId !== event.pointerId) {
      return;
    }
    const wasPainting = press.isPainting;
    press = null;
    isPainting.value = false;
    if (wasPainting) {
      options.onStrokeEnd();
    }
  }

  /** Swallows the click (or context menu) that belongs to a stroke already applied. */
  function handleClickCapture(event: MouseEvent): void {
    if (shouldSwallowClick && (event.type === 'contextmenu' || event.detail !== 0)) {
      event.preventDefault();
      event.stopPropagation();
      shouldSwallowClick = event.type === 'contextmenu';
    }
  }

  /** A touch that starts on a piece must not scroll the page: it may become a stroke. */
  function handleTouchMove(event: TouchEvent): void {
    if (press?.isTouch === true && options.canPaint() && event.cancelable) {
      event.preventDefault();
    }
  }

  return {
    isPainting,
    handlePointerDown,
    handlePointerMove,
    handlePointerEnd,
    handleClickCapture,
    handleTouchMove,
  };
}
