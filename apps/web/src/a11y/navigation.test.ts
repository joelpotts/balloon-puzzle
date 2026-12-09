import { describe, expect, it } from 'vitest';

import { EXAMPLE5_CODE, boardFromCode } from '../components/board/testHelpers';
import { nextFocusPiece, pieceAt } from './navigation';

const example5 = boardFromCode(EXAMPLE5_CODE);

// The movement rules are tested in the engine (`neighbourPiece`); this only checks the mapping.
describe('nextFocusPiece', () => {
  it('maps the engine neighbour to a piece id and cursor', () => {
    // B covers columns 2–3 of row 1; C is next.
    const target = nextFocusPiece(example5, { row: 0, col: 1 }, 'right');

    expect(target?.pieceId).toBe(pieceAt(example5, { row: 0, col: 3 }));
    expect(target?.cursor).toEqual({ row: 0, col: 3 });
  });

  it('returns null at the grid edge', () => {
    expect(nextFocusPiece(example5, { row: 0, col: 0 }, 'left')).toBeNull();
  });
});
