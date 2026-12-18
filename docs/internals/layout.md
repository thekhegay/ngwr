# Workspace layout

Part of [AGENTS.md](../../AGENTS.md). Read this before changing entry point counts, the harness list or the scripts layout.

## Workspace layout

A pnpm + Angular CLI monorepo with four projects:

- **`projects/lib/`** — the published package (`ngwr`). Almost every subfolder is
  a **tree-shakable secondary entry point** consumed as `ngwr/<name>`
  (`ngwr/button`, `ngwr/select`, `ngwr/overlay`, …). How many is `entryPoints`
  in `#core/generated/quality`, which `pnpm gen:quality` counts from the
  `exports` map in `projects/lib/package.json`. Read it there: this line used to
  restate it and went stale with every new component. Count from that map, not
  from the directory tree: `styles/` and
  `schematics/` are not entry points, and the nested ones are the charts
  (`ngwr/charts/<name>`) — among them the public
  legend `ngwr/charts/chart-legend` and `ngwr/charts/core`, whose exports are all
  `@internal` (see Shared code below) — the twenty-two
  `ngwr/i18n/<locale>`, the opt-in router adapters
  `ngwr/loading-bar/router` and `ngwr/tabs/router` that v14 added,
  `ngwr/table/router`, `ngwr/bottom-nav/router` and `ngwr/dialog/router`, and the CDK
  test harnesses (`testingEntryPoints` in the same file), which cover the form
  controls (`button`, `input`, `textarea`,
  `checkbox`, `switch`, `radio`, `select`, `input-number`, `input-otp`, `slider`,
  `rating`, `file-upload`, `color-picker`, `knob`, `form`, `schema-form`, `segmented`, `editor`), the overlays
  (`date-picker`, `dropdown`, `popover`, `dialog`, `drawer`, `toast`,
  `context-menu`, `popconfirm`, `command-palette`, `cascader`, `mention`),
  the data views (`table`, `tree`, `graph`, `sortable-list`, `list`), the navigation / disclosure set (`tabs`,
  `stepper`, `carousel`, `pagination`, `collapse`, `transfer`, `sidebar`, `bottom-nav`, `breadcrumbs`, `burger`), `splitter`,
  `resizable`, `compare`, `alert`, `empty`, `result`, `statistic`, `badge` (the tag), `back-top`,
  `skeleton`, `timeline`, `page-header`,
  `pull-to-refresh`, `speed-dial`, `load-state`, `copy-value`, `date-stamp`,
  `lightbox`, `tour`, `calendar`, `event-calendar`, `window`, `image-cropper`
  and **every chart** — each at
  `ngwr/<name>/testing`. Charts are NESTED since v15:
  `ngwr/charts/bar-chart`, harnesses at
  `ngwr/charts/bar-chart/testing`. Seven folders that used to sit beside
  `button` and `select` in `projects/lib` now live under one, which is the only
  thing that changed — they are ordinary entry points, in the same package, and
  `pnpm gen:exports` writes their keys like any other. `@use 'ngwr/animations'`
  is the keyframe UTILITY sheet (`styles/_animations.scss`), not a component;
  the animation EFFECTS are nested under the same name since 15.7
  (`ngwr/animations/blur-reveal`, `ngwr/animations/shimmer`, …). What they
  share lives in `projects/lib/animations/internal/`, which is NOT an entry
  point since v16: it has no `public-api.ts`, so `gen:exports` writes no key for
  it and an app cannot import it. Each effect imports it by a relative path
  (`../internal`), and the library builder bundles every entry point in one
  Rolldown pass, so a module two entry points share is emitted once, as a chunk
  beside the bundles in `fesm2022/` and `types/`, rather than copied into each.
  `projects/lib/splitter/internal/` is the same arrangement for the separator
  keys and the pointer capture `wr-splitter` and `[wrResizable]` share.
  Never import one EFFECT from another that way: an entry point reached by a
  relative path is bundled into its importer. A type from there that a public
  signature names needs an alias the effect exports (`WrRevealBy`,
  `WrBlurRevealBy`), or `check:package` reports it as unexported. The `ngwr/bits/*` components the package carried
  through 15.5 were removed in 15.6; the effects are not those. They export one more harness name than there are classes
  (`harnessClasses` in the same file): `WrCalendarDayHarness` is the
  one exported twice, since a date-picker's popup IS a calendar and
  `ngwr/date-picker/testing` keeps the name it shipped as.
  **One entry point is deliberately without one**: `virtual-scroll` is a thin
  wrapper over `cdk-virtual-scroll-viewport` whose whole observable behaviour is
  the window it measures — so every honest method would answer identically for a
  working component and a broken one. Do not "finish the set" by adding it.
  Built with **`@angular/build:library`**, not ng-packagr. TS path mapping:
  `ngwr/*` → `./projects/lib/*`, plus the bare `ngwr` → `./projects/lib/public-api.ts`
  (`provideWr`).
