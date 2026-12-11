import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { nextTick } from 'vue';

import { evaluate } from '@game/engine';

import { pieceAt } from '../../a11y/navigation';

import BoardView from './BoardView.vue';
import { EXAMPLE5_CODE, boardFromCode, marksFromDigits, nth, themeGlobal } from './testHelpers';

const board = boardFromCode(EXAMPLE5_CODE);

function mountBoard(digits: string, props: Record<string, unknown> = {}, attach = false) {
  const marks = marksFromDigits(digits);
  return mount(BoardView, {
    props: { board, marks, evaluation: evaluate(board, marks), ...props },
    global: themeGlobal,
    ...(attach ? { attachTo: document.body } : {}),
  });
}

/** Aria label of the clue cell at a position in the clue list (rows first, then columns). */
function clueLabels(wrapper: ReturnType<typeof mountBoard>): string[] {
  return wrapper.findAll('.clue-cell').map((cell) => cell.attributes('aria-label') ?? '');
}

describe('BoardView', () => {
  it('renders one button per piece with the right grid spans', () => {
    const wrapper = mountBoard('00000000000000');

    const buttons = wrapper.findAll<HTMLButtonElement>('button');

    expect(buttons).toHaveLength(14);
    board.puzzle.pieces.forEach((piece, index) => {
      const style = nth(buttons, index).element.style;
      expect(style.gridRow).toBe(`${piece.row + 2} / span ${piece.height}`);
      expect(style.gridColumn).toBe(`${piece.col + 2} / span ${piece.width}`);
    });
  });

  it('renders piece B as 2 wide by 2 tall in rows 1 to 2', () => {
    const wrapper = mountBoard('00000000000000');

    expect(nth(wrapper.findAll('button'), 1).attributes('aria-label')).toBe(
      'Piece, 2 wide by 2 tall, rows 1 to 2, columns 2 to 3, undecided',
    );
  });

  it('renders 2N clue cells with 1-based labels, rows first', () => {
    const wrapper = mountBoard('00000000000000');

    const labels = clueLabels(wrapper);

    expect(labels).toHaveLength(10);
    expect(labels[0]).toMatch(/^Row 1: needs 3 squares/);
    expect(labels[5]).toMatch(/^Column 1: needs 2 squares/);
  });

  it('places row clues in column 1 and column clues in row 1', () => {
    const wrapper = mountBoard('00000000000000');

    const cells = wrapper.findAll<HTMLElement>('.clue-cell');

    expect(nth(cells, 2).element.style.gridColumn).toBe('1');
    expect(nth(cells, 2).element.style.gridRow).toBe('4');
    expect(nth(cells, 7).element.style.gridRow).toBe('1');
    expect(nth(cells, 7).element.style.gridColumn).toBe('4');
  });

  // Row 1 holds A, B, C and D, covering 1, 2, 1 and 1 squares; it needs 3.
  it.each([
    ['over', '00000000000000', 'Row 1: needs 3 squares, 5 standing, 2 too many'],
    ['exact', '10010000000000', 'Row 1: needs 3 squares, satisfied'],
    ['under', '11000000000000', 'Row 1: needs 3 squares, only 2 standing, too many removed'],
    [
      'broken by kept',
      '22200000000000',
      'Row 1: needs 3 squares, 5 standing, kept pieces already cover too many squares',
    ],
  ])('labels a %s clue', (_name, digits, expected) => {
    const wrapper = mountBoard(digits);

    expect(clueLabels(wrapper)[0]).toBe(expected);
  });

  it.each([
    ['over', '00000000000000', 'clue-cell--over', '−2'],
    ['exact', '10010000000000', 'clue-cell--exact', '✓'],
    ['under', '11000000000000', 'clue-cell--under', '+1'],
    ['broken by kept', '22200000000000', 'clue-cell--brokenKept', '!'],
  ])('shows a %s clue with a text badge', (_name, digits, className, badge) => {
    const wrapper = mountBoard(digits);

    const cell = nth(wrapper.findAll('.clue-cell'), 0);

    expect(cell.classes()).toContain(className);
    expect(cell.get('.clue-badge').text()).toBe(badge);
  });

  it('emits pieceAction primary on click and secondary on contextmenu', async () => {
    const wrapper = mountBoard('00000000000000');
    const button = nth(wrapper.findAll('button'), 3);

    await button.trigger('click');
    await button.trigger('contextmenu');

    expect(wrapper.emitted('pieceAction')).toEqual([
      [3, 'primary'],
      [3, 'secondary'],
    ]);
  });

  it('follows clickTool on a mouse click, and does the other action on a right-click', async () => {
    const wrapper = mountBoard('00000000000000', { clickTool: 'secondary' });
    const button = nth(wrapper.findAll('button'), 3);

    await button.trigger('pointerdown', { pointerType: 'mouse' });
    await button.trigger('click', { detail: 1 });
    await button.trigger('contextmenu');

    expect(wrapper.emitted('pieceAction')).toEqual([
      [3, 'secondary'],
      [3, 'primary'],
    ]);
  });

  it('emits pieceFocus when a piece gets focus', async () => {
    const wrapper = mountBoard('00000000000000');

    await nth(wrapper.findAll('button'), 4).trigger('focus');

    expect(wrapper.emitted('pieceFocus')).toEqual([[4]]);
  });

  it('emits no pieceAction while locked', async () => {
    const wrapper = mountBoard('00000000000000', { locked: true });

    await nth(wrapper.findAll('button'), 0).trigger('click');

    expect(wrapper.emitted('pieceAction')).toBeUndefined();
  });

  it('describes the state of removed and kept pieces in their labels', () => {
    const wrapper = mountBoard('12000000000000');

    const labels = wrapper.findAll('button').map((button) => button.attributes('aria-label'));

    expect(labels[0]).toMatch(/removed$/);
    expect(labels[1]).toMatch(/kept$/);
  });

  it('marks highlighted lines and mistaken pieces', () => {
    const wrapper = mountBoard('00000000000000', {
      highlight: { lines: [0], pieces: { target: [1], involved: [] } },
      mistakes: [2],
    });

    expect(nth(wrapper.findAll('.clue-cell'), 0).classes()).toContain('clue-cell--highlighted');
    expect(nth(wrapper.findAll('.clue-cell'), 1).classes()).not.toContain('clue-cell--highlighted');
    expect(wrapper.findAll('.piece-ring')).toHaveLength(1);
    expect(wrapper.findAll('.piece-badge--mistake')).toHaveLength(1);
  });
});

