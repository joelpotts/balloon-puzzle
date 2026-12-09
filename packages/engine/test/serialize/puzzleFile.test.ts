import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  MAX_PUZZLE_JSON_BYTES,
  computeTargets,
  parsePuzzleFile,
  toPuzzleFile,
} from '../../src/index.js';
import type { Puzzle, Solution } from '../../src/index.js';
import example5Json from '../fixtures/example5.json' with { type: 'json' };
import { example5, example5Solution } from '../fixtures/example5.js';
import { randomBoardArbitrary } from '../helpers/randomBoard.js';

/** A deep copy of the PLAN §3.3 JSON that tests can damage freely. */
function freshJson(): Record<string, unknown> {
  return JSON.parse(JSON.stringify(example5Json)) as Record<string, unknown>;
}

function errorOf(input: unknown): { code: string; path?: string } {
  const result = parsePuzzleFile(input);
  if (result.ok) {
    throw new Error('expected parsing to fail');
  }
  return result.error;
}

describe('toPuzzleFile', () => {
  it('writes keys in the documented order', () => {
    const file = toPuzzleFile({
      puzzle: example5,
      solution: example5Solution,
      meta: { score: 11, tier: 'medium', custom: 1, id: 'AQVBUgQCkCIyEhERng' },
    });

    expect(Object.keys(file)).toEqual([
      'format',
      'formatVersion',
      'size',
      'pieces',
      'rowTargets',
      'colTargets',
      'solution',
      'meta',
    ]);
    expect(Object.keys(file.meta ?? {})).toEqual(['id', 'tier', 'score', 'custom']);
  });

  it('leaves out solution and meta when not given', () => {
    const file = toPuzzleFile({ puzzle: example5 });

    expect(Object.keys(file)).not.toContain('solution');
    expect(Object.keys(file)).not.toContain('meta');
  });

  it('reproduces the PLAN §3.3 file text exactly', () => {
    const file = toPuzzleFile({
      puzzle: example5,
      solution: example5Solution,
      meta: example5Json.meta as Record<string, unknown>,
    });

    expect(JSON.parse(JSON.stringify(file))).toEqual(example5Json);
    expect(Object.keys(file.meta ?? {})).toEqual(Object.keys(example5Json.meta));
  });
});

describe('parsePuzzleFile', () => {
  it('parses the PLAN §3.3 example to the BP-02 fixture', () => {
    const result = parsePuzzleFile(example5Json);

    expect(result).toMatchObject({
      ok: true,
      value: { puzzle: example5, solution: example5Solution },
    });
  });

  it('keeps the meta of the example, including tier and score', () => {
    const result = parsePuzzleFile(example5Json);

    expect(result.ok && result.value.file.meta).toMatchObject({ tier: 'medium', score: 11 });
  });

  it('ignores unknown top-level keys', () => {
    const result = parsePuzzleFile({ ...freshJson(), extra: { a: 1 } });

    expect(result.ok && 'extra' in result.value.file).toBe(false);
  });

  it('preserves unknown meta keys', () => {
    const json = freshJson();
    json.meta = { tier: 'easy', futureField: { nested: [1, 2] } };

    const result = parsePuzzleFile(json);

    expect(result.ok && result.value.file.meta).toEqual({
      tier: 'easy',
      futureField: { nested: [1, 2] },
    });
  });

  it('accepts a file without solution and meta', () => {
    const bare = freshJson();
    delete bare.solution;
    delete bare.meta;

    const result = parsePuzzleFile(bare);

    expect(result).toMatchObject({ ok: true, value: { puzzle: example5 } });
    expect(result.ok && result.value.solution).toBeUndefined();
  });

  it.each([
    ['a missing format', undefined],
    ['another format', 'tilepaint'],
    ['a non-string format', 5],
  ])('rejects %s with UNKNOWN_FORMAT', (_name, format) => {
    expect(errorOf({ ...freshJson(), format })).toMatchObject({
      code: 'UNKNOWN_FORMAT',
      path: 'format',
    });
  });

  it('rejects formatVersion 2 with UNSUPPORTED_VERSION', () => {
    expect(errorOf({ ...freshJson(), formatVersion: 2 })).toMatchObject({
      code: 'UNSUPPORTED_VERSION',
      path: 'formatVersion',
    });
  });

  it.each([['1'], [1.5], [0], [undefined]])('rejects formatVersion %s with BAD_SHAPE', (value) => {
    expect(errorOf({ ...freshJson(), formatVersion: value }).code).toBe('BAD_SHAPE');
  });

  it.each([
    ['null', null],
    ['an array', []],
    ['a string', 'x'],
    ['a string size', { ...freshJson(), size: '5' }],
    ['pieces that are not an array', { ...freshJson(), pieces: 'x' }],
    ['a piece that is not a tuple', { ...freshJson(), pieces: [[0, 0, 2]] }],
    ['a non-integer piece field', { ...freshJson(), pieces: [[0, 0, 2.5, 1]] }],
    ['an object piece', { ...freshJson(), pieces: [{ row: 0 }] }],
    ['rowTargets that are not an array', { ...freshJson(), rowTargets: 'x' }],
  ])('rejects %s with BAD_SHAPE', (_name, input) => {
    expect(errorOf(input).code).toBe('BAD_SHAPE');
  });

  it('passes through NOT_CANONICAL from validatePuzzle', () => {
    const json = freshJson();
    json.pieces = [[0, 0, 2, 1], ...(json.pieces as number[][]).slice(1)].reverse();

    expect(errorOf(json).code).toBe('NOT_CANONICAL');
  });

  it.each([
    ['BAD_SIZE', { size: 2 }],
    ['BAD_TARGETS', { rowTargets: [2, 2, 3, 2] }],
    ['GAP', { pieces: [[0, 0, 2, 1]] }],
  ])('passes through %s from validatePuzzle', (code, change) => {
    expect(errorOf({ ...freshJson(), ...change }).code).toBe(code);
  });

  it('rejects more than 225 pieces with TOO_MANY_PIECES', () => {
    const pieces = Array.from({ length: 226 }, () => [0, 0, 1, 1]);

    expect(errorOf({ ...freshJson(), pieces }).code).toBe('TOO_MANY_PIECES');
  });

  it.each([
    ['too short', '110100110'],
    ['too long', '11010011001'],
    ['not 0/1', '11010011a0'],
    ['not a string', 1101001100],
  ])('rejects a solution that is %s with BAD_SOLUTION', (_name, solution) => {
    expect(errorOf({ ...freshJson(), solution })).toMatchObject({
      code: 'BAD_SOLUTION',
      path: 'solution',
    });
  });

  it('rejects a solution that does not give the targets with SOLUTION_MISMATCH', () => {
    expect(errorOf({ ...freshJson(), solution: '0000000000' }).code).toBe('SOLUTION_MISMATCH');
  });

  it.each([
    ['a non-object', 'x', 'meta'],
    ['a wrong tier', { tier: 'godlike' }, 'meta.tier'],
    ['a string score', { score: '11' }, 'meta.score'],
    ['a bad weekday', { daily: { date: '2027-01-01', number: 1, weekday: 8 } }, 'meta.daily'],
    ['non-numeric techniques', { techniques: { a: 'x' } }, 'meta.techniques'],
  ])('rejects meta with %s with BAD_META', (_name, meta, path) => {
    expect(errorOf({ ...freshJson(), meta })).toMatchObject({ code: 'BAD_META', path });
  });

  it('accepts a valid daily block', () => {
    const meta = { daily: { date: '2027-01-01', number: 1, weekday: 5 } };

    expect(parsePuzzleFile({ ...freshJson(), meta }).ok).toBe(true);
  });

  it('exposes the size limit for callers', () => {
    expect(MAX_PUZZLE_JSON_BYTES).toBe(65536);
  });
});