- **`projects/showcase/`** — the docs site (**ngwr.dev**): live demos + API
  docs, and where components are dogfooded. Docs are organised into six
  top-level clusters — **docs / guides / reference / charts / animations / icons**:
  getting-started under `app/docs/`, task guides under `app/guides/`, API
  pages under `app/reference/<cluster>/<name>/` (directives, pipes, services,
  utils, validators, interfaces) and component pages one folder deeper, in
  the sidebar group they sit under (`app/reference/components/<group>/<name>/`),
  the chart family under `app/charts/<group>/<name>/`, the effects under
  `app/animations/<group>/<name>/` and the icon-set browsers
  under `app/icons/`; the pre-v15 `/start/*` URLs redirect (`app/routing.ts`). Shared doc scaffolding (the
  `<ngwr-doc-*>` components, services, shiki highlighting) is in `app/_core/`
  (alias `#core/*`).
- **`projects/starter/`** — the StackBlitz starter the docs header and home page
  link to (`stackblitz.com/github/thekhegay/ngwr/tree/main/projects/starter`). A
  standalone npm app on ngwr FROM NPM, with its own `package.json`, `angular.json`
  and `tsconfig.json`: it is not in the root `angular.json`, the root `pnpm
  install` does not install it, and stylelint skips it. Keep it to what boots in
  StackBlitz's container — a `development` configuration that `serve` defaults
  to, and one `@use` per rendered entry point after `ngwr/theme` — and move its
  `ngwr` range when a major ships.
- **`projects/bench/`**: the app `check:perf` measures (`bench` in
  `angular.json`): never published, deployed or linked. One page, no router, the
  library from source through the same path mapping as the showcase. A fixture
  (`app/fixtures/<family>.ts`, listed in `app/registry.ts`) is one component in
  a typical setup plus named steps that drive it through the DOM (`app/dom.ts`).
  `app/track.ts` patches timers, observers and `addEventListener` on `window`,
  `document` and `<body>` before Angular loads, which is why `main.ts` imports
  the rest lazily, and `app/driver.ts` puts `window.ngwrBench` there for the
  runner: list, mount, step, unmount, and what is still live. A fixture starts
  no timer of its own, or the check reports it as the library's.
- **`projects/lib/theme/`** — the styling foundation: design tokens (CSS custom
  properties, `--wr-*`) and SCSS mixins under `theme/styles/`. Not a component.
- **`scripts/`** — build/release tooling, run via `tsx`, **one directory per
  verb since v15**: `build/` (lib, showcase, schematics, MCP server, icon sets,
  dist-asset copy), `check/` (standalone gates), `gen/` (every generated file),
  `release/`, plus `baselines/` for the recorded JSON files and `lib/` for
  shared code. A `check:x` script runs either a file in `check/` or a
  generator's own `--check`, because a generator that can verify its output is
  one file, not two: `check:selectors`, `check:css-vars`, `check:install` and
  `check:api-docs` are `gen/<name>.ts --check`. One check file differs from its
  script's name: `check:attrs` runs `check/unknown-attrs.ts`. `check:generated`
  (`check/generated.ts`) is the `pnpm lint` stage that runs `check:selectors`,
  `check:attrs` and `check:install` in one process.
  **The four browser-driven checks share `scripts/lib/dist-site.ts`** — the
  static server over `dist/showcase`, the route list, the "did you build it"
  guard, and `withDistBrowser`, which owns the server and the browser. The one
  thing they disagree on is its only parameter: `'spa' | '404'`. The contrast
  and state sweeps fall back to the SPA shell because an unresolved path is a
  client route; the two layout sweeps answer 404, because a target matching
  nothing has to fail the run rather than silently measure the home page.
  `check:perf` is the fifth user: `withDistBrowser` takes the root to serve
  (`dist/bench`) and the browser's launch options.