describe('BoardView hint highlighting', () => {
  const highlight = { lines: [0, 6], pieces: { target: [1], involved: [0, 2] } };

  it('draws a band under each hinted line, across the whole line', () => {
    const wrapper = mountBoard('00000000000000', { highlight });

    const bands = wrapper.findAll<HTMLElement>('.board-band');

    expect(bands).toHaveLength(2);
    expect(nth(bands, 0).element.style.gridRow).toBe('2');
    expect(nth(bands, 0).element.style.gridColumn).toBe('2 / -1');
    expect(nth(bands, 1).element.style.gridColumn).toBe('3');
    expect(nth(bands, 1).element.style.gridRow).toBe('2 / -1');
  });

  it('gives the target a thick ring and the involved pieces a dotted outline', () => {
    const wrapper = mountBoard('00000000000000', { highlight });

    expect(nth(wrapper.findAll('button'), 1).find('.piece-ring--target').exists()).toBe(true);
    expect(nth(wrapper.findAll('button'), 0).find('.piece-ring--involved').exists()).toBe(true);
    expect(nth(wrapper.findAll('button'), 2).find('.piece-ring--involved').exists()).toBe(true);
    expect(nth(wrapper.findAll('button'), 5).find('.piece-ring').exists()).toBe(false);
  });

  it('says "part of the hint" for both kinds of piece', () => {
    const wrapper = mountBoard('00000000000000', { highlight });

    for (const id of [0, 1, 2]) {
      expect(nth(wrapper.findAll('button'), id).attributes('aria-label')).toMatch(
        /part of the hint$/,
      );
    }
    expect(nth(wrapper.findAll('button'), 5).attributes('aria-label')).not.toMatch(/hint/);
  });

  it('draws a revealed mistake only as a mistake', () => {
    const wrapper = mountBoard('00000000000000', { mistakes: [3] });

    const button = nth(wrapper.findAll('button'), 3);

    expect(button.find('.piece-badge--mistake').exists()).toBe(true);
    expect(button.find('.piece-ring').exists()).toBe(false);
    expect(button.attributes('aria-label')).toMatch(/mistake$/);
  });
});

