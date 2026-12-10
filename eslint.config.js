// @ts-check
/**
 * ESLint flat config for the whole workspace (engine, CLI, web app).
 *
 * Formatting is owned by Prettier (see .prettierrc.json). This file only adds
 * rules Prettier can't express, plus the project's own conventions.
 */
import js from '@eslint/js';
import stylistic from '@stylistic/eslint-plugin';
import prettierConfig from 'eslint-config-prettier';
import { defineConfig } from 'eslint/config';
import pluginVue from 'eslint-plugin-vue';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/** Short names that are clear in context (loop indices, grid coordinates, comparator args). */
const ALLOWED_SHORT_NAMES = ['_', 'a', 'b', 'c', 'i', 'j', 'k', 'r', 'x', 'y'];

const namingConvention = [
  'error',
  { selector: 'default', format: ['camelCase'], leadingUnderscore: 'allow' },
  { selector: 'import', format: ['camelCase', 'PascalCase'] },
  // UPPER_CASE for module constants, PascalCase for `as const` objects and Vue components.
  { selector: 'variable', format: ['camelCase', 'UPPER_CASE', 'PascalCase'] },
  { selector: 'typeLike', format: ['PascalCase'] },
  // Keys that need quotes ('--board-bg', 'bp:v1:settings', '1') are data, not identifiers.
  {
    selector: ['objectLiteralProperty', 'typeProperty'],
    modifiers: ['requiresQuotes'],
    format: null,
  },
  {
    selector: ['objectLiteralProperty', 'typeProperty'],
    // PascalCase: Vue component props such as a theme's `PieceSkin`.
    format: ['camelCase', 'UPPER_CASE', 'PascalCase'],
  },
];

/** esquery regex matching the theme words as whole words, any case. */
const THEME_WORDS = String.raw`/\b(balloons?|pop|popped)\b/i`;
const THEME_WORDS_MESSAGE =
  'Theme words ("balloon", "pop", "popped") belong in apps/web/src/themes/. Use useTheme().strings.';

const engineForbiddenGlobals = [
  'window',
  'document',
  'navigator',
  'localStorage',
  'sessionStorage',
  'process',
  'globalThis',
  'setTimeout',
  'setInterval',
  'TextEncoder',
  'TextDecoder',
  'crypto',
  'Intl',
  'Date',
  'Buffer',
].map((name) => ({
  name,
  message: 'The engine must stay platform-free (see CLAUDE.md "Engine rules").',
}));

