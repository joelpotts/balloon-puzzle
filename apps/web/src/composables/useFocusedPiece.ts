import { ref } from 'vue';
import type { Ref } from 'vue';

/**
 * Whether focus is on an element that shows a keyboard focus ring. A mouse click on a button
 * does not, so clicking a piece leaves the status card on the move's announcement.
 */
export function hasKeyboardFocus(element: Element | null): boolean {
  if (element === null) {
    return false;
  }
  try {
    return element.matches(':focus-visible');
  } catch {
    // A browser without `:focus-visible` (a test DOM): treat any focus as the keyboard's.
    return true;
  }
}

/** What `useFocusedPiece` returns. */
export interface UseFocusedPiece {
  /** The piece the keyboard is on, or `null` when no piece has keyboard focus. */
  focusedPieceId: Ref<number | null>;
  /** Call when a piece gets focus. */
  handlePieceFocus: (pieceId: number) => void;
  /** Call on `focusout` of the board: clears the piece once focus leaves the board. */
  handleFocusOut: (event: FocusEvent) => void;
}

/** Tracks the board piece that has keyboard focus, for the desktop status card ("Focused: …"). */
export function useFocusedPiece(): UseFocusedPiece {
  const focusedPieceId = ref<number | null>(null);

  function handlePieceFocus(pieceId: number): void {
    focusedPieceId.value = hasKeyboardFocus(document.activeElement) ? pieceId : null;
  }

  function handleFocusOut(event: FocusEvent): void {
    const board = event.currentTarget instanceof Element ? event.currentTarget : null;
    const next = event.relatedTarget;
    if (board === null || !(next instanceof Node) || !board.contains(next)) {
      focusedPieceId.value = null;
    }
  }

  return { focusedPieceId, handlePieceFocus, handleFocusOut };
}
