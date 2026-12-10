/** One link in the top bar's main navigation. Route names come from `router.ts`. */
export interface TopBarLink {
  /** The vue-router route name the link goes to. */
  routeName: string;
  /** Visible text on desktop, and the accessible name on every screen size. */
  label: string;
  /** SVG path data for the phone icon. Empty when the link has no icon. */
  iconPaths: readonly string[];
  /** Shown only from 768 px up: on phone the title link already leads home. */
  desktopOnly: boolean;
}

/** The route name of today's daily (`#/`). The title link and the "Today" link go there. */
export const HOME_ROUTE_NAME = 'home';

/** The main navigation, in display order (BP-43 spec; PLAN §6.2 "title, nav"). */
export const TOP_BAR_LINKS: readonly TopBarLink[] = [
  { routeName: HOME_ROUTE_NAME, label: 'Today', iconPaths: [], desktopOnly: true },
  {
    routeName: 'newPuzzle',
    label: 'New puzzle',
    iconPaths: ['M12 5v14', 'M5 12h14'],
    desktopOnly: false,
  },
  {
    routeName: 'stats',
    label: 'Stats',
    iconPaths: ['M3 21h18', 'M5 11h3.5v7H5z', 'M10.25 5h3.5v13h-3.5z', 'M15.5 13H19v5h-3.5z'],
    desktopOnly: false,
  },
  {
    routeName: 'help',
    label: 'Help',
    iconPaths: [
      'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18z',
      'M9.6 9.4a2.5 2.5 0 1 1 3.4 2.4c-.6.3-1 .9-1 1.6v.5',
      'M12 17.2h.01',
    ],
    desktopOnly: false,
  },
  {
    routeName: 'settings',
    label: 'Settings',
    iconPaths: [
      'M4 6h9',
      'M19 6h1',
      'M4 12h3',
      'M11 12h9',
      'M4 18h11',
      'M19 18h1',
      'M13.8 6a2.2 2.2 0 1 0 4.4 0 2.2 2.2 0 1 0-4.4 0',
      'M6.8 12a2.2 2.2 0 1 0 4.4 0 2.2 2.2 0 1 0-4.4 0',
      'M14.8 18a2.2 2.2 0 1 0 4.4 0 2.2 2.2 0 1 0-4.4 0',
    ],
    desktopOnly: false,
  },
];
