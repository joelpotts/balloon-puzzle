import { describe, expect, it } from 'vitest';

import { evaluate } from '@game/engine';
import type { Marks } from '@game/engine';

import { EXAMPLE5_CODE, boardFromCode, marksFromDigits } from '../components/board/testHelpers';
import { plainTheme } from '../themes/plain';
import { historyAnnouncement, moveAnnouncement } from './announcements';
import type { AnnouncementContext } from './announcements';

const board = boardFromCode(EXAMPLE5_CODE);
const strings = plainTheme.strings;

function contextFor(marks: Marks): AnnouncementContext {
  return { board, evaluation: evaluate(board, marks), strings };
}

function afterMove(digits: string, pieceId: number): string {
  const marks = marksFromDigits(digits);
  return moveAnnouncement(contextFor(marks), marks, pieceId);
}

describe('moveAnnouncement', () => {
  it('starts with the new state and lists every line the piece touches', () => {
    const text = afterMove('00000000010000', 9);

    expect(text).toMatch(/^Removed\. (Row \d: [^.]+\. ){1,}(Column \d: [^.]+\.\s?)+$/);
  });

  it('says "satisfied" for a line that now has exactly its target', () => {
    const text = afterMove('00000000010000', 9);

    expect(text).toContain('satisfied');
  });

  it('uses the theme word for a piece marked as kept', () => {
    expect(afterMove('20000000000000', 0)).toMatch(/^Kept\./);
  });

  it('says "undecided" for a piece that was cleared', () => {
    expect(afterMove('00000000000000', 0)).toMatch(/^Undecided\./);
  });

  it('says how many squares too many a line with too many standing has', () => {
    // Nothing removed: row 1 has 5 standing squares for a target of 3.
    expect(afterMove('00000000000000', 0)).toContain('Row 1: 2 squares too many.');
  });

  it('says that kept pieces cover too many squares', () => {
    // A, B and C kept: 4 kept squares in row 1, which needs 3.
    expect(afterMove('22200000000000', 0)).toContain('Row 1: kept pieces cover too many squares.');
  });
});

describe('historyAnnouncement', () => {
  it('names the piece position and its restored state after an undo', () => {
    const before = marksFromDigits('10000000000000');
    const after = marksFromDigits('00000000000000');

    const text = historyAnnouncement('Undone', contextFor(after), before, after);

    expect(text).toMatch(/^Undone: row 1, column 1 undecided\. Row 1: /);
  });

  it('says "Redone" after a redo', () => {
    const before = marksFromDigits('00000000000000');
    const after = marksFromDigits('10000000000000');

    const text = historyAnnouncement('Redone', contextFor(after), before, after);

    expect(text).toMatch(/^Redone: row 1, column 1 removed\./);
  });

  it('summarises a step that changed several pieces by a count', () => {
    const before = marksFromDigits('11000000000000');
    const after = marksFromDigits('00000000000000');

    const text = historyAnnouncement('Undone', contextFor(after), before, after);

    expect(text).toBe('Undone: 2 pieces changed.');
  });

  it('returns null when nothing changed', () => {
    const marks = marksFromDigits('10000000000000');

    expect(historyAnnouncement('Undone', contextFor(marks), marks, marks)).toBeNull();
  });
});

describe('announcements without line status (clue progress off)', () => {
  it('says only the new state after a move', () => {
    const marks = marksFromDigits('00000000010000');

    const text = moveAnnouncement({ ...contextFor(marks), showLineStatus: false }, marks, 9);

    expect(text).toBe('Removed.');
  });

  it('says only the change after an undo', () => {
    const before = marksFromDigits('00000000010000');
    const after = marksFromDigits('00000000000000');

    const text = historyAnnouncement(
      'Undone',
      { ...contextFor(after), showLineStatus: false },
      before,
      after,
    );

    expect(text).toBe('Undone: row 4, column 1 undecided.');
  });

  it('still lists line statuses when asked to show them', () => {
    const marks = marksFromDigits('00000000010000');

    const text = moveAnnouncement({ ...contextFor(marks), showLineStatus: true }, marks, 9);

    expect(text).toContain('satisfied');
  });
});
