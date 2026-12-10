import { describe, expect, it } from 'vitest';

import { balloonsTheme } from '../../themes/balloons';
import { plainTheme } from '../../themes/plain';
import { toolStatus } from './toolStatus';

describe('toolStatus', () => {
  it('names the tool and the long-press action in the theme words', () => {
    expect(toolStatus('primary', balloonsTheme.strings)).toBe('Tool: Pop. Long-press keeps.');
    expect(toolStatus('secondary', balloonsTheme.strings)).toBe('Tool: Keep. Long-press pops.');
    expect(toolStatus('primary', plainTheme.strings)).toBe('Tool: Remove. Long-press keeps.');
  });
});