export default defineConfig(
  {
    ignores: [
      '**/dist/**',
      '.tsbuild/**',
      '**/coverage/**',
      '**/node_modules/**',
      '**/playwright-report/**',
      'apps/web/public/**',
      // Agent worktrees are separate checkouts with work in progress; lint them from inside.
      '.claude/worktrees/**',
    ],
  },

  js.configs.recommended,
  tseslint.configs.recommendedTypeChecked,
  tseslint.configs.stylisticTypeChecked,
  pluginVue.configs['flat/recommended'],

  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
        extraFileExtensions: ['.vue'],
      },
    },
  },
  {
    files: ['**/*.vue'],
    languageOptions: {
      parserOptions: { parser: tseslint.parser },
      globals: globals.browser,
    },
  },

  {
    // The service worker (BP-37) runs in a worker scope, not a window.
    files: ['apps/web/src/sw/**/*.js'],
    languageOptions: { globals: globals.serviceworker },
  },

  // Turn off every rule that fights Prettier. Rules below this line are re-enabled on purpose.
  prettierConfig,

  {
    plugins: { '@stylistic': stylistic },
    rules: {
      // Owner preferences: always braces; `{` on the condition's line, `}` on its own line.
      curly: ['error', 'all'],
      '@stylistic/brace-style': ['error', '1tbs', { allowSingleLine: false }],

      // Owner preference: camelCase identifiers.
      camelcase: 'off',
      '@typescript-eslint/naming-convention': namingConvention,

      // Owner preference: avoid `any`. Use `unknown` and narrow it.
      '@typescript-eslint/no-explicit-any': 'error',

      // Readability.
      eqeqeq: ['error', 'always'],
      'no-nested-ternary': 'error',
      'no-else-return': ['error', { allowElseIf: false }],
      'object-shorthand': 'error',
      'prefer-template': 'error',
      'max-depth': ['error', 4],
      'max-params': ['error', 4],
      'id-length': ['error', { min: 2, exceptions: ALLOWED_SHORT_NAMES, properties: 'never' }],
      'no-console': ['error', { allow: ['warn', 'error'] }],

      // TypeScript hygiene.
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/consistent-type-definitions': ['error', 'interface'],
      '@typescript-eslint/switch-exhaustiveness-check': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      'no-restricted-syntax': [
        'error',
        { selector: 'TSEnumDeclaration', message: 'Use an `as const` object instead of an enum.' },
      ],
    },
  },

  {
    files: ['**/*.vue'],
    rules: {
      // Owner preference: one attribute per line once there is more than one.
      'vue/max-attributes-per-line': ['error', { singleline: { max: 1 }, multiline: { max: 1 } }],

      // camelCase everywhere, templates included.
      'vue/attribute-hyphenation': ['error', 'never'],
      'vue/v-on-event-hyphenation': ['error', 'never', { autofix: true }],
      'vue/custom-event-name-casing': ['error', 'camelCase'],
      'vue/component-name-in-template-casing': [
        'error',
        'PascalCase',
        { registeredComponentsOnly: false },
      ],

      // One way to write a component.
      'vue/component-api-style': ['error', ['script-setup']],
      'vue/block-lang': ['error', { script: { lang: 'ts' } }],
      'vue/block-order': ['error', { order: ['script', 'template', 'style'] }],
      'vue/define-macros-order': [
        'error',
        { order: ['defineOptions', 'defineProps', 'defineEmits', 'defineModel', 'defineSlots'] },
      ],
      'vue/define-props-declaration': ['error', 'type-based'],
      'vue/define-emits-declaration': ['error', 'type-literal'],
      'vue/require-typed-ref': 'error',
      'vue/multi-word-component-names': ['error', { ignores: ['App', 'Toolbar'] }],
      'vue/no-v-html': 'error',
      'vue/no-unused-refs': 'error',
      'vue/no-useless-v-bind': 'error',
      'vue/prefer-true-attribute-shorthand': 'error',
    },
  },

  // Engine: platform-free, zero-dependency, explicit public types.
  {
    files: ['packages/engine/src/**/*.ts'],
    rules: {
      'no-restricted-globals': ['error', ...engineForbiddenGlobals],
      'no-restricted-properties': [
        'error',
        {
          object: 'Math',
          property: 'random',
          message: 'Use createRng(seed); generation must be deterministic.',
        },
      ],
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '^(?!\\.{1,2}/)',
              message: 'The engine has no dependencies; import only relative files.',
            },
          ],
        },
      ],
      '@typescript-eslint/explicit-module-boundary-types': 'error',
    },
  },

  // Consumers use the engine's public entry point only.
  {
    files: ['packages/cli/**/*.ts', 'apps/**/*.{ts,vue}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@game/engine/*'],
              message: 'Import from "@game/engine" only (its public API).',
            },
          ],
        },
      ],
    },
  },

  // Heavy engine calls run in the Web Worker only (PLAN §6.6). Only the worker's own files
  // (engine.worker.ts, engineOps.ts, and the test-only inlineEngine.ts) and tests may import them. Replaces the consumer rule
  // above for these files, so its `@game/engine/*` pattern is repeated.
  {
    files: ['apps/web/src/**/*.{ts,vue}'],
    ignores: [
      'apps/web/src/engine/engine.worker.ts',
      'apps/web/src/engine/engineOps.ts',
      'apps/web/src/engine/inlineEngine.ts',
      'apps/web/src/**/*.test.ts',
    ],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@game/engine',
              importNames: ['generate', 'countSolutions', 'grade'],
              message:
                'Heavy engine calls run in the Web Worker only: use useEngineWorker() (PLAN §6.6).',
            },
            {
              name: './engineOps',
              message: "engineOps.ts is the worker's code; call it through useEngineWorker().",
            },
          ],
          patterns: [
            {
              group: ['@game/engine/*'],
              message: 'Import from "@game/engine" only (its public API).',
            },
            {
              group: ['**/engine/engineOps'],
              message: "engineOps.ts is the worker's code; call it through useEngineWorker().",
            },
          ],
        },
      ],
    },
  },

  // Theme seam: theme words live in apps/web/src/themes/ only (CLAUDE.md "Web app rules").
  // Replaces the base `no-restricted-syntax` list for these files, so the enum rule is repeated.
  {
    files: ['apps/web/src/**/*.{ts,vue}'],
    ignores: ['apps/web/src/themes/**', 'apps/web/src/**/*.test.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        { selector: 'TSEnumDeclaration', message: 'Use an `as const` object instead of an enum.' },
        { selector: `Literal[value=${THEME_WORDS}]`, message: THEME_WORDS_MESSAGE },
        { selector: `TemplateElement[value.raw=${THEME_WORDS}]`, message: THEME_WORDS_MESSAGE },
      ],
    },
  },
  {
    files: ['apps/web/src/**/*.vue'],
    // The credits carry the product name "Balloons" word for word (PLAN §13.3), in every theme.
    ignores: ['apps/web/src/themes/**', 'apps/web/src/components/help/CreditsSection.vue'],
    rules: {
      'vue/no-restricted-syntax': [
        'error',
        { selector: `VText[value=${THEME_WORDS}]`, message: THEME_WORDS_MESSAGE },
        { selector: `VLiteral[value=${THEME_WORDS}]`, message: THEME_WORDS_MESSAGE },
      ],
    },
  },

  // The CLI prints to stdout by design.
  {
    files: ['packages/cli/src/**/*.ts'],
    languageOptions: { globals: globals.node },
    rules: { 'no-console': 'off' },
  },

  // Tests and scripts: a bit more freedom, same naming and brace rules.
  {
    files: [
      '**/*.test.ts',
      '**/test/**/*.ts',
      '**/e2e/**/*.ts',
      'scripts/**/*.{ts,js,mjs}',
      '.claude/skills/**/*.mjs',
    ],
    languageOptions: { globals: globals.node },
    rules: {
      'no-console': 'off',
      'max-params': 'off',
      '@typescript-eslint/no-non-null-assertion': 'off',
    },
  },

  // Plain JS config files are not part of a tsconfig.
  {
    files: ['**/*.{js,mjs,cjs}'],
    extends: [tseslint.configs.disableTypeChecked],
    languageOptions: { globals: globals.node },
  },
);
