/** The line icons of the play screen, as SVG path data on a 24×24 grid. */
export const PLAY_ICON_PATHS = {
  clock: ['M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18z', 'M12 7v5l3 2'],
  share: ['M12 3v12', 'm7 8 5-5 5 5', 'M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6'],
  burst: ['M12 2v4M12 18v4M2 12h4M18 12h4M5 5l2.8 2.8M16.2 16.2 19 19M19 5l-2.8 2.8M7.8 16.2 5 19'],
  pin: ['M12 16v6', 'M8 3h8l-1 6 3 4H6l3-4z'],
  undo: ['M9 14 4 9l5-5', 'M4 9h10.5a5.5 5.5 0 0 1 0 11H11'],
  redo: ['m15 14 5-5-5-5', 'M20 9H9.5a5.5 5.5 0 0 0 0 11H13'],
  reset: ['M3 12a9 9 0 1 0 3-6.7L3 8', 'M3 3v5h5'],
  check: ['M11 4a7 7 0 1 0 0 14 7 7 0 1 0 0-14z', 'm20 20-4-4', 'm8 11 2 2 4-4'],
  hint: [
    'M9 18h6',
    'M10 21h4',
    'M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3Z',
  ],
  close: ['M6 6l12 12M18 6 6 18'],
  arrow: ['M5 12h14', 'm13 6 6 6-6 6'],
  screen: [
    'M5 4h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z',
    'M8 20h8M12 16v4',
  ],
  warning: ['M12 3 2 21h20L12 3Z', 'M12 10v5M12 18h.01'],
} as const;

export type PlayIconName = keyof typeof PLAY_ICON_PATHS;
