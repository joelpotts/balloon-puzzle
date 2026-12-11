/** The sections of the Help page, in order, as the in-page links name them. */
export const HELP_SECTIONS = ['tutorial', 'rules', 'keys', 'credits', 'about'] as const;

export type HelpSectionId = (typeof HELP_SECTIONS)[number];

/** Narrows a route hash such as `#tutorial` to a section id, or `null` for anything else. */
export function sectionFromHash(hash: string): HelpSectionId | null {
  return HELP_SECTIONS.find((id) => hash === `#${id}`) ?? null;
}

/**
 * Scrolls a section into view and moves focus to its heading, so keyboard and screen-reader
 * users land where sighted users do. The app uses hash routing, so this never touches
 * `location.hash`. Headings are named `<id>-title` and are focusable (`tabindex="-1"`, or a
 * `summary`).
 */
export function jumpToSection(id: HelpSectionId, isMotionReduced: boolean): void {
  const heading = document.getElementById(`${id}-title`);
  if (heading === null) {
    return;
  }
  heading.scrollIntoView({ behavior: isMotionReduced ? 'auto' : 'smooth', block: 'start' });
  heading.focus({ preventScroll: true });
}
