# BP-33 · Second demo theme proving the theme seam

| Field | Value |
|---|---|
| Milestone | M8 |
| Size | **S** |
| Model | **Haiku 5.5** |
| Depends on | BP-32 |
| Plan refs | PLAN §6.8 ("Proving the seam"), §10 (risk: theme abstraction leaks) |

## Goal
Prove that re-theming needs **no changes outside `src/themes/`** by adding a small second theme.

## Spec
- Add `src/themes/bubblewrap/`:
  - `strings`: `piece: 'bubble'`, `pieces: 'bubbles'`, `remove: 'press'`, `removed: 'pressed'`, `keep: 'keep'`, `kept: 'kept'`, appTitle stays "Balloons" (the product name)
  - `BubbleSkin.vue`: a translucent rounded square with a highlight; pressed = flattened with a crease line; kept = ● dot
  - `removeAnimationMs: 200`
  - `shareGlyphs: { solved: '🫧', unsolved: '⬜', hint: '💡' }`
- Register it in `themes/registry.ts`. That single line is the only allowed edit outside the theme folder.
- It appears in Settings → Theme.

## Acceptance criteria
- [ ] `git diff --stat` for this PR shows changes only under `apps/web/src/themes/**` (plus test files and the registry line). Paste it into the PR.
- [ ] E2E: switch to the Bubble wrap theme in Settings; the play screen, hints ("press"), live-region text and share text all use the new vocabulary.
- [ ] If any change outside `src/themes/` turns out to be needed, **stop**, fix the seam in core code in a separate PR first (removing the hard-coded wording or visuals), then finish this story.
