# Changelog

## Generator versions

`GENERATOR_VERSION` (`packages/engine/src/version.ts`) changes whenever `generate(seed, params)` can give a different puzzle. The goldens in `packages/engine/test/golden/generate.test.ts` fail until a change is versioned: see the `generator-version-bump` skill. Newest first.

### Generator v1 (2026-12-09)

- **What changed:** initial generator. Clues count cells (BP-39), so a kept piece adds its cell count to each row and column it touches.
- **Why:** first published version; the goldens freeze it.
- **Affects:** everything.
- **Dailies:** none committed yet; the first daily files (BP-22) use v1.
