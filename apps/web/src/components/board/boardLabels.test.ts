import { describe, expect, it } from 'vitest';

import { clueBadge } from './boardLabels';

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
