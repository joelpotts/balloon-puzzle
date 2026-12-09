import { describe, expect, it } from 'vitest';

import { ENGINE_PLACEHOLDER } from '../src/index.js';

describe('@game/engine workspace', () => {
  it('runs tests from the engine package', () => {
    expect(ENGINE_PLACEHOLDER).toBe('engine');
  });
});
