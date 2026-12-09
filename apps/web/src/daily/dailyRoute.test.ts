import { describe, expect, it } from 'vitest';

import { resolveDailyRoute } from './dailyRoute';

const TODAY = '2027-01-10';

describe('resolveDailyRoute', () => {
  it('opens today for #/daily', () => {
    expect(resolveDailyRoute(undefined, TODAY, null)).toEqual({ kind: 'play', date: TODAY });
  });

  it('opens an archive date between the first daily and today', () => {
    expect(resolveDailyRoute('2027-01-03', TODAY, '2027-01-01')).toEqual({
      kind: 'play',
      date: '2027-01-03',
    });
  });

  it('allows the first date and today itself', () => {
    expect(resolveDailyRoute('2027-01-01', TODAY, '2027-01-01').kind).toBe('play');
    expect(resolveDailyRoute(TODAY, TODAY, '2027-01-01').kind).toBe('play');
  });

  it('redirects a future date', () => {
    expect(resolveDailyRoute('2027-01-11', TODAY, '2027-01-01')).toEqual({ kind: 'redirect' });
  });

  it('redirects a date before the first daily', () => {
    expect(resolveDailyRoute('2027-01-02', TODAY, '2027-01-03')).toEqual({ kind: 'redirect' });
  });

  it('redirects a date before the launch date when the manifest is unknown', () => {
    expect(resolveDailyRoute('2026-12-31', TODAY, null)).toEqual({ kind: 'redirect' });
  });

  it.each([
    ['not a date', 'tomorrow'],
    ['an impossible date', '2027-02-30'],
    ['a short date', '2027-1-5'],
    ['an array', ['2027-01-05']],
  ])('redirects %s', (_name, param) => {
    expect(resolveDailyRoute(param, TODAY, '2027-01-01')).toEqual({ kind: 'redirect' });
  });
});
