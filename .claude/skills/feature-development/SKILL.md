---
name: feature-development
description: Use when implementing a story from stories/ (e.g. "do BP-07", "implement the share code story"), or any new feature or change to the TypeScript engine, CLI or Vue web app in this repo. Gives the step-by-step workflow (read, plan, implement, verify, report) and the project's TypeScript, Vue, readability and testing conventions.
---

# Feature development

How to implement a story (or any feature) in this repo so that the result is **correct, readable and consistent** with the rest of the code. Follow every step in order. Don't skip steps because a story looks small.

This is a personal hobby project, not a production system. The priorities, in order:

1. **Correct:** meets the story's acceptance criteria and PLAN.md.
2. **Readable:** a person can understand any function in one read.
3. **Consistent:** looks like the code around it.
4. **Fast enough:** meets the performance targets in the story or PLAN §3.10, without sacrificing (2) unless the cost is drastic (see `reference/conventions.md` → "Readability vs performance").

## Reference files (read before writing code)

| File | Read when |
|---|---|
| `reference/conventions.md` | **Always.** Naming, functions, comments, errors, readability vs performance. |
| `reference/typescript.md` | **Always.** TypeScript rules and patterns. |
| `reference/vue.md` | Any change under `apps/web/`. |
| `reference/testing.md` | **Always.** Where tests go, how to write them, what to cover. |

The lint rules in `eslint.config.js` enforce part of these conventions. Code must pass lint, but **passing lint is not enough**: the reference files cover what lint can't check.

---

## Step 1: Understand the task

1. Open the story file (`stories/BP-NN-*.md`). Read all of it.
2. Read **every PLAN.md section** listed in the story's "Plan refs". Use `Grep` for the heading and read the whole section, not just the first lines.
3. Check the story's **dependencies** are done: the files, exports or scripts the story relies on must exist. Grep for them. If one is missing, **stop** and tell the user which story is blocking. Don't build the missing piece yourself.
4. Read the existing code you'll touch or sit next to: at least one neighbouring file in the same folder, so that you copy its patterns (imports, naming, test layout).
5. List anything ambiguous:
   - If PLAN.md answers it, follow PLAN.md (PLAN.md wins over the story; fix the story file and mention it).
   - If it's one of the open questions in PLAN §11, use the stated default and add `// OPEN-QUESTION Qn: <one line>` at the spot.
   - If neither answers it and the choice affects behaviour, formats or public API, **ask the user** before coding. If it's a purely internal choice, pick the simplest option that matches existing code and note it in your report.

## Step 2: Plan

Before editing, write a short plan in your reply (S stories: 3–6 bullets; M/L: a list per file):
- the files to create or change, with one line each on why
- the new exported functions, types and components, with signatures
- the tests you'll add, mapped to the acceptance criteria
- any risk (performance, determinism, a public API change)

For **L** stories, also split the work into checkpoints that each end with passing tests (e.g. "window routine + unit tests" → "T3/T4 registered + example log test" → "fixtures" → "soundness property test").

## Step 3: Set up

- Work on a branch named `bp-NN-short-name` (e.g. `bp-07-share-code`), created from the default branch. If you're already on the story's branch, stay on it.
- `pnpm i` if dependencies changed or `node_modules` is missing.
- Run `pnpm lint && pnpm typecheck && pnpm test` once **before** changing anything, so you know the starting state. If it's already failing, tell the user and don't fix unrelated failures unless asked.

## Step 4: Implement

Work in small steps, and run the relevant tests after each step.

1. **Types first.** Write the interfaces and type aliases from the story or PLAN.md exactly as specified (names, field order, comments).
2. **Tests next for exact specs.** When the story gives exact expected values (test vectors, example logs, golden strings, error codes), write those tests first and watch them fail.
3. **Implementation.** Follow the reference conventions. Keep functions small and named after what they do. Pure logic goes in `.ts` modules; Vue components only wire state to the template.
4. **Remaining tests.** Unit tests for every branch the acceptance criteria mention, plus property tests where the story asks for them.
5. **Docs.** TSDoc on every exported function, type and constant. Update READMEs or PLAN.md only if the story says so, or if you changed something they describe.

Rules while implementing:
- **Stay in scope.** Implement what the story asks. Note nice-to-haves as follow-ups in your report instead of building them.
- **Don't change public APIs, formats or exported names** that other stories rely on, unless the story says so.
- **New dependencies:**
  - never in `packages/engine`
  - avoid them in `packages/cli`
  - in `apps/web`, only if the story names them, or with a one-line justification in your report
  - pin exact versions
- **Generation output:** if your change could alter what `generate(seed, params)` returns, use the **`generator-version-bump`** skill before finishing.
- **Never** hand-edit golden files or files in `apps/web/public/daily/`. Never weaken, skip or delete a test to make it pass.
- No `console.log` left behind, no commented-out code, no `TODO` without a story id or `OPEN-QUESTION`.

## Step 5: Verify

Run these and make them all pass:
```sh
pnpm lint          # ESLint + prettier --check
pnpm typecheck
pnpm test
pnpm --filter @game/web e2e     # only if you touched apps/web
```
- `pnpm format` (Prettier write) and `pnpm lint --fix` fix most style problems. **Review what `--fix` changed**; don't commit fixes you haven't read.
- If a test fails three times in a row after real attempts to fix it, **stop and report**: what fails, what you tried and your best guess. Don't loop, and don't rewrite the test to match broken code.
- For web changes, also check them in a browser when possible (dev server, the example puzzle at `#/p/AQVBUgQCkCIyEhERng`). Say so if you couldn't.
- For anything with a performance target, run the opt-in bench (`BENCH=1 pnpm test -- <file>`) and record the numbers.

Then do the self-review: go through the checklist at the end of each reference file you read, and fix what you find.

## Step 6: Commit

- Commit at logical checkpoints on the story branch, with messages like `BP-07: encode share code`. Use the imperative mood and stay under 72 characters, with a body for anything non-obvious.
- **Don't push or open a pull request unless the user asked you to.**

## Step 7: Report

End with a report in this shape (it doubles as the PR description):
```md
## BP-NN: <title>

### What changed
- <file or area>: <one line>

### Acceptance criteria
- [x] <criterion copied from the story>, with a note on how it's verified (test name, or a manual check)
- [ ] <criterion not met>, and why

### Decisions and deviations
- <choices the story left open, deviations from the story (and the PLAN.md section that justified them), OPEN-QUESTION markers added>

### Performance (if the story has targets)
- <measured numbers vs targets>

### Follow-ups
- <anything out of scope you noticed>
```
Report honestly. If something wasn't run or doesn't work, say so plainly.
