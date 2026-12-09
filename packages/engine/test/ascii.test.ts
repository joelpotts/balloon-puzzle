import { describe, expect, it } from 'vitest';

import { Mark, buildBoard, toAscii } from '../src/index.js';
import type { Board, Piece, Puzzle } from '../src/index.js';
import { example5, example5Solution } from './fixtures/example5.js';

/** The PLAN §3.3 example with labels (story BP-08, golden 1). */
const EXAMPLE5_LABELLED = [
  '      2   3   4   3   2',
  '    +---+---+---+---+---+',
  ' 3  | A | B     | C | D |',
  '    +---+   +   +   +---+',
  ' 4  | E |       |   | F |',
  '    +   +---+---+---+   +',
  ' 2  |   | G | H | I |   |',
  '    +---+---+---+   +---+',
  ' 1  | J         |   | K |',
  '    +---+---+---+---+---+',
  ' 4  | L | M         | N |',
  '    +---+---+---+---+---+',
].join('\n');

/** A 12×12 board of 144 single-cell pieces, every row and column target 12. */
function singleCellBoard12(): Board {
  const pieces: Piece[] = Array.from({ length: 144 }, (_, id) => ({
    id,
    row: Math.floor(id / 12),
    col: id % 12,
    width: 1,
    height: 1,
  }));
  const puzzle: Puzzle = {
    size: 12,
    pieces,
    rowTargets: new Array<number>(12).fill(12),
    colTargets: new Array<number>(12).fill(12),
  };
  return buildBoard(puzzle);
}

describe('toAscii', () => {
  it('draws the PLAN §3.3 example with piece labels', () => {
    const board = buildBoard(example5);

    expect(toAscii(board, { labels: true })).toBe(EXAMPLE5_LABELLED);
  });

  it('shows the solution keep 01101001001011 with removed pieces as dots', () => {
    const board = buildBoard(example5);

    expect(toAscii(board, { labels: true, solution: example5Solution })).toMatchInlineSnapshot(`
      "      2   3   4   3   2
          +---+---+---+---+---+
       3  | . | B     | C | . |
          +---+   +   +   +---+
       4  | E |       |   | . |
          +   +---+---+---+   +
       2  |   | . | H | . | . |
          +---+---+---+   +---+
       1  | .   .   . | . | K |
          +---+---+---+---+---+
       4  | . | M         | N |
          +---+---+---+---+---+"
    `);
  });

  it('aligns two-digit targets above the cell centres on a 12×12 board', () => {
    const lines = toAscii(singleCellBoard12()).split('\n');
    const header = lines[0] ?? '';

    expect(header).toBe(`     12${'  12'.repeat(11)}`);
    for (let col = 0; col < 12; col++) {
      const centre = 6 + 4 * col;
      expect(header.charAt(centre - 1)).toBe('1');
      expect(header.charAt(centre)).toBe('2');
    }
    expect(lines[2]).toBe(`12  |${'   |'.repeat(12)}`);
  });

  it('omits labels when there are more than 62 pieces', () => {
    const board = singleCellBoard12();

    expect(toAscii(board, { labels: true })).toBe(toAscii(board));
  });

  it('never leaves trailing spaces or a trailing newline', () => {
    const board = buildBoard(example5);
    const outputs = [
      toAscii(board),
      toAscii(board, { labels: true }),
      toAscii(board, { labels: true, solution: example5Solution }),
      toAscii(board, { targets: false }),
      toAscii(singleCellBoard12()),
    ];

    for (const output of outputs) {
      const lines = output.split('\n');
      expect(lines.every((line) => !line.endsWith(' '))).toBe(true);
      expect(output.endsWith('\n')).toBe(false);
    }
  });

  it('shows kept pieces as o and removed pieces as dots when there are no labels', () => {
    const board = buildBoard(example5);
    const marks = new Array<Mark>(14).fill(Mark.UNKNOWN);
    marks[1] = Mark.KEPT;
    marks[9] = Mark.REMOVED;

    const lines = toAscii(board, { marks }).split('\n');

    expect(lines[2]).toBe(' 3  |   | o     |   |   |');
    expect(lines[8]).toBe(' 1  | .   .   . |   |   |');
  });

  it('hides the targets when targets is false', () => {
    const lines = toAscii(buildBoard(example5), { targets: false }).split('\n');

    expect(lines).toHaveLength(11);
    expect(lines[0]).toBe('    +---+---+---+---+---+');
    expect(lines[1]).toBe('    |   |       |   |   |');
  });

  it('throws a RangeError when marks do not have one entry per piece', () => {
    const board = buildBoard(example5);

    expect(() => toAscii(board, { marks: [Mark.KEPT] })).toThrow(RangeError);
  });
});
