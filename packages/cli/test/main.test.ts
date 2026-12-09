import { describe, expect, it } from 'vitest';

describe('@game/cli workspace', () => {
  it('runs tests from the cli package', () => {
    expect(typeof process.version).toBe('string');
  });
});
