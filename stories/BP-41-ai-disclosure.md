# BP-41 · AI-assistance disclosure

> **Scope decision (user):** this is a personal project with no product or legal sign-off. The disclosure is voluntary and ethical, for players who would rather not use AI-assisted software. It is not a legal requirement, so no sign-off is needed.

| Field | Value |
|---|---|
| Milestone | M8 |
| Size | **S** |
| Model | **Haiku 5.5** |
| Depends on | BP-34 (Help page and credits) |
| Plan refs | PLAN §13.3 (credit text, must not change), §6.11 (no third-party calls), §6.9 (accessibility), §11 Q15 (strings in one place) |

## Goal
Tell players, plainly and where they can find it, that the app was designed and built with the help of an AI assistant (a large language model). Make clear that people reviewed the work, and that the puzzles come from the app's own deterministic generator, not from AI.

## Why
The reason is ethical, not legal. Some players would rather not use software made with AI assistance, and they should be able to find out. This is voluntary transparency. It is **not** a legal obligation (no Art. 50 duty applies: the app has no chatbot, and shows no AI-generated images, audio or video to players). Under the policy, code and text that people reviewed and edited don't count as "AI-generated". So the wording must say "with the assistance of" and must not say "made by AI".

## Spec

### 1. Make PLAN.md the source of truth for the wording
- Add **PLAN §13.4 "AI-assistance disclosure"**, holding the approved text below and saying where it appears. After that, the text is fixed in the same way as §13.3: change it only in PLAN, then copy it word for word.
- **Don't** edit the §13.3 credit text or merge the two. The Tilepaint/Nikoli credit stays exactly as it is.

### 2. Default text
```
About this app

{appTitle} was designed and built with the assistance of an AI assistant (a large language model). People reviewed and edited the design, the code and the text before release.

The puzzles are not made by AI: every puzzle comes from the app's own puzzle generator, which builds it from a seed and checks it has exactly one solution.
```
- `{appTitle}` comes from `useTheme().strings.appTitle`. Theme words are not hard-coded, and the core-component lint rule must stay green.
- A short plain comment where the text is defined says the wording is fixed in PLAN §13.4.
- Don't name a vendor or model in the text.
- The sentence about review must be true. The PR reviewer confirms it before merge.

### 3. Where it appears
- **Help page:** an "About this app" section, separate from Credits, which it sits next to. It's a heading plus plain text: no links, nothing loaded from outside, no `v-html`.
- **Root `README.md`:** the same text under an "About / AI assistance" heading, near the credits.
- **Not** in the share text, the board, the win moment or the first-run invitation, so play stays clean.
- `docs/ui-redesign-brief.md` §8 lists this as a required Help item. Keep the two in sync.

### 4. Accessibility
- A real heading, at the same level as Credits, so screen-reader users can find it by headings.
- Must pass the existing axe scan of Help (0 serious or critical issues).

## Out of scope
- Labels or watermarks on individual assets. The app has no AI-generated media; if any is added later, it needs its own label and metadata under the policy.
- A cookie, consent or tracking notice. Nothing changes there.
- The CLI. Its `--help` and README can get the same text in a follow-up if wanted.

## Acceptance criteria
- [ ] PLAN §13.4 added; §13.3 unchanged.
- [ ] Help shows an "About this app" section with the §13.4 text, using the theme's `appTitle` (unit test with the balloons and plain themes).
- [ ] Root `README.md` carries the same text word for word.
- [ ] A plain comment where the text lives points to PLAN §13.4.
- [ ] The Help E2E checks that the section is visible, and its axe scan has 0 serious or critical issues.
- [ ] No new runtime requests; CSP unchanged.
- [ ] `pnpm lint && pnpm typecheck && pnpm test` and `pnpm --filter @game/web e2e` green.
- [ ] The PR description notes that a reviewer confirmed the "people reviewed" sentence is accurate.
