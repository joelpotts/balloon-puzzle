# Vue conventions (`apps/web`)

Vue 3.5+, `<script setup lang="ts">`, Pinia, vue-router (hash history), Vite. No UI library. Read PLAN §6 for the app design.

## Single-file component layout

Blocks always come in this order (lint: `vue/block-order`), and the script is always `<script setup lang="ts">`:
```vue
<script setup lang="ts">
// 1. imports (external, then @game/engine, then relative)
// 2. interface Props / types
// 3. defineProps, defineEmits, defineModel (in that order; lint: vue/define-macros-order)
// 4. composables and stores (useTheme(), useGameStore(), …)
// 5. local state (ref, reactive)
// 6. computed values
// 7. functions (event handlers named handleX)
// 8. watchers and lifecycle hooks
</script>

<template>
  …
</template>

<style scoped>
…
</style>
```

### Props and emits
- **Type-based props**, declared with an interface named `Props` (lint: `vue/define-props-declaration`). Defaults use destructuring (Vue 3.5+, reactive):
  ```ts
  interface Props {
    pieceId: number;
    isHighlighted?: boolean;
  }
  const { pieceId, isHighlighted = false } = defineProps<Props>();
  ```
- **Emits** use the named-tuple form (lint: `vue/define-emits-declaration`). Event names are **camelCase** verbs or nouns describing what happened:
  ```ts
  const emit = defineEmits<{
    pieceAction: [pieceId: number, action: PieceAction];
    pieceFocus: [pieceId: number];
  }>();
  ```
- **Never mutate props.** Emit an event, or use `defineModel` for true two-way values (settings toggles).
- **Refs** always have an explicit type parameter when the initial value doesn't make the type obvious (lint: `vue/require-typed-ref`): `const hint = ref<Step | null>(null);`.

### Templates
- **One attribute per line** once an element has more than one (lint: `vue/max-attributes-per-line`; Prettier `singleAttributePerLine`):
  ```vue
  <!-- ✅ -->
  <PieceView
    :pieceId="piece.id"
    :state="marks[piece.id]"
    @pieceAction="handlePieceAction"
  />
  <button type="button">Undo</button>

  <!-- ❌ -->
  <PieceView :pieceId="piece.id" :state="marks[piece.id]" @pieceAction="handlePieceAction" />
  ```
- **camelCase** for props and events in templates too (`:pieceId`, `@pieceAction`). Lint: `vue/attribute-hyphenation`, `vue/v-on-event-hyphenation`. Native `aria-*` and `data-*` attributes stay hyphenated.
- **PascalCase** component tags (`<BoardView />`), self-closing when there's no content.
- **Keep logic out of templates.** Anything more than a property access, a simple comparison or a function call goes into a `computed` or a function in the script.
- `v-for` always has a stable `:key` from the data (`piece.id`), never the loop index. Never put `v-if` and `v-for` on the same element.
- **No `v-html`** (lint error). User-provided strings must never be rendered as HTML.
- Event handlers are named `handleX` (`handleUndo`, `handlePieceAction`). Use inline arrow functions only for trivial argument passing.

### Size and splitting
- A component should do one thing. If the script grows past about **100 lines** or the template past about **80 lines**, extract a child component or a composable.
- **Logic that isn't about rendering** (calculations, timers, keyboard navigation, storage) lives in a **composable** (`src/composables/useX.ts`) or a plain `.ts` module, where it can be unit-tested without mounting.
- Composables are named `useX`, return an object of refs, computeds and functions, and clean up after themselves (`onScopeDispose` for listeners and timers).

## State (Pinia)

- **Setup-style stores** only:
  ```ts
  export const useGameStore = defineStore('game', () => {
    const marks = ref<Marks>([]);
    const evaluation = computed(() => evaluate(board.value, marks.value));
    function act(pieceId: number, action: PieceAction): void { … }
    return { marks, evaluation, act };
  });
  ```
- **Stores hold state and call engine functions.** No game rules in stores or components: if you're writing puzzle logic, it belongs in `@game/engine`.
- State is changed only through store actions, never by assigning store state from a component.
- **Persistence** goes only through `src/persistence/storage.ts` (keys `bp:v1:*`). Components never touch `localStorage` directly.

## Engine use

- Import only from `@game/engine` (lint).
- **Cheap calls** (`evaluate`, `applyBatch`, history, `encodeCode`/`decodeCode`, `findMistakes`, `nextStep`) can run on the main thread.
- **Heavy calls** (`generate`, `countSolutions`, `grade`) run **only through the worker** (`useEngineWorker()`).

## Theme seam

- Core components never contain theme words ("balloon", "pop", "popped") or theme visuals. Get wording from `useTheme().strings` and colours from CSS custom properties (`var(--piece-fill-0)`).
- Piece visuals come from the theme's `PieceSkin` component.
- Anything theme-specific (text, SVG, animation, sounds, share glyphs) lives in `src/themes/<id>/`.

## Styling

- `<style scoped>` in components. Global styles only in `src/styles/` (reset, CSS variables, typography).
- Colours, spacing and radii come from **CSS custom properties** (theme tokens). Never hard-code theme colours in core components.
- Class names are **kebab-case** and describe the role (`.board-grid`, `.clue-cell--exact`). Use BEM-style modifiers (`--exact`) for states.
- Use `rem` for type and spacing, and `var(--cell)` for board geometry. Design mobile-first, and add `@media (min-width: …)` for larger screens.
- Animate only `transform` and `opacity`, and always honour reduced motion (`@media (prefers-reduced-motion: reduce)` plus the app setting class).

## Accessibility (required for every component)

- Use **semantic elements**:
  - `<button type="button">` for anything clickable (never a clickable `div`)
  - `<a>` for navigation
  - `<dialog>` or `role="dialog"` with focus trap for dialogs
- Every interactive element has an accessible name: visible text, an `aria-label` built from theme strings, or `aria-labelledby`. Screen-reader text is 1-based ("row 3").
- **State is never shown by colour alone**: add a shape, icon, pattern or text.
- **Visible focus:** don't remove outlines without a `:focus-visible` replacement (3 px, contrast ≥ 3:1).
- Everything works with the keyboard. Test with Tab, arrows, Space and Enter.
- Announce dynamic changes through the shared live region (`useAnnouncer()`), not ad-hoc `aria-live` elements.

## Self-review checklist (Vue)

- [ ] `<script setup lang="ts">` → template → `<style scoped>`; macros in order; type-based props and emits.
- [ ] One attribute per line when there's more than one; camelCase props and events; PascalCase tags; stable `:key`s.
- [ ] No logic beyond simple expressions in the template; non-render logic is in a composable or engine function.
- [ ] No game rules in components or stores; heavy engine calls only via the worker.
- [ ] No theme words or hard-coded theme colours outside `src/themes/`.
- [ ] Semantic elements, accessible names, focus visible, state not colour-only, keyboard works.
- [ ] Listeners and timers cleaned up; no direct `localStorage` access.