describe('BoardView piece state overlays', () => {
  it('draws a removed piece as a dashed outline with a burst glyph, and no kept pin', () => {
    const wrapper = mountBoard('10000000000000');

    const button = nth(wrapper.findAll('button'), 0);

    expect(button.find('.piece-removed').exists()).toBe(true);
    expect(button.find('.piece-badge--kept').exists()).toBe(false);
  });

  it('draws a kept piece with a pin badge', () => {
    const wrapper = mountBoard('02000000000000');

    expect(nth(wrapper.findAll('button'), 1).find('.piece-badge--kept').exists()).toBe(true);
    expect(nth(wrapper.findAll('button'), 1).find('.piece-removed').exists()).toBe(false);
  });

  it('draws nothing extra on an undecided piece', () => {
    const wrapper = mountBoard('00000000000000');

    expect(wrapper.find('.piece-badge, .piece-removed, .piece-ring').exists()).toBe(false);
  });

  it('draws a mistake as a hatch and an X badge, on top of the piece state', () => {
    const wrapper = mountBoard('20000000000000', { mistakes: [0] });

    const button = nth(wrapper.findAll('button'), 0);

    expect(button.find('.piece-mistake-hatch').exists()).toBe(true);
    expect(button.find('.piece-badge--mistake').exists()).toBe(true);
  });
});

describe('BoardView display options', () => {
  it('shows grid lines by default and hides them with showGrid off', () => {
    expect(mountBoard('00000000000000').find('.board-lines').exists()).toBe(true);
    expect(mountBoard('00000000000000', { showGrid: false }).find('.board-lines').exists()).toBe(
      false,
    );
  });

  it('passes outlined to every piece skin, off by default', () => {
    const outlined = mountBoard('00000000000000', { outlined: true });
    const plain = mountBoard('00000000000000');

    expect(outlined.findAll('.body--outlined')).toHaveLength(14);
    expect(plain.findAll('.body--outlined')).toHaveLength(0);
  });

  it('sits on a paper card with an N-wide clue lane in the grid template', () => {
    const wrapper = mountBoard('00000000000000');

    expect(wrapper.find('.board-frame').exists()).toBe(true);
    expect(wrapper.get<HTMLElement>('[role="application"]').element.style.gridTemplateColumns).toBe(
      'var(--lane) repeat(5, var(--cell))',
    );
  });
});

