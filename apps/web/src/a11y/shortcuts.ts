/** A game-wide keyboard shortcut (PLAN §6.4). */
export type Shortcut = 'undo' | 'redo' | 'hint' | 'check' | 'reset' | 'help';

/** The parts of a `KeyboardEvent` that decide a shortcut. */
export type ShortcutKey = Pick<
  KeyboardEvent,
  'key' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey'
>;

/** The shortcut a key press stands for, or `null`. Plain letters never fire with Ctrl/Cmd/Alt held. */
export function shortcutFor(event: ShortcutKey): Shortcut | null {
  const key = event.key.toLowerCase();
  const hasCommand = event.ctrlKey || event.metaKey;
  if (hasCommand && !event.altKey) {
    if (key === 'z') {
      return event.shiftKey ? 'redo' : 'undo';
    }
    return key === 'y' && event.ctrlKey ? 'redo' : null;
  }
  if (event.altKey || hasCommand) {
    return null;
  }
  switch (key) {
    case 'h':
      return 'hint';
    case 'c':
      return 'check';
    case 'r':
      return 'reset';
    case '?':
      return 'help';
    default:
      return null;
  }
}

/** True when typing in this element must not trigger shortcuts. */
export function isTextEntry(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement ||
    target.isContentEditable
  );
}
