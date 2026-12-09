# BP-01 · Monorepo scaffold, lint rules, CI

| Field | Value |
|---|---|
| Milestone | M0 |
| Size | **S** |
| Model | **Sonnet 5.5** (config work, but the engine purity rules must be exactly right) |
| Depends on | — |
| Plan refs | PLAN §1 (Architecture overview, dependency rules, repository layout), §8 (Testing tooling) |

## Goal
Create an empty but fully wired pnpm monorepo, so that every later story only adds code. CI must already enforce the engine's purity rules.

## Scope
**In:**
- Root files: `package.json` (private, **`"type": "module"`**, `packageManager` pinned), `pnpm-workspace.yaml` (`packages/*`, `apps/*`), `tsconfig.base.json`, `.editorconfig`, `.gitignore`, `.nvmrc` (Node 22 LTS or newer), `vitest.config.ts` with `test.projects: ['packages/*', 'apps/*']` (Vitest 5 has no `vitest.workspace.ts`).
- `.prettierignore` excludes `*.md`: the plan, stories and skills are hand-formatted docs and are not run through Prettier.
- **Already in the repo, keep them as they are:** `eslint.config.js`, `.prettierrc.json` and `.prettierignore`. They hold the owner's style rules and the engine purity rules, and were tested against sample files. Don't rewrite them; only add to them if this story needs it, and explain why in the PR.
- Packages with placeholder `src/index.ts` and one trivial test each:
  - `packages/engine`: name `@game/engine`, ESM, `exports` → `./dist/index.js` + types; build with `tsc -b`.
  - `packages/cli`: name `@game/cli`, `bin: { "balloons": "./dist/main.js" }`, depends on `@game/engine` via `workspace:*`.
  - `apps/web` is **not** created here (BP-23 owns it), but the workspace globs must already include `apps/*`.
- Root scripts: `build`, `typecheck` (`tsc -b`), **`lint` = `eslint . && prettier --check .`**, `lint:fix` = `eslint . --fix`, `format` = `prettier --write .`, `test` (`vitest run`), `test:watch`.
- ESLint uses type-aware rules (`projectService`), so **every linted `.ts`/`.vue` file must belong to a tsconfig**: each package's tsconfig (or a `tsconfig.eslint.json` next to it) must include `src/` **and** `test/`, and root `scripts/*.ts` need a small root tsconfig.
- CI workflow (GitHub Actions in `.github/workflows/ci.yml`; adapt if the repo is hosted elsewhere) on push/PR: install with frozen lockfile → lint → typecheck → test → build.

**Out:** any engine logic, the web app.

## Implementation notes
- `tsconfig.base.json`: `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`, `verbatimModuleSyntax`, `module`/`moduleResolution` `NodeNext` (cli, engine) and `target ES2022`.
- `packages/engine/tsconfig.json`: `"lib": ["ES2022"]`, **`"types": []`**. With no DOM and no Node typings, `window`, `document` and `process` fail to compile.
- The engine purity rules (banned globals, `Math.random`, enums, non-relative imports) and the consumer rule (no deep `@game/engine/*` imports) are **already in `eslint.config.js`**. Verify them; don't re-implement them.
- CI step **"engine has no runtime deps"**: a small Node script (`scripts/checkEngineDeps.mjs`) that fails if `packages/engine/package.json` has a non-empty `dependencies` or `peerDependencies`.
- Dev dependencies at the root (pin exact versions): `typescript`, `vitest`, `@vitest/coverage-v8`, `fast-check`, and everything `eslint.config.js` imports: `eslint`, `@eslint/js`, `typescript-eslint`, `eslint-plugin-vue`, `vue-eslint-parser`, `@stylistic/eslint-plugin`, `eslint-config-prettier`, `globals`, `prettier`. The config was tested with eslint 10.16.0, @eslint/js 10.0.1, typescript-eslint 8.75.0, eslint-plugin-vue 10.13.0, vue-eslint-parser 10.5.1, @stylistic/eslint-plugin 6.1.0, eslint-config-prettier 10.2.0, globals 17.15.0, prettier 3.10.2 and typescript 6.0.3. Use these, or newer versions if the config still passes.

## Acceptance criteria
- [ ] `pnpm i && pnpm lint && pnpm typecheck && pnpm test && pnpm build` succeeds from a clean clone.
- [ ] Adding `Math.random()` or `window` to `packages/engine/src/index.ts` makes `pnpm lint` and/or `pnpm typecheck` fail (verify locally, then revert; describe it in the PR).
- [ ] Adding `"dependencies": {"left-pad": "1"}` to the engine makes the CI dep-check fail.
- [ ] `node packages/cli/dist/main.js` runs (prints a placeholder) after build.
- [ ] CI workflow is green.

## Tests
One trivial Vitest test per package, proving the workspace config picks it up.