describe('BoardView keyboard', () => {
  const idAt = (row: number, col: number) => pieceAt(board, { row, col });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  function focusedPieceId(): number {
    return Number((document.activeElement as HTMLElement | null)?.dataset.pieceId);
  }

  it('has exactly one tab stop, on the first piece to begin with', () => {
    const wrapper = mountBoard('00000000000000');

    const tabStops = wrapper.findAll('button').filter((b) => b.attributes('tabindex') === '0');

    expect(tabStops).toHaveLength(1);
    expect(tabStops[0]?.attributes('data-piece-id')).toBe('0');
  });

  it('moves the tab stop and focus with the arrow keys', async () => {
    const wrapper = mountBoard('00000000000000', {}, true);
    wrapper.get<HTMLElement>('[data-piece-id="0"]').element.focus();

    await wrapper.get('[data-piece-id="0"]').trigger('keydown', { key: 'ArrowRight' });

    expect(focusedPieceId()).toBe(idAt(0, 1));
    expect(wrapper.get(`[data-piece-id="${idAt(0, 1)}"]`).attributes('tabindex')).toBe('0');
    expect(wrapper.get('[data-piece-id="0"]').attributes('tabindex')).toBe('-1');
  });

  it('goes back to the same piece with the opposite arrow', async () => {
    const wrapper = mountBoard('00000000000000', {}, true);
    wrapper.get<HTMLElement>('[data-piece-id="0"]').element.focus();

    await wrapper.get('[data-piece-id="0"]').trigger('keydown', { key: 'ArrowDown' });
    await wrapper
      .get(`[data-piece-id="${focusedPieceId()}"]`)
      .trigger('keydown', { key: 'ArrowUp' });

    expect(focusedPieceId()).toBe(0);
  });

  it('keeps focus in place at the grid edge', async () => {
    const wrapper = mountBoard('00000000000000', {}, true);
    wrapper.get<HTMLElement>('[data-piece-id="0"]').element.focus();

    await wrapper.get('[data-piece-id="0"]').trigger('keydown', { key: 'ArrowLeft' });

    expect(focusedPieceId()).toBe(0);
  });

  it.each([
    ['End', idAt(0, 4)],
    ['PageDown', idAt(4, 0)],
  ])('%s jumps to the far end of the row or column', async (key, expectedId) => {
    const wrapper = mountBoard('00000000000000', {}, true);
    wrapper.get<HTMLElement>('[data-piece-id="0"]').element.focus();

    await wrapper.get('[data-piece-id="0"]').trigger('keydown', { key });

    expect(focusedPieceId()).toBe(expectedId);
  });

  it('moves the cursor to a piece that was clicked into focus', async () => {
    const wrapper = mountBoard('00000000000000', {}, true);

    wrapper.get<HTMLElement>('[data-piece-id="5"]').element.focus();
    await nextTick();

    expect(wrapper.get('[data-piece-id="5"]').attributes('tabindex')).toBe('0');
    expect(wrapper.get('[data-piece-id="0"]').attributes('tabindex')).toBe('-1');
  });

  it.each([
    [' ', 'pieceAction', [0, 'primary']],
    ['Enter', 'pieceAction', [0, 'primary']],
    ['k', 'pieceAction', [0, 'secondary']],
    ['.', 'pieceAction', [0, 'secondary']],
    ['Backspace', 'pieceClear', [0]],
    ['Delete', 'pieceClear', [0]],
  ])('key "%s" emits %s', async (key, eventName, args) => {
    const wrapper = mountBoard('00000000000000');

    await wrapper.get('[data-piece-id="0"]').trigger('keydown', { key });

    expect(wrapper.emitted(eventName)).toEqual([args]);
  });

  it('does not act on keys while locked, but still moves', async () => {
    const wrapper = mountBoard('00000000000000', { locked: true }, true);
    wrapper.get<HTMLElement>('[data-piece-id="0"]').element.focus();

    await wrapper.get('[data-piece-id="0"]').trigger('keydown', { key: ' ' });
    await wrapper.get('[data-piece-id="0"]').trigger('keydown', { key: 'ArrowRight' });

    expect(wrapper.emitted('pieceAction')).toBeUndefined();
    expect(focusedPieceId()).toBe(idAt(0, 1));
  });

  it('leaves Ctrl+Z for the global shortcuts', async () => {
    const wrapper = mountBoard('00000000000000');

    await wrapper.get('[data-piece-id="0"]').trigger('keydown', { key: 'z', ctrlKey: true });

    expect(wrapper.emitted('pieceAction')).toBeUndefined();
  });

  it('points aria-describedby at the instructions', () => {
    const wrapper = mountBoard('00000000000000');

    const id = wrapper.get('[role="application"]').attributes('aria-describedby') ?? '';

    expect(wrapper.get(`[id="${id}"]`).text()).toMatch(/arrow keys/i);
  });

  describe('without clue progress', () => {
    const ticks = { showClueProgress: false, lineTicks: [] as number[] };

    function clueButtons(wrapper: ReturnType<typeof mountBoard>) {
      return wrapper.findAll<HTMLButtonElement>('button[data-line-id]');
    }

    it('shows each clue as a toggle button with only its target and no tag or status', () => {
      const wrapper = mountBoard('00000000000000', ticks);

      const buttons = clueButtons(wrapper);

      expect(buttons).toHaveLength(10);
      expect(nth(buttons, 0).attributes('aria-label')).toBe('Row 1: needs 3 squares');
      expect(nth(buttons, 0).attributes('aria-pressed')).toBe('false');
      expect(wrapper.find('.clue-badge').exists()).toBe(false);
      expect(wrapper.find('.clue-cell--over').exists()).toBe(false);
    });

    it('looks the same whatever the marks say', () => {
      const wrapper = mountBoard('10010000000000', ticks);

      expect(nth(clueButtons(wrapper), 0).attributes('aria-label')).toBe('Row 1: needs 3 squares');
      expect(wrapper.find('.clue-cell--exact').exists()).toBe(false);
    });

    it('shows a ticked clue as pressed with a tick under the number', () => {
      const wrapper = mountBoard('00000000000000', { ...ticks, lineTicks: [2] });

      const button = nth(clueButtons(wrapper), 2);

      expect(button.attributes('aria-pressed')).toBe('true');
      expect(button.attributes('aria-label')).toBe('Row 3: needs 2 squares, ticked');
      expect(button.get('.clue-badge').text()).toBe('✓');
    });

    it('adds the hint words to a highlighted clue', () => {
      const wrapper = mountBoard('00000000000000', {
        ...ticks,
        highlight: { lines: [0], pieces: { target: [], involved: [] } },
      });

      expect(nth(clueButtons(wrapper), 0).attributes('aria-label')).toBe(
        'Row 1: needs 3 squares, part of the hint',
      );
    });

    it('emits lineTick with the line id on a click', async () => {
      const wrapper = mountBoard('00000000000000', ticks);

      await nth(clueButtons(wrapper), 6).trigger('click');

      expect(wrapper.emitted('lineTick')).toEqual([[6]]);
    });

    it('puts one clue in the tab order, after every piece', () => {
      const wrapper = mountBoard('00000000000000', ticks);

      const tabbable = clueButtons(wrapper).filter(
        (button) => button.attributes('tabindex') === '0',
      );
      const firstClueIndex = wrapper
        .findAll('button')
        .findIndex((button) => button.attributes('data-line-id') !== undefined);

      expect(tabbable).toHaveLength(1);
      expect(tabbable[0]?.attributes('data-line-id')).toBe('0');
      expect(firstClueIndex).toBe(14);
    });

    it('moves between clues with the arrow keys, Home and End', async () => {
      const wrapper = mountBoard('00000000000000', ticks, true);
      const buttons = clueButtons(wrapper);
      nth(buttons, 0).element.focus();

      await nth(buttons, 0).trigger('keydown', { key: 'ArrowRight' });
      const afterRight = document.activeElement;
      await nth(buttons, 1).trigger('keydown', { key: 'ArrowDown' });
      const afterDown = document.activeElement;
      await nth(buttons, 2).trigger('keydown', { key: 'ArrowUp' });
      const afterUp = document.activeElement;
      await nth(buttons, 1).trigger('keydown', { key: 'End' });
      const afterEnd = document.activeElement;
      await nth(buttons, 9).trigger('keydown', { key: 'ArrowRight' });
      const stopsAtEnd = document.activeElement;
      await nth(buttons, 9).trigger('keydown', { key: 'Home' });

      expect(afterRight).toBe(nth(buttons, 1).element);
      expect(afterDown).toBe(nth(buttons, 2).element);
      expect(afterUp).toBe(nth(buttons, 1).element);
      expect(afterEnd).toBe(nth(buttons, 9).element);
      expect(stopsAtEnd).toBe(nth(buttons, 9).element);
      expect(document.activeElement).toBe(nth(buttons, 0).element);
      wrapper.unmount();
    });

    it('moves the single tab stop to the focused clue', async () => {
      const wrapper = mountBoard('00000000000000', ticks, true);
      const buttons = clueButtons(wrapper);

      await nth(buttons, 4).trigger('focus');

      expect(nth(buttons, 4).attributes('tabindex')).toBe('0');
      expect(nth(buttons, 0).attributes('tabindex')).toBe('-1');
      wrapper.unmount();
    });

    it('disables the clue buttons while the board is locked', () => {
      const wrapper = mountBoard('00000000000000', { ...ticks, locked: true });

      expect(clueButtons(wrapper).every((button) => button.element.disabled)).toBe(true);
    });

    it('does not change what piece keys do', async () => {
      const wrapper = mountBoard('00000000000000', ticks);

      await nth(wrapper.findAll('button'), 0).trigger('keydown', { key: ' ' });

      expect(wrapper.emitted('pieceAction')).toEqual([[0, 'primary']]);
      expect(wrapper.emitted('lineTick')).toBeUndefined();
    });
  });
});
