import { describe, expect, it } from 'vitest';

import type { LineEval } from '@game/engine';

import { clueBadge, clueShortText } from './boardLabels';

describe('clueBadge', () => {
  it.each([
    ['over', { kind: 'over', delta: 2 }, '−2'],
    ['exact', { kind: 'exact', delta: 0 }, '✓'],
    ['under', { kind: 'under', delta: 1 }, '+1'],
    ['broken by kept', { kind: 'brokenKept', delta: 3 }, '!'],
  ] as const)('shows a %s clue as "%s"', (_name, display, expected) => {
    expect(clueBadge(display)).toBe(expected);
  });
});

function line(over: Partial<LineEval>): LineEval {
  return {
    line: { axis: 'row', index: 2 },
    target: 4,
    standing: 4,
    kept: 0,
    unknown: 4,
    status: 'exact',
    broken: false,
    ...over,
  };
}

describe('clueShortText', () => {
  it('says "done" for a satisfied line', () => {
    expect(clueShortText(line({}))).toBe('Row 3: needs 4, done');
  });

  it('counts the squares too many', () => {
    expect(clueShortText(line({ standing: 6, status: 'over' }))).toBe('Row 3: needs 4, 2 too many');
  });

  it('counts the squares short', () => {
    const column = line({ line: { axis: 'col', index: 0 }, standing: 3, status: 'under' });

    expect(clueShortText(column)).toBe('Column 1: needs 4, 1 short');
  });

  it('says kept pieces already cover too many', () => {
    expect(clueShortText(line({ standing: 6, kept: 5, status: 'over', broken: true }))).toBe(
      'Row 3: needs 4, kept already too many',
    );
  });
});
