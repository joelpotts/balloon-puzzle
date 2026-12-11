import { afterEach, describe, expect, it, vi } from 'vitest';

import { hasKeyboardFocus, useFocusedPiece } from './useFocusedPiece';

afterEach(() => {
  document.body.innerHTML = '';
});

/** A button in the page that has focus, and answers `:focus-visible` as told. */
function focusedButton(isFocusVisible: boolean): HTMLButtonElement {
  const button = document.createElement('button');
  document.body.append(button);
  button.focus();
  vi.spyOn(button, 'matches').mockReturnValue(isFocusVisible);
  return button;
}

describe('hasKeyboardFocus', () => {
  it('is false with nothing focused', () => {
    expect(hasKeyboardFocus(null)).toBe(false);
  });

  it('is true where :focus-visible cannot be asked', () => {
    const element = document.createElement('button');
    vi.spyOn(element, 'matches').mockImplementation(() => {
      throw new SyntaxError('unsupported selector');
    });

    expect(hasKeyboardFocus(element)).toBe(true);
  });

  it('follows :focus-visible', () => {
    expect(hasKeyboardFocus(focusedButton(true))).toBe(true);
    expect(hasKeyboardFocus(focusedButton(false))).toBe(false);
  });
});

describe('useFocusedPiece', () => {
  it('remembers the piece with keyboard focus', () => {
    focusedButton(true);
    const { focusedPieceId, handlePieceFocus } = useFocusedPiece();

    handlePieceFocus(4);

    expect(focusedPieceId.value).toBe(4);
  });

  it('ignores a pointer focus', () => {
    focusedButton(false);
    const { focusedPieceId, handlePieceFocus } = useFocusedPiece();

    handlePieceFocus(4);

    expect(focusedPieceId.value).toBeNull();
  });

  it('forgets the piece when focus leaves the board, but not when it moves inside it', () => {
    const board = document.createElement('div');
    const first = document.createElement('button');
    const second = document.createElement('button');
    const outside = document.createElement('button');
    board.append(first, second);
    document.body.append(board, outside);
    first.focus();
    vi.spyOn(first, 'matches').mockReturnValue(true);
    const { focusedPieceId, handlePieceFocus, handleFocusOut } = useFocusedPiece();
    handlePieceFocus(1);

    handleFocusOut({ currentTarget: board, relatedTarget: second } as unknown as FocusEvent);
    expect(focusedPieceId.value).toBe(1);

    handleFocusOut({ currentTarget: board, relatedTarget: outside } as unknown as FocusEvent);
    expect(focusedPieceId.value).toBeNull();
  });
});
