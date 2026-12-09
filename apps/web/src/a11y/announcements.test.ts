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
    const text = afterMove('0010000000', 2);

    expect(text).toMatch(/^Removed\. (Row \d: [^.]+\. ){1,}(Column \d: [^.]+\.\s?)+$/);
  });

  it('says "satisfied" for a line that now has exactly its target', () => {
    const text = afterMove('0010000000', 2);

    expect(text).toContain('satisfied');
  });

  it('uses the theme word for a piece marked as kept', () => {
    expect(afterMove('2000000000', 0)).toMatch(/^Kept\./);
  });

  it('says "undecided" for a piece that was cleared', () => {
    expect(afterMove('0000000000', 0)).toMatch(/^Undecided\./);
  });

  it('says how many more to remove for a line with too many standing', () => {
    expect(afterMove('0000000000', 0)).toMatch(/remove \d more/);
  });
});

describe('historyAnnouncement', () => {
  it('names the piece position and its restored state after an undo', () => {
    const before = marksFromDigits('1000000000');
    const after = marksFromDigits('0000000000');

    const text = historyAnnouncement('Undone', contextFor(after), before, after);

    expect(text).toMatch(/^Undone: row 1, column 1 undecided\. Row 1: /);
  });

  it('says "Redone" after a redo', () => {
    const before = marksFromDigits('0000000000');
    const after = marksFromDigits('1000000000');

    const text = historyAnnouncement('Redone', contextFor(after), before, after);

    expect(text).toMatch(/^Redone: row 1, column 1 removed\./);
  });

  it('summarises a step that changed several pieces by a count', () => {
    const before = marksFromDigits('1100000000');
    const after = marksFromDigits('0000000000');

    const text = historyAnnouncement('Undone', contextFor(after), before, after);

    expect(text).toBe('Undone: 2 pieces changed.');
  });

  it('returns null when nothing changed', () => {
    const marks = marksFromDigits('1000000000');

    expect(historyAnnouncement('Undone', contextFor(marks), marks, marks)).toBeNull();
  });
});
