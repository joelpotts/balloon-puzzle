import { describe, expect, it } from 'vitest';

import { ENGINE_VERSION, FORMAT_VERSION, GENERATOR_VERSION } from '../src/index.js';
import packageJson from '../package.json' with { type: 'json' };

describe('versions', () => {
  it('keeps ENGINE_VERSION in sync with package.json', () => {
    expect(ENGINE_VERSION).toBe(packageJson.version);
  });

  it('is at generator version 2 (BP-21 calibration) and format version 1', () => {
    expect(GENERATOR_VERSION).toBe(2);
    expect(FORMAT_VERSION).toBe(1);
  });
});