### Anatomy of an entry point — e.g. `projects/lib/alert/`

| File                 | Role                                                        |
| -------------------- | ----------------------------------------------------------- |
| `alert.ts`           | the `@Component` / `@Directive` (`ViewEncapsulation.None`)  |
| `alert.html`         | template (components only)                                  |
| `styles/_index.scss` | consumable styles — imported by apps as `@use 'ngwr/alert'` |
| `types/`             | public types                                                |
| `public-api.ts`      | the entry point's exports — what `exports` points at       |
| `index.ts`           | barrel (`export * from './public-api'`)                     |
| _(no per-folder config)_ | the `exports` map declares it; `pnpm gen:exports` writes that |

`@use 'ngwr/<name>'` resolves through the `sass` condition in
`projects/lib/package.json`'s `exports` map.

**A component with a `styleUrl` splits that one file in two, and the rule is
mechanical: rules go in `styles/_rules.scss`, never in `_index.scss`.** Thirty-one
components have a `styleUrl`, and a component stylesheet is its OWN Sass
compilation — `@use` deduplicates within one compilation, not across them — so a
`_index.scss` that both `@use`s the theme and holds the rules inlines a second
copy of `:root` and the box-sizing reset into the FESM bundle, at 35–42 kB
apiece when it was measured. It also wins the cascade over the app's own palette, since
Angular appends component `<style>` blocks after the linked stylesheet: twenty
components were quietly reverting a documented `@use 'ngwr/theme' with
($base-colors: …)` customisation. So `_index.scss` is the public entry (`@use
'../../theme/styles'` + `@forward 'rules'`) and the `styleUrl` shim forwards
`./styles/rules`. `package.spec.ts` walks the `@use` / `@forward` closure of every
`styleUrl` and fails on a theme-layer emission inside it, so getting this wrong is
a red test rather than a silent 40 kB.

**A component's `_index.scss` loads the styles of every ngwr component it
renders.** With the umbrella gone (see Theme), a consumer writes one `@use` per
component they place and never learns about the ones placed inside it:
`@use 'ngwr/table'` alone gave unstyled checkboxes and an unstyled pager. So for
each ngwr declarable in the component's `imports: []`, `_index.scss` adds one
line such as `@use '../../checkbox/styles' as checkbox-styles; // WrCheckbox`,
under the shared "Styles for the entry points this component's own markup
renders" comment. It goes in `_index.scss` and never in `_rules.scss`, which the
`styleUrl` shim would carry into the bundle. Sass deduplicates it within one
compilation, and `theme/styles.spec.ts` fails with
`ngwr/x renders WrY and never loads ngwr/y` when a line is missing.

Public types live in each entry point's
`types/` folder (an `index.ts` barrel re-exported through
`public-api.ts`), and a type declared in a `tokens/*.token.ts` belongs there
too — the token file holds the `InjectionToken`, its contract lives beside every
other type the entry point publishes. The folder was `interfaces/` until v15 and
the name was a lie in most of them: what it holds is unions and aliases as often
as it is an `interface`. Cross-cutting types (e.g. `WrMaybe`, `WrSafeAny`) live in
`projects/lib/utils/types/` and are imported from `ngwr/utils` — never from
`ngwr/utils/types`, which resolves inside the repo through the path alias and
is not an entry point, so a consumer's compiler cannot follow it.
