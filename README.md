# Balloons

A logic puzzle web app. The player pops rectangular balloons on an N×N grid until every row and
column clue is exactly right: a clue is the number of **cells** in that line still covered by
standing balloons. Every puzzle has exactly one solution that can be found by logic alone.

## Motives & Goals

> **TL;DR:** This is a smaller follow-up to my [Diamond Accords](https://github.com/joelpotts/diamond-accords) project. I built it to test some of the ideas about AI workflows that came out of that project, mainly having Claude estimate each story's size and pick the model best suited to implement it. Below I go through what I tested, how it went and what I still want to improve.

In Diamond Accords I wrote about how quickly software development is changing, and about building a workflow for working with LLMs and other AI tools. That project ended with a list of things I would do differently next time. Rather than wait for another big project, I wanted a smaller one where I could try those ideas out quickly.

### Inspiration

Balloons is inspired by a December 2026 puzzle from [Puzzled Pint](https://puzzledpint.org/). Their puzzle was itself based on Tilepaint, a logic puzzle published by Nikoli; Puzzled Pint took the game and added the theme of popping balloons. The rules engine, puzzles and tutorial here are my own, and the full credits are at the [bottom of this page](#credits).

### What I tested

**Sizing stories and matching the model to the task.** The main idea I wanted to test was having Claude give every story it writes a t-shirt size and recommend the model best suited to implement it. Of the 53 stories, Claude recommended Sonnet for 40, Haiku for 8 and Opus for only 5: the solver techniques, the generator's search and repair, and the difficulty tuning.

This worked well. Because Opus wrote the plan and the stories, most of the problem solving had already been done by a "smarter" model, which left Sonnet and Haiku with mainly the implementation. In theory this should save tokens and money, but I don't have a good way to measure that.

**Implementing stories in parallel.** A change that came out of this project is running stories in parallel, which later became the `run-stories` skill. I ask Opus to implement a set of stories that don't overlap and are safe to build at the same time. It starts a sub-agent for each story, using the model named in that story. When a sub-agent finishes, Opus verifies its work itself before merging it and marking the story as done. This definitely sped up development.

### Outcome

Together with Claude, I completed all 53 stories. The result is a working puzzle game: a pure TypeScript engine with a solver, puzzle generator and difficulty grader, a command-line tool, and a Vue web app that can be installed and played offline. A new daily puzzle is generated on each player's device every day, and the app has a tutorial, three themes and a full accessibility audit, scoring 100 for accessibility in Lighthouse.

### What I still want to improve

**Playtest between batches.** Having Opus verify each sub-agent's work caught a lot, such as stories going out of scope and tests that didn't check enough. But some bugs only showed up when I actually played the game. The Pop and Keep toggle only changed what a tap did on touch screens, not a mouse click, and at one point the clue numbers rendered tiny. All the tests passed both times. A verifying agent checks the work against the story and the tests, not against how the game feels to play. Next time I will play the app myself after each batch of stories, before starting the next one.

**Stop Claude adding features I didn't ask for.** Claude is still eager to add features nobody asked for. For example, I asked for a daily puzzle game, but it was Claude that decided to add a calendar page for playing past puzzles. It's a great addition, and in this case I was happy to keep most of the extra features, but Claude added them to the plan without asking me. Next time I will be much more granular in the planning step, and I will tell Claude explicitly to ask me before it adds anything I didn't request.

**Design the UX earlier.** In both this project and Diamond Accords, I first built an MVP and only afterwards created a design from the ground up and implemented it. I suspect there is a better point in the process for this. On the projects I've worked on, I have only ever implemented UX, not been part of creating it, so more experience with how that pipeline traditionally works would help me fit it into an LLM-driven workflow. In my next project I will aim to create the UX earlier, to cut down on work that gets done twice.

### Closing thoughts

I learned a lot from Diamond Accords, and this project let me iterate on that workflow and come out with a better one. It was a small project, though, so it isn't clear yet how these ideas scale to something bigger. That is something to find out next time.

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
