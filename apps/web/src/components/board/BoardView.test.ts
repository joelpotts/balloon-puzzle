import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import { evaluate } from '@game/engine';

import BoardView from './BoardView.vue';
import { EXAMPLE5_CODE, boardFromCode, marksFromDigits, nth, themeGlobal } from './testHelpers';

const board = boardFromCode(EXAMPLE5_CODE);

function mountBoard(digits: string, props: Record<string, unknown> = {}) {
  const marks = marksFromDigits(digits);
  return mount(BoardView, {
    props: { board, marks, evaluation: evaluate(board, marks), ...props },
    global: themeGlobal,
  });
}

/** Aria label of the clue cell at a position in the clue list (rows first, then columns). */
function clueLabels(wrapper: ReturnType<typeof mountBoard>): string[] {
  return wrapper.findAll('.clue-cell').map((cell) => cell.attributes('aria-label') ?? '');
}

describe('BoardView', () => {
  it('renders one button per piece with the right grid spans', () => {
    const wrapper = mountBoard('0000000000');

    const buttons = wrapper.findAll<HTMLButtonElement>('button');

    expect(buttons).toHaveLength(10);
    board.puzzle.pieces.forEach((piece, index) => {
      const style = nth(buttons, index).element.style;
      expect(style.gridRow).toBe(`${piece.row + 2} / span ${piece.height}`);
      expect(style.gridColumn).toBe(`${piece.col + 2} / span ${piece.width}`);
    });
  });

  it('renders the first piece as 2 wide by 1 tall in row 1', () => {
    const wrapper = mountBoard('0000000000');

    expect(nth(wrapper.findAll('button'), 0).attributes('aria-label')).toBe(
      'Piece, 2 wide by 1 tall, row 1, columns 1 to 2, undecided',
    );
  });

  it('renders 2N clue cells with 1-based labels, rows first', () => {
    const wrapper = mountBoard('0000000000');

    const labels = clueLabels(wrapper);

    expect(labels).toHaveLength(10);
    expect(labels[0]).toMatch(/^Row 1: needs 2/);
    expect(labels[5]).toMatch(/^Column 1: needs 2/);
  });

  it('places row clues in column 1 and column clues in row 1', () => {
    const wrapper = mountBoard('0000000000');

    const cells = wrapper.findAll<HTMLElement>('.clue-cell');

    expect(nth(cells, 2).element.style.gridColumn).toBe('1');
    expect(nth(cells, 2).element.style.gridRow).toBe('4');
    expect(nth(cells, 7).element.style.gridRow).toBe('1');
    expect(nth(cells, 7).element.style.gridColumn).toBe('4');
  });

  it.each([
    ['over', '0000000000', 'Row 1: needs 2, 3 standing, remove 1 more'],
    ['exact', '1000000000', 'Row 1: needs 2, satisfied'],
    ['under', '1100000000', 'Row 1: needs 2, only 1 standing, too many removed'],
    ['broken by kept', '2220000000', 'Row 1: needs 2, 3 standing, too many marked as kept'],
  ])('labels a %s clue', (_name, digits, expected) => {
    const wrapper = mountBoard(digits);

    expect(clueLabels(wrapper)[0]).toBe(expected);
  });

  it.each([
    ['over', '0000000000', 'clue-cell--over', '−1'],
    ['exact', '1000000000', 'clue-cell--exact', '✓'],
    ['under', '1100000000', 'clue-cell--under', '⚠ +1'],
    ['broken by kept', '2220000000', 'clue-cell--brokenKept', '⚠'],
  ])('shows a %s clue with a text badge', (_name, digits, className, badge) => {
    const wrapper = mountBoard(digits);

    const cell = nth(wrapper.findAll('.clue-cell'), 0);

    expect(cell.classes()).toContain(className);
    expect(cell.get('.clue-badge').text()).toBe(badge);
  });

  it('emits pieceAction primary on click and secondary on contextmenu', async () => {
    const wrapper = mountBoard('0000000000');
    const button = nth(wrapper.findAll('button'), 3);

    await button.trigger('click');
    await button.trigger('contextmenu');

    expect(wrapper.emitted('pieceAction')).toEqual([
      [3, 'primary'],
      [3, 'secondary'],
    ]);
  });

  it('emits pieceFocus when a piece gets focus', async () => {
    const wrapper = mountBoard('0000000000');

    await nth(wrapper.findAll('button'), 4).trigger('focus');

    expect(wrapper.emitted('pieceFocus')).toEqual([[4]]);
  });

  it('emits no pieceAction while locked', async () => {
    const wrapper = mountBoard('0000000000', { locked: true });

    await nth(wrapper.findAll('button'), 0).trigger('click');

    expect(wrapper.emitted('pieceAction')).toBeUndefined();
  });

  it('describes the state of removed and kept pieces in their labels', () => {
    const wrapper = mountBoard('1200000000');

    const labels = wrapper.findAll('button').map((button) => button.attributes('aria-label'));

    expect(labels[0]).toMatch(/removed$/);
    expect(labels[1]).toMatch(/kept$/);
  });

  it('marks highlighted lines and mistaken pieces', () => {
    const wrapper = mountBoard('0000000000', {
      highlight: { lines: [0], pieces: [1] },
      mistakes: [2],
    });

    expect(nth(wrapper.findAll('.clue-cell'), 0).classes()).toContain('clue-cell--highlighted');
    expect(nth(wrapper.findAll('.clue-cell'), 1).classes()).not.toContain('clue-cell--highlighted');
    expect(wrapper.findAll('.skin-highlight')).toHaveLength(1);
    expect(wrapper.findAll('.skin-mistake')).toHaveLength(1);
  });
});
