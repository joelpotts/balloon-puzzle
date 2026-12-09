import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { Mark, buildBoard, computeTargets, solveLogically } from '../../../src/index.js';
import { TECHNIQUE_REGISTRY, selectTechniques } from '../../../src/solver/techniques/index.js';
import { example5 } from '../../fixtures/example5.js';
import { randomBoardArbitrary } from '../../helpers/randomBoard.js';

const OPT_IN = ['band-sum', 'contradiction'];

describe('TECHNIQUE_REGISTRY', () => {
  it('lists every technique in solver order, with band-sum and contradiction opt-in', () => {
    const entries = TECHNIQUE_REGISTRY.map(({ technique, defaultEnabled }) => [
      technique.id,
      technique.level,
      defaultEnabled,
    ]);

    expect(entries).toEqual([
      ['line-empty-full', 1, true],
      ['line-saturation', 1, true],
      ['line-fit', 2, true],
      ['pair-subset', 2, true],
      ['pair-overlap', 3, true],
      ['triple-window', 4, true],
      ['band-sum', 4, false],
      ['contradiction', 5, false],
    ]);
  });
});

describe('selectTechniques', () => {
  it('leaves band-sum and contradiction out by default, even without a level cap', () => {
    const ids = selectTechniques({}).map(({ id }) => id);

    expect(ids).toEqual([
      'line-empty-full',
      'line-saturation',
      'line-fit',
      'pair-subset',
      'pair-overlap',
      'triple-window',
    ]);
  });

  it('includes them when enabled, in registry order', () => {
    const ids = selectTechniques({ enabled: ['contradiction', 'band-sum', 'line-saturation'] }).map(
      ({ id }) => id,
    );

    expect(ids).toEqual(['line-saturation', 'band-sum', 'contradiction']);
  });

  it('drops contradiction when maxLevel is 4', () => {
    const ids = selectTechniques({ maxLevel: 4, enabled: ['band-sum', 'contradiction'] }).map(
      ({ id }) => id,
    );

    expect(ids).toEqual(['band-sum']);
  });
});

describe('default solver options', () => {
  it('never log a band-sum or contradiction step on random boards', () => {
    fc.assert(
      fc.property(
        randomBoardArbitrary(),
        fc.array(fc.boolean(), { minLength: 36 }),
        (empty, bits) => {
          const kept = empty.puzzle.pieces.map((_, piece) => bits[piece] ?? false);
          const { rows, cols } = computeTargets(empty, kept);
          const board = buildBoard({ ...empty.puzzle, rowTargets: rows, colTargets: cols });

          const techniques = solveLogically(board).steps.map(({ technique }) => technique);

          expect(techniques.filter((id) => OPT_IN.includes(id))).toEqual([]);
        },
      ),
      { seed: 21, numRuns: 300 },
    );
  });

  it('solve example5 without band-sum or contradiction', () => {
    const result = solveLogically(buildBoard(example5));

    expect(result.status).toBe('solved');
    expect(result.steps.map(({ technique }) => technique)).toEqual([
      ...Array.from({ length: 3 }, () => 'line-saturation'),
      'pair-overlap',
      ...Array.from({ length: 6 }, () => 'line-saturation'),
    ]);
    expect(result.marks.filter((mark) => mark === Mark.UNKNOWN)).toEqual([]);
  });
});
