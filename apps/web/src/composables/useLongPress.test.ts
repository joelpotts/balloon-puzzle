import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { effectScope } from 'vue';

import { LONG_PRESS_MOVE_TOLERANCE_PX, LONG_PRESS_MS, useLongPress } from './useLongPress';
import type { UseLongPress } from './useLongPress';

const ORIGIN = { clientX: 100, clientY: 100 };

let onLongPress: ReturnType<typeof vi.fn<() => void>>;
let press: UseLongPress;

beforeEach(() => {
  vi.useFakeTimers();
  onLongPress = vi.fn<() => void>();
  press = effectScope().run(() => useLongPress(onLongPress))!;
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useLongPress', () => {
  it('fires at 400 ms and not before', () => {
    press.start(ORIGIN);

    vi.advanceTimersByTime(LONG_PRESS_MS - 1);
    expect(onLongPress).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);

    expect(onLongPress).toHaveBeenCalledOnce();
  });

  it('does not fire when released early', () => {
    press.start(ORIGIN);
    vi.advanceTimersByTime(LONG_PRESS_MS - 1);

    press.cancel();
    vi.advanceTimersByTime(10);

    expect(onLongPress).not.toHaveBeenCalled();
  });

  it('stays armed when the pointer moves exactly the tolerance', () => {
    press.start(ORIGIN);

    press.move({ clientX: 100 + LONG_PRESS_MOVE_TOLERANCE_PX, clientY: 100 });
    vi.advanceTimersByTime(LONG_PRESS_MS);

    expect(onLongPress).toHaveBeenCalledOnce();
  });

  it('is cancelled when the pointer moves more than the tolerance', () => {
    press.start(ORIGIN);

    press.move({ clientX: 100 + LONG_PRESS_MOVE_TOLERANCE_PX + 1, clientY: 100 });
    vi.advanceTimersByTime(LONG_PRESS_MS);

    expect(onLongPress).not.toHaveBeenCalled();
  });

  it('reports a fired long-press once so the following click can be ignored', () => {
    press.start(ORIGIN);
    vi.advanceTimersByTime(LONG_PRESS_MS);

    expect(press.consumeFired()).toBe(true);
    expect(press.consumeFired()).toBe(false);
  });

  it('does not report a long-press after a plain tap', () => {
    press.start(ORIGIN);
    press.cancel();

    expect(press.consumeFired()).toBe(false);
  });
});
