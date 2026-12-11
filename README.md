# Balloons

A logic puzzle web app. The player pops rectangular balloons on an N×N grid until every row and
column clue is exactly right: a clue is the number of **cells** in that line still covered by
standing balloons. Every puzzle has exactly one solution that can be found by logic alone.

## Repository

A pnpm workspace. Nothing depends on the web app or the CLI.

| Path | Package | What it is |
|---|---|---|
| `packages/engine` | `@game/engine` | pure TypeScript game logic: rules, solver, generator, grader, formats, RNG, daily schedule. See its [README](packages/engine/README.md), which is also the porting reference |
| `packages/cli` | `@game/cli` | Node CLI `balloons`, a consumer of the engine |
| `apps/web` | `@game/web` | Vue 3 + Vite + Pinia app, a consumer of the engine |

## Commands

Requires Node 22 or newer and pnpm.

| Task | Command |
|---|---|
| install | `pnpm i` |
| lint, types and tests | `pnpm lint && pnpm typecheck && pnpm test` |
| auto-fix style | `pnpm format && pnpm lint:fix` |
| build | `pnpm build` |
| web dev server | `pnpm --filter @game/web dev` |
| web end-to-end tests | `pnpm --filter @game/web e2e` |
| engine tests in real browsers | `pnpm --filter @game/engine test:browser` |

## Documentation

- [`PLAN.md`](PLAN.md): the design, and the source of truth for architecture, formats and
  algorithms.
- [`stories/`](stories/README.md): the work, split into stories with an index and dependency graph.
- [`CLAUDE.md`](CLAUDE.md): working rules for contributors and coding agents.
- [`CHANGELOG.md`](CHANGELOG.md): generator versions and what changed in each.

## Credits

> Balloons is based on **Tilepaint**, a logic puzzle published by Nikoli Co., Ltd., with original puzzles and presentation. Learn the original: https://www.nikoli.co.jp/en/puzzles/tilepaint/.
> Balloons is not affiliated with or endorsed by Nikoli.
> Balloons was also inspired by a December 2026 puzzle from **Puzzled Pint**: https://puzzledpint.org/.

## About / AI assistance

> Balloons was designed and built with the assistance of an AI assistant (a large language model).
>
> The puzzles are not made by AI: every puzzle comes from the app's own puzzle generator, which builds it from a seed and checks it has exactly one solution.
