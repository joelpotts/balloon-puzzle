# BP-32 · Balloons theme skin, pop animation, sound

| Field | Value |
|---|---|
| Milestone | M8 |
| Size | **M** |
| Model | **Sonnet 5.5** |
| Depends on | BP-24 (BP-28 for the settings toggle) |
| Plan refs | PLAN §6.8 (Theme interface, balloon skin, states, reduced motion, sound), §6.9 (contrast, CVD) |

## Goal
The real "Balloons" look and feel, built entirely inside `src/themes/balloons/` through the Theme interface. This becomes the default theme.

## Spec (`src/themes/balloons/`)

### `index.ts`
Exports a `Theme`:
- `id: 'balloons'`, `name: 'Balloons'`
- `strings`: `piece: 'balloon'`, `pieces: 'balloons'`, `remove: 'pop'`, `removed: 'popped'`, `keep: 'keep'`, `kept: 'kept'`, `appTitle: 'Balloons'`
- `tokens`: board background, clue colours (ok/over/under), focus ring, piece outline
- `palette`: 6–8 balloon fill colours
- `removeAnimationMs: 450`
- `shareGlyphs: { solved: '🎈', unsolved: '⬜', hint: '💡' }`
- `WinEffect`: optional theme component (the confetti) that the win dialog renders; added to the `Theme` interface by this story
- no `sounds` URLs: the sounds are synthesised in code (see Sound)

### `BalloonSkin.vue` (SVG, `viewBox` sized to `width × height` cells, `preserveAspectRatio="none"` for the body)
States must differ by **shape or pattern**, not colour alone:
- **Undecided:** an inflated balloon body (a rounded rectangle with a large corner radius), a highlight sheen, and a small knot plus a short string at the bottom centre. Long balloons (1×3, 1×4) stay one balloon, not several.
- **Popped:**
  - play a burst animation once on the transition: scale up 1.1 over 120 ms, then shrink to 0 with 6 shard elements flying outward and fading, over about 330 ms
  - afterwards: a dashed outline plus a small crumpled "scrap" shape
  - un-popping (undo) re-inflates with a 150 ms scale-in
- **Kept:** inflated, plus a high-contrast ● marker (with an outline) in the centre.
- `highlighted`: a thick dashed outline. `mistake`: a ⚠ badge. Hover (pointer: fine only): a slight lift.

### Motion
- When `prefers-reduced-motion: reduce` matches, or the setting is On, replace all animations with a 120 ms opacity fade.
- Use only CSS animations and transitions (transform/opacity), no JS animation loops.

### Win animation
A light confetti of balloon shapes rising behind the dialog for about 1.5 s (reduced motion: none).

### Sound (optional, off by default)
- Web Audio API. Load the buffers only after the first user interaction and only if `sound` is on.
- Files are self-hosted under `public/sounds/balloons/`. **Use only assets with a clear license** (CC0 or self-made). Record the source and license in `public/sounds/balloons/LICENSES.md`. If none is available, synthesise a short "pop" with an oscillator and noise burst in code.
- `// OPEN-QUESTION Q12`

### Default theme
Set `themeId` default to `'balloons'`. The plain theme stays selectable.

## Acceptance criteria
- [ ] All "balloon"/"pop" wording lives in `src/themes/balloons/**` (lint passes).
- [ ] Grayscale screenshot test (Playwright with a CSS `filter: grayscale(1)` injected): the three states are visually distinguishable (committed baseline, reviewed by a human).
- [ ] Colour contrast: state graphics ≥ 3:1 against the board, and clue text ≥ 4.5:1 (axe plus manual check of the palette; document the values in the PR).
- [ ] CVD check: palette and states reviewed under deuteranopia/protanopia simulation (Chrome DevTools rendering emulation); screenshots attached to the PR.
- [ ] With reduced motion on, no element animates for more than 150 ms (E2E with `page.emulateMedia({ reducedMotion: 'reduce' })`, checked via `getAnimations()`).
- [ ] No dropped frames are noticeable on a mid-range phone when popping (manual check, noted in the PR).
