import { describe, expect, it } from 'vitest';

import { decodeCode } from '@game/engine';

import { EXAMPLE5_CODE } from '../components/board/testHelpers';
import { handleRequest } from './engineOps';
import { nonUniqueCode } from './testPuzzles';

describe('handleRequest analyse', () => {
  it('returns the solution and grade of a unique puzzle', () => {
    const reply = handleRequest({ id: 7, op: 'analyse', args: [EXAMPLE5_CODE] });

    expect(reply).toMatchObject({
      id: 7,
      ok: true,
      value: { count: 1, exhausted: true, solution: '01101001001011', grade: { tier: 'medium' } },
    });
  });

  it('returns only the count for a puzzle with two solutions', () => {
    const reply = handleRequest({ id: 1, op: 'analyse', args: [nonUniqueCode()] });

    expect(reply).toEqual({ id: 1, ok: true, value: { count: 2, exhausted: true } });
  });

  it('answers a bad code with an error reply', () => {
    const reply = handleRequest({ id: 3, op: 'analyse', args: ['not a code'] });

    expect(reply).toMatchObject({
      id: 3,
      ok: false,
      error: { code: expect.any(String) as string },
    });
  });
});

describe('handleRequest generate', () => {
  it('returns a decodable code, a solution string and a grade', () => {
    const reply = handleRequest({
      id: 2,
      op: 'generate',
      args: ['bp27-test', { size: 5, tier: 'easy' }],
    });

    expect(reply.ok).toBe(true);
    if (!reply.ok || !('code' in reply.value)) {
      throw new Error('expected a generate reply');
    }
    expect(decodeCode(reply.value.code).ok).toBe(true);
    expect(reply.value.solution).toMatch(/^[01]+$/);
    expect(reply.value.grade.tier).toBe('easy');
  });

  it('passes an engine error through', () => {
    const reply = handleRequest({
      id: 4,
      op: 'generate',
      args: ['bp27-test', { size: 99, tier: 'easy' }],
    });

    expect(reply).toMatchObject({ id: 4, ok: false, error: { code: 'BAD_PARAMS' } });
  });
});
