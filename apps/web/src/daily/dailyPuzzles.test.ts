import { beforeEach, describe, expect, it, vi } from 'vitest';

import { dailyParams, dailySeed, encodeCode, generate } from '@game/engine';

import { createInlineEngineClient } from '../engine/inlineEngine';
import { EngineWorkerError } from '../engine/useEngineWorker';
import { clearGeneratedDailies, generateDaily } from './dailyPuzzles';

const MONDAY = '2027-01-04';

beforeEach(() => {
  clearGeneratedDailies();
});

describe('generateDaily', () => {
  it('makes the same puzzle as the engine does for the date', async () => {
    const expected = generate(dailySeed(MONDAY), dailyParams(MONDAY));

    const made = await generateDaily(MONDAY, createInlineEngineClient());

    expect(expected.ok).toBe(true);
    expect(made.code).toBe(expected.ok ? encodeCode(expected.value.puzzle) : '');
  });

  it('keeps a made daily for the session, so the worker is asked once', async () => {
    const engine = createInlineEngineClient();
    const generateSpy = vi.spyOn(engine, 'generate');

    const first = await generateDaily(MONDAY, engine);
    const second = await generateDaily(MONDAY, engine);

    expect(second).toBe(first);
    expect(generateSpy).toHaveBeenCalledOnce();
  });

  it('shares one worker call between two callers that ask at the same time', async () => {
    const engine = createInlineEngineClient();
    const generateSpy = vi.spyOn(engine, 'generate');

    await Promise.all([generateDaily(MONDAY, engine), generateDaily(MONDAY, engine)]);

    expect(generateSpy).toHaveBeenCalledOnce();
  });

  it('does not keep a failure, so the next try generates again', async () => {
    const engine = createInlineEngineClient();
    vi.spyOn(engine, 'generate').mockRejectedValueOnce(
      new EngineWorkerError('GENERATION_FAILED', 'no puzzle found'),
    );

    await expect(generateDaily(MONDAY, engine)).rejects.toMatchObject({
      code: 'GENERATION_FAILED',
    });
    const retried = await generateDaily(MONDAY, engine);

    expect(retried.code).toMatch(/^[A-Za-z0-9_-]+$/);
  });
});
