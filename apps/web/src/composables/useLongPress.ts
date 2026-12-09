import { onScopeDispose } from 'vue';

/** How long a touch must stay down to count as a long-press (PLAN §6.4). */
export const LONG_PRESS_MS = 400;
/** Moving further than this while pressing cancels the long-press (the finger is scrolling or dragging). */
export const LONG_PRESS_MOVE_TOLERANCE_PX = 8;

/** The part of a pointer event the long-press logic needs. */
export interface PressPoint {
  clientX: number;
  clientY: number;
}

/** What `useLongPress()` returns. */
export interface UseLongPress {
  /** Call on pointerdown: starts the timer. */
  start: (point: PressPoint) => void;
  /** Call on pointermove: cancels the timer if the pointer left the tolerance. */
  move: (point: PressPoint) => void;
  /** Call on pointerup, pointercancel and pointerleave: stops the timer. */
  cancel: () => void;
  /**
   * True once, right after a long-press fired. The click that follows the release must be
   * ignored, or the press would apply twice.
   */
  consumeFired: () => boolean;
}

/** Detects a press held for {@link LONG_PRESS_MS} without moving more than the tolerance. */
export function useLongPress(onLongPress: () => void): UseLongPress {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let origin: PressPoint | null = null;
  let hasFired = false;

  function cancel(): void {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    origin = null;
  }

  function start(point: PressPoint): void {
    cancel();
    hasFired = false;
    origin = { clientX: point.clientX, clientY: point.clientY };
    timer = setTimeout(() => {
      timer = null;
      hasFired = true;
      onLongPress();
    }, LONG_PRESS_MS);
  }

  function move(point: PressPoint): void {
    if (origin === null) {
      return;
    }
    const distance = Math.hypot(point.clientX - origin.clientX, point.clientY - origin.clientY);
    if (distance > LONG_PRESS_MOVE_TOLERANCE_PX) {
      cancel();
    }
  }

  function consumeFired(): boolean {
    const result = hasFired;
    hasFired = false;
    return result;
  }

  onScopeDispose(cancel);

  return { start, move, cancel, consumeFired };
}
