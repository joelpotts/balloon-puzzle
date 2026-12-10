import { describe, expect, it } from 'vitest';

import { DAILY_EPOCH } from '@game/engine';

import { resolveDailyRoute } from './dailyRoute';

const TODAY = '2027-01-10';

describe('resolveDailyRoute', () => {
  it('opens today for #/', () => {
    expect(resolveDailyRoute(undefined, TODAY)).toEqual({ kind: 'play', date: TODAY });
  });

  it('opens an archive date between DAILY_EPOCH and today', () => {
    expect(resolveDailyRoute('2027-01-03', TODAY)).toEqual({ kind: 'play', date: '2027-01-03' });
  });

  it('allows DAILY_EPOCH and today itself', () => {
    expect(resolveDailyRoute(DAILY_EPOCH, TODAY).kind).toBe('play');
    expect(resolveDailyRoute(TODAY, TODAY).kind).toBe('play');
  });

  it('redirects a future date', () => {
    expect(resolveDailyRoute('2027-01-11', TODAY)).toEqual({ kind: 'redirect' });
  });

  it('redirects a date before DAILY_EPOCH', () => {
    expect(resolveDailyRoute('2026-12-06', TODAY)).toEqual({ kind: 'redirect' });
  });

  it('says the daily has not started when the clock is before DAILY_EPOCH', () => {
    expect(resolveDailyRoute(undefined, '2026-12-06')).toEqual({ kind: 'notStarted' });
  });

  it.each([
    ['not a date', 'tomorrow'],
    ['an impossible date', '2027-02-30'],
    ['a short date', '2027-1-5'],
    ['an array', ['2027-01-05']],
  ])('redirects %s', (_name, param) => {
    expect(resolveDailyRoute(param, TODAY)).toEqual({ kind: 'redirect' });
  });
});
