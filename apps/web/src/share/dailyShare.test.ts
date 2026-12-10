import { describe, expect, it } from 'vitest';

import type { DailyResult, DailyResults } from '../daily/dailyResults';
import { balloonsTheme } from '../themes/balloons';
import { plainTheme } from '../themes/plain';
import { buildDailyShare, formatShareTime } from './dailyShare';

const DAILY_URL = 'https://example.org/#/daily';

/** A daily solved on its own day, so it counts for the week row. */
function solvedOnDay(number: number, timeMs: number, hintsUsed: number): DailyResult {
  return { solved: true, timeMs, hintsUsed, checksUsed: 0, completedOnDay: true, number };
}

describe('buildDailyShare', () => {
  it('builds the plain-theme text for a Thursday in a week with four solved days', () => {
    const today = solvedOnDay(42, 272_000, 0);
    const results: DailyResults = {
      '2026-12-07': solvedOnDay(39, 60_000, 0),
      '2026-12-08': solvedOnDay(40, 60_000, 0),
      '2026-12-09': solvedOnDay(41, 60_000, 0),
      '2026-12-10': today,
    };

    const text = buildDailyShare({
      date: '2026-12-10',
      result: today,
      params: { size: 8, tier: 'hard', weekday: 4 },
      results,
      theme: plainTheme,
      dailyUrl: DAILY_URL,
    });

    expect(text).toMatchInlineSnapshot(`
      "Balloons #42 · Thu 10 Dec 2026
      Hard 8×8 ■ 4:32  ?0
      Week: ■■■■□□□
      https://example.org/#/daily"
    `);
  });

  it('builds the balloons-theme text with hints and a 🎈 solved glyph', () => {
    const today = solvedOnDay(42, 272_000, 2);
    const results: DailyResults = {
      '2026-12-07': solvedOnDay(39, 60_000, 0),
      '2026-12-08': solvedOnDay(40, 60_000, 0),
      '2026-12-09': solvedOnDay(41, 60_000, 0),
      '2026-12-10': today,
    };

    const text = buildDailyShare({
      date: '2026-12-10',
      result: today,
      params: { size: 8, tier: 'hard', weekday: 4 },
      results,
      theme: balloonsTheme,
      dailyUrl: DAILY_URL,
    });

    expect(text).toMatchInlineSnapshot(`
      "Balloons #42 · Thu 10 Dec 2026
      Hard 8×8 🎈 4:32  💡2
      Week: 🎈🎈🎈🎈⬜⬜⬜
      https://example.org/#/daily"
    `);
  });

  it('shows an hour-plus time as h:mm:ss', () => {
    const today = solvedOnDay(42, 3_725_000, 0);

    const text = buildDailyShare({
      date: '2026-12-10',
      result: today,
      params: { size: 8, tier: 'hard', weekday: 4 },
      results: { '2026-12-10': today },
      theme: balloonsTheme,
      dailyUrl: DAILY_URL,
    });

    expect(text.split('\n')[1]).toBe('Hard 8×8 🎈 1:02:05  💡0');
  });

  it('spans a month boundary: the Monday is in December and the Sunday in January', () => {
    const today = solvedOnDay(35, 60_000, 0);
    const results: DailyResults = {
      '2026-12-28': solvedOnDay(31, 60_000, 0),
      '2026-12-29': solvedOnDay(32, 60_000, 0),
      '2026-12-30': solvedOnDay(33, 60_000, 0),
      '2026-12-31': solvedOnDay(34, 60_000, 0),
      '2027-01-01': today,
      // Saturday is after the date, so it stays unsolved even though it is marked as solved on the day.
      '2027-01-02': solvedOnDay(36, 60_000, 0),
    };

    const text = buildDailyShare({
      date: '2027-01-01',
      result: today,
      params: { size: 6, tier: 'easy', weekday: 5 },
      results,
      theme: plainTheme,
      dailyUrl: DAILY_URL,
    });

    expect(text.split('\n')).toEqual([
      'Balloons #35 · Fri 1 Jan 2027',
      'Easy 6×6 ■ 1:00  ?0',
      'Week: ■■■■■□□',
      DAILY_URL,
    ]);
  });

  it('counts an archive solve in the week as unsolved', () => {
    const today = solvedOnDay(42, 60_000, 0);
    const results: DailyResults = {
      '2026-12-09': { ...solvedOnDay(41, 60_000, 0), completedOnDay: false },
      '2026-12-10': today,
    };

    const text = buildDailyShare({
      date: '2026-12-10',
      result: today,
      params: { size: 8, tier: 'hard', weekday: 4 },
      results,
      theme: plainTheme,
      dailyUrl: DAILY_URL,
    });

    expect(text.split('\n')[2]).toBe('Week: □□□■□□□');
  });

  it('never includes board information, only the summary, the week and the link', () => {
    const today = solvedOnDay(42, 60_000, 0);

    const text = buildDailyShare({
      date: '2026-12-10',
      result: today,
      params: { size: 8, tier: 'hard', weekday: 4 },
      results: { '2026-12-10': today },
      theme: plainTheme,
      dailyUrl: DAILY_URL,
    });

    expect(text.split('\n')).toHaveLength(4);
  });
});

describe('formatShareTime', () => {
  it.each([
    [0, '0:00'],
    [5_000, '0:05'],
    [272_000, '4:32'],
    [3_599_999, '59:59'],
    [3_600_000, '1:00:00'],
    [3_725_000, '1:02:05'],
  ])('formats %i ms as %s', (timeMs, expected) => {
    expect(formatShareTime(timeMs)).toBe(expected);
  });
});