describe('parsePuzzleFile with hostile input', () => {
  it.each([
    ['a __proto__ key at the top', '{"__proto__": {"x": 1}, "format": "rect-count-puzzle"}'],
    [
      'a __proto__ key in meta',
      JSON.stringify({ ...example5Json, meta: undefined }).replace(
        /}$/,
        ',"meta":{"__proto__":{"polluted":true}}}',
      ),
    ],
    ['a constructor key in meta', JSON.stringify({ ...example5Json, meta: { constructor: 1 } })],
  ])('rejects %s without throwing or polluting prototypes', (_name, text) => {
    const result = parsePuzzleFile(JSON.parse(text));

    expect(result.ok).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it('rejects deeply nested meta without throwing', () => {
    let nested: unknown = 1;
    for (let level = 0; level < 5000; level++) {
      nested = [nested];
    }

    expect(errorOf({ ...freshJson(), meta: { deep: nested } }).code).toBe('BAD_META');
  });

  it('rejects a huge pieces array without throwing', () => {
    const pieces = new Array<number[]>(1_000_000).fill([0, 0, 1, 1]);

    expect(errorOf({ ...freshJson(), pieces }).code).toBe('TOO_MANY_PIECES');
  });

  it('rejects a cyclic meta without throwing', () => {
    const meta: Record<string, unknown> = {};
    meta.self = meta;

    expect(errorOf({ ...freshJson(), meta }).code).toBe('BAD_META');
  });

  it.each([[undefined], [null], [42], ['text'], [true], [[]], [() => 1]])(
    'rejects the non-file value %s without throwing',
    (value) => {
      expect(parsePuzzleFile(value).ok).toBe(false);
    },
  );
});

describe('puzzle file round trip', () => {
  it('returns example5 and its solution unchanged', () => {
    const file = toPuzzleFile({ puzzle: example5, solution: example5Solution });

    const result = parsePuzzleFile(JSON.parse(JSON.stringify(file)));

    expect(result).toMatchObject({
      ok: true,
      value: { puzzle: example5, solution: example5Solution, file },
    });
  });

  it('round-trips 100 random valid tilings with a solution and meta', () => {
    fc.assert(
      fc.property(
        randomBoardArbitrary(),
        fc.array(fc.boolean(), { minLength: 225 }),
        (board, bits) => {
          const solution: Solution = board.puzzle.pieces.map((_, index) => bits[index] ?? false);
          const targets = computeTargets(board, solution);
          const puzzle: Puzzle = {
            ...board.puzzle,
            rowTargets: targets.rows,
            colTargets: targets.cols,
          };
          const meta = { seed: 'abc', tier: 'hard' as const, extra: [1, { y: null }] };
          const file = toPuzzleFile({ puzzle, solution, meta });

          const result = parsePuzzleFile(JSON.parse(JSON.stringify(file)));

          expect(result).toEqual({ ok: true, value: { puzzle, solution, file } });
        },
      ),
      { seed: 42, numRuns: 100 },
    );
  });
});
