// @ts-check
import eslint from '@eslint/js';
import tsEslint from 'typescript-eslint';
import ngEslint from 'angular-eslint';
import prettierRecommended from 'eslint-plugin-prettier/recommended';
import importX from 'eslint-plugin-import-x';

export default tsEslint.config(
  {
    ignores: ['dist', '_old', 'node_modules', '.angular', 'out-tsc'],
  },
  {
    files: ['**/*.ts'],
    extends: [
      eslint.configs.recommended,
      ...tsEslint.configs.recommendedTypeChecked,
      ...tsEslint.configs.stylisticTypeChecked,
      ...ngEslint.configs.tsRecommended,
      prettierRecommended,
    ],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    processor: ngEslint.processInlineTemplates,
    plugins: {
      'import-x': importX,
    },
    rules: {
      // ───── Angular (current style guide — angular.dev/style-guide) ─────
      '@angular-eslint/no-async-lifecycle-method': 'error',
      '@angular-eslint/no-attribute-decorator': 'error',
      '@angular-eslint/sort-lifecycle-methods': 'warn',
      '@angular-eslint/component-max-inline-declarations': ['error', { template: 1, styles: 1, animations: 1 }],
      '@angular-eslint/consistent-component-styles': 'error',
      '@angular-eslint/contextual-decorator': 'error',
      '@angular-eslint/no-duplicates-in-metadata-arrays': 'error',
      '@angular-eslint/no-forward-ref': 'error',
      '@angular-eslint/no-lifecycle-call': 'error',
      '@angular-eslint/no-pipe-impure': 'error',
      '@angular-eslint/no-queries-metadata-property': 'error',
      // Angular 22 narrowed this rule to only flag components that
      // explicitly opt out of OnPush via `ChangeDetectionStrategy.Eager`
      // or the deprecated `Default`. Omitting `changeDetection` is now
      // the recommended path (defaults to OnPush) and the rule passes
      // it cleanly. Safe to leave on as the recommended default does.
      '@angular-eslint/prefer-host-metadata-property': 'error',
      '@angular-eslint/prefer-output-readonly': 'error',
      '@angular-eslint/prefer-standalone': 'error',
      '@angular-eslint/relative-url-prefix': 'error',
      '@angular-eslint/require-lifecycle-on-prototype': 'error',
      '@angular-eslint/use-lifecycle-interface': 'error',
      '@angular-eslint/use-pipe-transform-interface': 'error',

      // Current style drops the Component/Directive/Pipe/Service suffix.
      // `MatButton`, `MatTooltip`, `MatDialog` — not `MatButtonComponent`.
      '@angular-eslint/component-class-suffix': 'off',
      '@angular-eslint/directive-class-suffix': 'off',
      '@angular-eslint/pipe-prefix': 'off',

      // Signals-first preferences. `prefer-signals` flags `@Input`/
      // `@ViewChild`/`@Output` decorators; `prefer-signal-model` nudges
      // two-way bindings toward `model()`; `prefer-output-emitter-ref`
      // pushes `EventEmitter` → `output()`; `no-uncalled-signals` catches
      // `mySignal` references that forgot the `()`; `computed-must-return`
      // catches `computed(() => { foo(); })` where the callback drops
      // its value.
      '@angular-eslint/prefer-signals': 'error',
      '@angular-eslint/prefer-signal-model': 'error',
      '@angular-eslint/prefer-output-emitter-ref': 'error',
      '@angular-eslint/no-uncalled-signals': 'error',
      '@angular-eslint/computed-must-return': 'error',
      // Catches Observables that aren't piped through `takeUntilDestroyed`
      // (or another teardown). Major source of subscription leaks.
      '@angular-eslint/no-implicit-take-until-destroyed': 'error',

      // ───── TypeScript (Google TS style guide) ─────
      // Google: prefer interfaces over type aliases for object shapes.
      '@typescript-eslint/consistent-type-definitions': ['error', 'interface'],
      '@typescript-eslint/consistent-type-imports': ['error', { prefer: 'type-imports' }],
      '@typescript-eslint/no-unused-expressions': 'error',
      '@typescript-eslint/explicit-function-return-type': [
        'error',
        {
          allowExpressions: true,
          allowConciseArrowFunctionExpressionsStartingWithVoid: true,
        },
      ],
      '@typescript-eslint/no-inferrable-types': 'error',
      // Forbid `any` per Google guide — use `unknown` or specific types.
      '@typescript-eslint/no-explicit-any': 'error',
      // Forbid `#private` fields — use the `private` keyword instead.
      'no-restricted-syntax': [
        'error',
        {
          selector: 'PropertyDefinition[key.type="PrivateIdentifier"]',
          message: 'Use the `private` keyword instead of `#private` fields (Google TS style guide).',
        },
        {
          selector: 'MethodDefinition[key.type="PrivateIdentifier"]',
          message: 'Use the `private` keyword instead of `#private` methods (Google TS style guide).',
        },
      ],
      // Google: never use `var`.
      'no-var': 'error',
      // Google: parameter properties OK; visibility default is public; restrict explicit `public`.
      '@typescript-eslint/explicit-member-accessibility': [
        'error',
        {
          accessibility: 'no-public',
          overrides: { parameterProperties: 'explicit' },
        },
      ],
      // Google: no `_` on members, no `I` or `E` prefix on types.
      '@typescript-eslint/naming-convention': [
        'error',
        {
          selector: 'classProperty',
          format: ['camelCase', 'UPPER_CASE'],
          leadingUnderscore: 'forbid',
          trailingUnderscore: 'forbid',
        },
        {
          selector: ['classMethod', 'classicAccessor', 'autoAccessor', 'parameterProperty'],
          format: ['camelCase'],
          leadingUnderscore: 'forbid',
          trailingUnderscore: 'forbid',
        },
        // The name belongs to the base class: `_createContainer` is CDK's.
        { selector: ['classProperty', 'classMethod'], modifiers: ['override'], format: null },
        { selector: ['class', 'typeParameter'], format: ['PascalCase'] },
        // Apart from the entry above: a shared one hides `custom`, and `IUser` passes.
        {
          selector: ['interface', 'typeAlias'],
          format: ['PascalCase'],
          custom: { regex: '^I[A-Z][a-z]', match: false },
        },
      ],

      // ───── Imports ─────
      'import-x/no-empty-named-blocks': 'error',
      'import-x/no-duplicates': 'error',
      // ESLint 10 removed the FileEnumerator API the rule depends on, so
      // it's a no-op upstream until eslint-plugin-import-x implements an
      // alternative. Keep the rule listed (it'll start working again) and
      // silence the boot-time warning in the meantime.
      'import-x/no-unused-modules': [
        'error',
        {
          unusedExports: true,
          missingExports: false,
          suppressMissingFileEnumeratorAPIWarning: true,
        },
      ],
      'import-x/no-unassigned-import': 'error',
      'import-x/exports-last': 'error',
      'import-x/first': 'error',
      'import-x/newline-after-import': 'error',
      // Google: no default exports — *but* Angular's lazy-loading contract
      // (`loadComponent: () => import('./foo')`) requires them. Keeping the
      // rule off project-wide is simpler than chasing globs that match the
      // angular-eslint builder's absolute paths.
      'import-x/no-default-export': 'off',
      'import-x/order': [
        'error',
        {
          alphabetize: { order: 'asc', caseInsensitive: false },
          'newlines-between': 'always',
          groups: ['builtin', 'external', 'internal', 'parent', ['sibling', 'index']],
          pathGroups: [
            {
              pattern: '@angular/**',
              group: 'external',
              position: 'before',
            },
            {
              pattern: '{rxjs,rxjs/**}',
              group: 'external',
              position: 'before',
            },
            // `ngwr/*` sorts with the externals, which is where it always
            // sorted — alphabetically beside `vitest`, as every spec in the
            // library is written. It used to land there by accident: nothing
            // resolved the specifier, and an unresolved import defaults to
            // external. The library builder resolves it, because entry points
            // are declared in `projects/lib/package.json`'s `exports` now and
            // each one points at a real `public-api.ts` inside the project, so
            // import-x started calling it internal and 409 files were suddenly
            // in the wrong group. Nothing about where the code lives moved, so
            // the classification is pinned rather than the files rewritten.
            // The bare `ngwr` (`provideWr`) is listed on its own because
            // `ngwr/**` does not match a specifier with no slash.
            {
              pattern: '{ngwr,ngwr/**}',
              group: 'external',
            },
          ],
          pathGroupsExcludedImportTypes: [],
        },
      ],

      // ───── General ─────
      'no-bitwise': 'error',
      'no-console': 'error',
      'no-irregular-whitespace': 'error',
      'no-multiple-empty-lines': 'error',
      'no-redeclare': 'error',
      'no-sparse-arrays': 'error',
      'no-template-curly-in-string': 'error',
      'prefer-object-spread': 'error',
      'prefer-template': 'error',
    },
  },
  // Build / migration scripts run on Node — relax the no-console rule and
  // skip a few style rules that don't fit short CLI helpers.
  {
    files: ['scripts/**/*.ts'],
    rules: {
      'no-console': 'off',
      '@typescript-eslint/prefer-string-starts-ends-with': 'off',
      '@typescript-eslint/no-unnecessary-type-assertion': 'off',
      'prettier/prettier': 'off',
    },
  },
  {
    files: ['**/*.html'],
    extends: [...ngEslint.configs.templateRecommended, ...ngEslint.configs.templateAccessibility, prettierRecommended],
    rules: {
      'prettier/prettier': ['error', { parser: 'angular' }],
      // ───── Template — bug prevention & v22 control-flow ─────
      // Prevent accidental form submits on `<button>` without `type="..."`.
      '@angular-eslint/template/button-has-type': 'error',
      // `$any()` casts disable type-checking inside the template. `warn`
      // until the color-picker / time-panel / image-cropper / context-menu
      // templates are retyped — flip to `'error'` afterwards.
      '@angular-eslint/template/no-any': 'warn',
      // Duplicate attributes silently drop one of the values.
      '@angular-eslint/template/no-duplicate-attributes': 'error',
      // `@if (cond) {}` / `@for (… ) {}` with empty bodies are dead code.
      '@angular-eslint/template/no-empty-control-flow': 'error',
      // `attr="{{x}}"` runs an interpolation as a string attr — use `[attr]="x"`.
      '@angular-eslint/template/no-interpolation-in-attributes': 'error',
      // Invalid HTML nesting (e.g., `<a>` inside `<a>`, block tags in `<p>`).
      '@angular-eslint/template/no-nested-tags': 'error',
      // Non-null assertion (`foo!`) inside templates hides nullability
      // bugs. `warn` until the line-chart + image-cropper sites are
      // re-narrowed — flip to `'error'` afterwards.
      '@angular-eslint/template/no-non-null-assertion': 'error',
      // a11y: `tabindex > 0` breaks keyboard tab order.
      '@angular-eslint/template/no-positive-tabindex': 'error',
      // v22 control-flow ergonomics — prefer `@else if` and `@empty`.
      '@angular-eslint/template/prefer-at-else': 'error',
      '@angular-eslint/template/prefer-at-empty': 'error',
      // `[class.foo]="cond"` reads tighter than `[ngClass]="{ foo: cond }"`.
      '@angular-eslint/template/prefer-class-binding': 'error',
      // `@for (item of list; track item.id) { @let x = …; }` — flags loop
      // variables that should be bound via `@let` for clarity.
      '@angular-eslint/template/prefer-contextual-for-variables': 'error',
      // Void / no-content elements should self-close (`<wr-icon />`).
      '@angular-eslint/template/prefer-self-closing-tags': 'error',
      // `[prop]="'literal'"` → `prop="literal"`. Static-only attribute form.
      '@angular-eslint/template/prefer-static-string-properties': 'error',
      // `'a' + b + 'c'` → `` `a${b}c` ``.
      '@angular-eslint/template/prefer-template-literal': 'error',
    },
  },
  // Specs. A component spec's host is a throwaway that has to declare its
  // template inline — putting it in a `.html` file next to the code under test
  // would ship a fake component into the docs and the package. Selector
  // conventions and the JSDoc rules do not apply to a host that exists for one
  // `describe` block either.
  {
    files: ['**/*.spec.ts'],
    rules: {
      '@angular-eslint/component-max-inline-declarations': 'off',
      '@angular-eslint/component-selector': 'off',
      '@angular-eslint/prefer-standalone': 'off',
    },
  }
);
