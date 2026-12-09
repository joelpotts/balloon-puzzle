# BP-23 · Web app scaffold (Vite, router, Pinia, storage, Playwright)

| Field | Value |
|---|---|
| Milestone | M5 |
| Size | **M** |
| Model | **Sonnet 5.5** |
| Depends on | BP-01 (can run in parallel with the engine track; import `@game/engine` once BP-02 lands) |
| Plan refs | PLAN §6 intro, §6.1 (routes), §6.3 (stores), §6.7 (persistence), §6.8 (theme interface), §6.11 (security/privacy), §8 (web tests tooling) |

## Goal
An empty but production-shaped Vue app: routing, stores, the persistence adapter, the theme provider and all test tooling. Later stories only add features.

## Scope

### App setup
- `apps/web` (`@game/web`): Vite + Vue 3 (`<script setup lang="ts">`), **vue-router with `createWebHashHistory`**, **Pinia**. No UI library. Plain CSS with custom properties in `src/styles/`.
- Depends on `@game/engine` (`workspace:*`) and imports only from the package root.

### Routes (PLAN §6.1)
Placeholder views:

| Route | View |
|---|---|
| `#/` | `HomeView` |
| `#/daily` and `#/daily/:date` | `PlayView` |
| `#/p/:code` | `PlayView` |
| `#/stats` | `StatsView` |
| `#/help` | `HelpView` |
| `#/settings` | `SettingsView` |

Plus a not-found view that redirects to `#/`.

### `AppHeader`
Title (from the theme strings) and nav links.

### Persistence adapter (`src/persistence/storage.ts`, PLAN §6.7)
- Keys:
  - `bp:v1:settings`
  - `bp:v1:game:<puzzleKey>`
  - `bp:v1:games-index` (LRU array of `{ key, savedAt, completed }`; max 30; evict the oldest *completed* entry first, then the oldest overall)
  - `bp:v1:daily`
  - `bp:schema` (number)
- API: `load<T>(key, fallback, validate)`, `save(key, value)` (catches `QuotaExceededError`: evicts one LRU game and retries once), `remove`, `clearAll()` (removes only `bp:*` keys), `migrate(migrations: Array<(storage) => void>)` run at startup.
- **Never throw** on corrupt JSON: fall back to the default and `console.warn` once.

### Stores
Create empty `useGameStore`, `useDailyStore` and `useSettingsStore` with typed state shapes from PLAN §6.3, so later stories fill in the logic. `useSettingsStore` persists to `bp:v1:settings` immediately:
```ts
{ themeId: 'plain', inputMode: 'tool' | 'cycle', sound: false, reducedMotion: 'system' | 'on' | 'off', showTimer: true }
```

### Theme layer skeleton (`src/themes/`)
- `types.ts`: the `Theme` interface exactly as in PLAN §6.8:
  - `id`, `name`
  - `strings`: `piece`, `pieces`, `remove`, `removed`, `keep`, `kept`, `appTitle`
  - `tokens`, `PieceSkin`, `palette`, `removeAnimationMs`, `sounds?`, `shareGlyphs`
- `ThemeProvider.vue`: `provide`s the active theme, writes `tokens` as CSS variables on `document.documentElement`, and lazy-loads the theme via `import()` (`themes/registry.ts`: `{ plain: () => import('./plain') }`).
- `useTheme()` composable.
- **`plain` theme:** neutral words (`piece`, `remove`, `removed`, `keep`, `kept`, appTitle "Balloons"), a `PieceSkin` that's a simple rounded rectangle, and share glyphs `■ □ ?`.

### Security and privacy (PLAN §6.11)
- CSP `<meta http-equiv="Content-Security-Policy">` in `index.html`: `default-src 'self'; script-src 'self'; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'`. Adjust only if the Vite dev server needs it, and keep production strict.
- System font stack only (no web fonts, no CDNs).

### Lint
The Vue lint rules (one attribute per line, camelCase props/events, `<script setup lang="ts">`, type-based props, etc.) are already in the root `eslint.config.js`. Add a `src/shims-vue.d.ts` (or use `vue-tsc` for typecheck) so `.vue` imports type-check.

Add to the root `eslint.config.js`, scoped to `apps/web/src/**` excluding `src/themes/**`: a rule (custom `no-restricted-syntax` with string literal matching, or a small script) that fails on the words `balloon`, `pop` and `popped` in string literals and templates **outside** `src/themes/**`. Allowlist test files.

### Testing tooling
- Vitest project `web` with `happy-dom` and `@vue/test-utils`.
- **Playwright** (`apps/web/e2e/`), with projects:
  - `desktop-chromium`
  - `mobile-webkit` (iPhone 13 profile)
  - `mobile-chromium` (Pixel 7)

  It uses `webServer` running `vite preview`.
- Script **`e2e`** in `apps/web/package.json` runs Playwright (CLAUDE.md relies on this name).
- Add `@axe-core/playwright`.
- CI runs the E2E suite.

## Acceptance criteria
- [ ] `pnpm --filter @game/web dev` serves the app, and every route renders its placeholder.
- [ ] Unit tests for the storage adapter: corrupt JSON fallback, quota eviction order, LRU cap, `clearAll` leaves non-`bp:` keys alone, migrations run once.
- [ ] Theme provider test: tokens are applied as CSS vars; switching theme swaps them.
- [ ] One E2E smoke test (home loads with no console errors) passes in all three Playwright projects in CI.
- [ ] The theme-words lint catches `"pop"` placed in a core component (verify locally and revert).
- [ ] The production build has no external network requests (checked in the E2E smoke test via `page.on('request')`).
