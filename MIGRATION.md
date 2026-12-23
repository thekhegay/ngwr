# Migration guide

Most majors ship an `ng update` codemod that rewrites your templates,
TypeScript and stylesheets in place. Commit first, run the migration, then
review with `git diff` — a handful of edge cases always need a manual
touch-up. Not every major has one that rewrites: v10's and v11's breaking
changes are purely visual and carry no codemod, as the v10 section below
explains, and v13's migration only reports.

```bash
# One command, from whatever major you are on. It installs the latest release,
# then runs every migration newer than the version you had installed, in order.
ng update ngwr
```

**Do not step through the majors.** From 8.x that one command runs every migration from v9 on; from
6.x, every one from v7 on. v10 and v11 ship none, so there is nothing to skip. Sections are
newest-first, and where a major has a codemod its section names it as a step that command runs —
read every section between your version and the latest, because the codemods also REPORT what they
cannot rewrite.

**Never target a 7.x, 8.x or 9.x release** — not with `ng update ngwr@7`, `@8` or `@9`, not with
`ng add`, not with any `ng g ngwr:*`. Every release from 7.0.0 to 9.1.0 ships CommonJS schematics
under a `package.json` that declares `"type": "module"`, so Node loads them as ES modules and the
command dies with `exports is not defined in ES module scope`. 10.0.0 fixed the packaging. The one
command above never loads those files: the migrations it runs, v7, v8 and v9 included, are the ones
shipped inside the release it installs.

The "migrate each major version individually" refusal the Angular CLI prints is for Angular's own
packages — it matches `@angular/*` and `@nguniversal/*` and nothing else — and does not apply to
ngwr.

### If an `ng update ngwr@9` already failed with that error

It had already moved `package.json` and your lockfile to 9.x when the migration step crashed, and
nothing moved them back: the CLI restores `package.json` only when the install itself fails. A later
`ng update ngwr` therefore starts from 9.x and **silently skips the v9 migration** — the
`<wr-checkbox>` rename below, whose leftovers raise no error either. Do not count on reverting the
bump: committing it, which is how most people get past `Repository is not clean`, makes it stick.
Run the skipped step by name instead. It works however `package.json` was left:

```bash
ng update ngwr                                      # skip if the latest is already installed
# Commit that result first: ng update refuses a migration on a dirty tree too.
ng update ngwr --migrate-only --name=migration-v9   # the step the range skipped
```

`--name` runs the migration shipped inside the release you installed, never the 9.x copy that crashed, and
checks no version, so no range can leave it out. It rewrites only `<wr-checkbox>` bindings, which
none of v12 to v15 touches, so running it after them is safe.

A failed `ng update ngwr@7` or `@8` leaves the same hole for that major, and for each later one you
also tried: run each skipped migration the same way, oldest first (`migration-v7`, `migration-v8`).

### If `ng update ngwr` hung on 14.5.0 or earlier

Up to 14.5.0 the v14 migration could hang on an ordinary template, and the only way out was to
kill the command. By then the install had moved `package.json` to 14.x and any earlier migration
in that run had already written its changes, so the project looks upgraded. It is not: **the v14
renames were never applied**, and a later `ng update ngwr` starts from 14.x and skips them. Leftover
`closeable`, `totalItems`, `currentPage` or `wrSize` bindings compile without an error. 14.5.1 fixed
the hang; run the step it skipped by name:

```bash
ng update ngwr                                       # skip if the latest is already installed
# Commit that result first: ng update refuses a migration on a dirty tree too.
ng update ngwr --migrate-only --name=migration-v14   # the step the hang skipped
```

It rewrites the six v14 renames and prints the v14 report again. Running it on templates that are
already migrated changes nothing.

**The full guide lives at [ngwr.dev/docs/migration](https://ngwr.dev/docs/migration).** This file
carries the same breaks in short form, newest first, so the history is readable without leaving the
repository.

---

## 17.11 to 17.12

No codemod: nothing in the source changes. **Numbers follow the interface language, as dates do.**
This reaches an app that calls `provideWrI18n()` with a language that differs from `LOCALE_ID`: the
`wrNumber`, `wrBytes`, `wrDuration`, `wrRelativeTime`, `wrList` and `wrPlural` pipes and
`<wr-input-number>` write in the interface language and follow `WrI18n.use()`, and text typed into
the field is read in it too. An app without `provideWrI18n()` keeps `LOCALE_ID`.

A region stays. While `LOCALE_ID` is a region of the interface language, numbers keep it: with
`LOCALE_ID` `de-CH` and `defaultLocale: 'de'` the format is still Swiss, and typed `1.500` is 1.5.
`wrLocale()` from `ngwr/utils` is the same rule for your own code.

**Dates keep the region too.** With `LOCALE_ID` `en-GB` and `defaultLocale: 'en'` they were written
the American way: 12 November was `11/12/2026`, and the week began on Sunday. Now it is `12/11/2026`,
and the week begins on Monday. `withDates({ locale })` still pins another.

`wr-pagination`, `wr-badge`, `wr-statistic`, the counters, `wr-file-upload` and the charts
still read `LOCALE_ID`.

---

## v16 to v17

**`ng update ngwr` runs `migration-v17`.** v17 drops the theme tokens that were a second name for
something else, and `<wr-result>` takes `type` like the alert and the toast. Running it twice
changes nothing.

| Before                                           | After                         | Codemod                           |
| ------------------------------------------------ | ----------------------------- | --------------------------------- |
| `--wr-color-white`                               | `--wr-color-surface`          | Rewrites                          |
| `--wr-color-text-muted`, `--wr-color-text-faint` | `--wr-color-on-surface-muted` | Rewrites reads, lists a value set |
| `--wr-color-<intent>-soft-contrast`              | `--wr-color-<intent>-ink`     | Rewrites reads, lists a value set |

It reads `.ts`, `.html`, `.scss`, `.sass` and `.css` files. A place that sets
`--wr-color-text-muted`, `--wr-color-text-faint` or a `-soft-contrast` is listed, not renamed: the
library never read those, so the value reached your own rules alone, and on the new name it would
restyle every muted text or every intent ink. `-ink` is tuned per intent, so text that read
`-soft-contrast` shifts a shade.

| `<wr-result>`               | Before                    | After                      | Codemod     |
| --------------------------- | ------------------------- | -------------------------- | ----------- |
| Input                       | `status`                  | `type`                     | Rewrites    |
| Static value                | `status="error"`          | `type="danger"`            | Rewrites    |
| Value in a `[type]` binding | `'error'`                 | `'danger'`                 | Lists files |
| Type                        | `WrResultStatus`          | `WrResultType`             | Rewrites    |
| Class                       | `.wr-result--error`       | `.wr-result--danger`       | Rewrites    |
| Hook                        | `--wr-result-error-color` | `--wr-result-danger-color` | Rewrites    |

The input is renamed on `<wr-result>` alone, in templates and inline templates. `status` on
`<wr-load-state>` and on a step is unchanged. A bound `[type]` that names `'error'` is listed; any
other `'error'` typed as `WrResultType` stops the build.

**The file upload prints sizes as `wrBytes` does.** `3.4 KB` reads `3.4 kB`, and the number and the
unit follow `LOCALE_ID`. The catalog keys `fileUpload.size`, `fileUpload.unitByte`, `unitKb`,
`unitMb`, `unitGb` and `unitTb` are gone: delete them from your catalogs. No key replaces them, so
the migration lists each one by file and line, in `.ts` and `.json` catalogs, and rewrites nothing.

**The colour picker's HEX field prints 6 digits at full opacity.** `value` is written as before. A
spec that reads the field, `WrColorPickerHarness.getHex()` or the harness `color` filter expects
`#3969e2`, not `#3969e2ff`. The `HEX` caption under the field is gone; the input is named by
`aria-label`.

### Looks different in v17

No codemod here either, for the reason v10 gives. Check the pages.

| What                                                             | Before                                                   | After                                                                 | To keep the old look                                                                                                                               |
| ---------------------------------------------------------------- | -------------------------------------------------------- | --------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Table cell padding                                               | 10px by 14px                                             | 12px by 16px, on the spacing scale                                    | `--wr-table-cell-padding-y`, `-x`                                                                                                                  |
| Headings in `.wr-typeset`                                        | h1 extrabold, h3 to h6 semibold                          | All six bold                                                          | `--wr-typeset-headings-font-weight`, or your rule                                                                                                  |
| A `<wr-icon>` in a field affix, a select trigger and an option   | The default icon size                                    | The icon scale by field size: `sm`, `md`, `lg`                        | `--wr-input-group-icon-size`, `--wr-select-icon-size`, `--wr-option-icon-size`                                                                     |
| Text in a card, a collapse, sortable list rows and transfer rows | The page's size (16px); transfer rows 12px, 14px at `lg` | 14px. A card header stays 16px. Transfer rows 12, 14 and 16px by size | `--wr-card-font-size`, `--wr-collapse-font-size`, `--wr-collapse-header-font-size`, `--wr-sortable-list-font-size`, `--wr-transfer-item-font-size` |
| `--wr-chart-track`                                               | A 60% wash of `--wr-border-base`                         | `--wr-color-fill-strong`                                              | Set `--wr-chart-track`                                                                                                                             |
| The splitter divider                                             | A 4px bar under a bordered pill, primary on hover        | The handle `wrResizable` draws: an 8px strip, a hairline and a grip   | `--wr-splitter-divider-*` and `--wr-splitter-handle-*` size and colour it. `--wr-splitter-handle-border` is gone: the grip has no border           |
| A `selectable` graph node under the pointer                      | Flat                                                     | The shadow a hoverable card lifts to                                  | `--wr-graph-node-hover-shadow: none`                                                                                                               |
| Graph arrowheads                                                 | 6px long                                                 | 8px long                                                              | Nothing: the size is fixed                                                                                                                         |

The migration lists every use of `--wr-splitter-handle-border` by file and line.

---

## v15 to v16

**`ng update ngwr` runs `migration-v16`.** Every public function, constant and type that had no
prefix now carries the library's: a function takes `wr` and a capital, a constant `WR_`, a type
`Wr`. The old names are gone, with no alias. The codemod renames each import from the entry points
below and every use of it in the file, a namespace member (`utils.clamp`) and a re-export
included. It reads TypeScript only, since a template reaches these through a field of its own
component, and it leaves a same-named identifier from anywhere else alone: rxjs's `debounce`,
lodash's `clamp`, a `round` of your own.

| Entry point         | Before                                                                                                                                                                                                                                                                                                                                                                                      | After                                                                                 |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `ngwr/utils`        | `badgeLog`, `badgeWarn`, `badgeError`, `clamp`, `round`, `noop`, `debounce`, `throttle`, `randomId`, `numAttr`, `isDefined`, `isNonEmptyArray`, `isObservable`, `isSafeCssValue`, `toClassList`, `resolveCssColor`, `resolveCssColorChannels`, `resolveCssSize`, `getRootFontSize`, `getFocusableElements`, `trapFocus`, `watchColorScheme`, `hasModifier`, `isComposing`, `isPrintableKey` | `wr` and the name with a capital: `wrBadgeLog`, `wrClamp`, `wrIsDefined`              |
| `ngwr/utils`        | `KEYS`, `KEY_LABELS`                                                                                                                                                                                                                                                                                                                                                                        | `WR_KEYS`, `WR_KEY_LABELS`                                                            |
| `ngwr/utils`        | `Maybe`, `SafeAny`, `ResolveCssSizeOptions`, `ResolvedCssSize`, `WatchColorSchemeOptions`                                                                                                                                                                                                                                                                                                   | `Wr` and the name: `WrMaybe`, `WrSafeAny`                                             |
| `ngwr/color-picker` | `hslToRgb`, `hsvToRgb`, `rgbToHsl`, `rgbToHsv`, `parseHex`, `toHex`                                                                                                                                                                                                                                                                                                                         | `wrHslToRgb`, `wrHsvToRgb`, `wrRgbToHsl`, `wrRgbToHsv`, `wrParseHex`, `wrToHex`       |
| `ngwr/icon`         | `lucide`, `lucideIcons`, `svgIcon`, `LucideIconNode`                                                                                                                                                                                                                                                                                                                                        | `wrLucide`, `wrLucideIcons`, `wrSvgIcon`, `WrLucideIconNode`                          |
| `ngwr/date`         | `toLocalDate`, `isNamedFormat`                                                                                                                                                                                                                                                                                                                                                              | `wrToLocalDate`, `wrIsNamedFormat`                                                    |
| `ngwr/hotkey`       | `matchesHotkey`, `parseHotkeySpec`                                                                                                                                                                                                                                                                                                                                                          | `wrMatchesHotkey`, `wrParseHotkeySpec`                                                |
| `ngwr/i18n`         | `readI18nText`                                                                                                                                                                                                                                                                                                                                                                              | `wrReadI18nText`                                                                      |
| `ngwr/storage`      | `createMemoryStorage`                                                                                                                                                                                                                                                                                                                                                                       | `wrCreateMemoryStorage`                                                               |
| `ngwr/toast`        | `DEFAULT_TOAST_CONFIG`                                                                                                                                                                                                                                                                                                                                                                      | `DEFAULT_WR_TOAST_CONFIG`                                                             |
| `ngwr/charts/core`  | `chartAxis`, `chartColor`, `chartDash`, `chartMarker`, `chartMarkerExtent`, `chartMarkerPath`, `CHART_PALETTE`, `CHART_DASHES`, `CHART_MARKERS`                                                                                                                                                                                                                                             | `wrChartAxis` and the rest, `WR_CHART_PALETTE`, `WR_CHART_DASHES`, `WR_CHART_MARKERS` |

Unchanged: `provide*`, `with*`, `use*` and `inject*` functions, `NGWR_VERSION`, classes, pipes and
everything that already had the prefix.

**`ngwr/animations/core` is gone.** What the effects share is internal now, and an import of it
fails the build. The codemod lists each one and rewrites none: import the effect from
`ngwr/animations/<name>`, and keep a copy of any helper you used. `WrReveal`'s `by` input is typed
`WrRevealBy`, exported from `ngwr/animations/reveal`.

The codemod also lists a `vi.mock()` / `jest.mock()` factory or a dynamic `import()` of one of
these entry points, where the names are object keys it cannot follow. Running it twice changes
nothing.

**Three inputs, one option and one harness method changed name**, so one idea has one name across the library.

| Where                               | Before                   | After                                    | Codemod                              |
| ----------------------------------- | ------------------------ | ---------------------------------------- | ------------------------------------ |
| `WrToastOptions` (`WrToast.show()`) | `dismissible`            | `closable`                               | Rewrites, lists what it cannot place |
| `<wr-slider>`                       | `showLabel`              | `showValue`                              | Rewrites                             |
| `<wr-password-toggle>`              | `showLabel`, `hideLabel` | `showPasswordLabel`, `hidePasswordLabel` | Rewrites                             |
| `WrToastHarness`                    | `isDismissible()`        | `isClosable()`                           | Rewrites, lists what it cannot tie   |
| `WrPopover`, `WrDropdown`           | `isOpen.set(…)`          | `open()`, `close()`, `toggle()`          | Lists files                          |
| `WrPopconfirm`                      | `isOpen.set(…)`          | `open()`, `close()`                      | Lists files                          |

The codemod rewrites the attribute and the `[binding]` on that element alone, in `.html` files and
inline templates. It rewrites `dismissible` in the argument of `show()` on a `WrToast` and in an
object typed as `WrToastOptions`; one that reaches the toast through a variable or a spread it
lists by file and line. It rewrites `isDismissible()` on a harness the file got from
`getHarness(WrToastHarness)`, `getAllHarnesses()` or `harnessForFixture()`, and lists a call it
cannot tie to one.

**`isOpen` on a popover, a dropdown and a popconfirm is read-only.** Writing it moved the signal
without the panel. It is a `Signal<boolean>` now, so `isOpen.set()` and `isOpen.update()` fail the
build. The codemod lists each call, in TypeScript and on a `#ref="wrPopover"` in a template: call
`open()`, `close()` or `toggle()`.

---

## 15.5 to 15.6

**The `ngwr/bits/*` entry points are gone, with no replacement.** Every one of the twenty-five
animation and visual-effect components left the package, their `ngwr/bits/<name>/testing` harnesses
and `@use 'ngwr/bits/<name>'` stylesheets with them, and the `/bits/*` docs pages. Nothing moved: an
import from `ngwr/bits/<name>` fails the build, and the template that used `<wr-<name>>` needs a
component of your own. `@use 'ngwr/animations'`, the keyframe sheet, is unchanged. No codemod ships
for a removal.

---

## v14 to v15

**`ng update ngwr` runs `migration-v15`.** It rewrites what means the same thing in its new place,
and lists by file and line what needs a decision only you can make. It rewrites:

- the import, `@use` and `/testing` paths of the seven charts and the 21 bits, of `ngwr/drag-drop`
  and of `ngwr/icon/adapters/lucide`, in TypeScript, Sass and JSON;
- `provideWrDensity()`, `provideWrToastConfig()`, `provideWrStorage()`, `provideWrMeta()`,
  `provideWrDateAdapter()` and `provideWrTheme()` into one `provideWr()` with a feature each,
  imports included, wherever the call is a plain entry of a `providers` array. A bare
  `provideWrDateAdapter()` is deleted. `WrDateAdapterOptions` becomes `WrDatesOptions` and
  `ProvideWrStorageOptions` becomes `WrStorageOptions`;
- every `rgba(var(--wr-color-<name>-rgb), <alpha>)` it can read, into
  `color-mix(in srgb, var(--wr-color-<name>) <alpha>%, transparent)`, a renamed neutral mixing
  from its successor in the rename table below;
- every read of a neutral token in the rename table below;
- `[wrTypography]`'s `tone="dark"` and `tone="medium"`, `<wr-timeline-item color="medium">`, and
  the classes they emit.

It lists the rest, and changes nothing there: the `@use 'ngwr'` umbrella, a density setting with
no density sheet, a removed intent used anywhere, `[data-theme]` and `theme.dark`, a `-rgb` read or
a token declaration it could not rewrite, a provider call it could not move, and every removed
entry point, provider and input below. Each section says which half an item falls in. The
behaviour changes, from table sort to `wrAffix`, are in neither: the codemod does not rewrite or
list them.

The listed half mostly fails silently — a selector that stops matching, a `var()` at a token
nothing declares — so go through the report rather than waiting for the build. Commit first, and
review the rewrites with `git diff`. An app already on 15.0.0-rc.0 or rc.1, which shipped without
the codemod, gets it on its next `ng update ngwr`; running it again changes nothing.

**The Angular peers are `^22.2.0`**, where v14 accepted every later major (`>=22.0.0`). 15.0.0
said `^22.0.0` and was wrong: `ngwr/schema-form` needs 22.1 and `ngwr/sidebar` 22.2, and an older
22.x fails the build. A newer Angular major joins the range in a release once ngwr has been tested
on it.

### Dark mode follows `color-scheme`

The theme switches by the CSS standard now: `:root` declares `color-scheme: light dark`, and every
token that differs between the schemes is one `light-dark(<light>, <dark>)` value. So **the default
follows the OS**, with no JavaScript. A page that is not ready for dark writes
`:root { color-scheme: light; }` in its own stylesheet.

- **`[data-theme]` is gone.** Nothing writes the attribute and no rule reads it, so a
  `[data-theme='dark']` selector of your own matches nothing. Force a scheme with
  `WrTheme.set('light' | 'dark')` — `'auto'` hands it back to the OS — or write `color-scheme`
  yourself: on `<html>` for the page, on any element for its subtree. `WrTheme` in `'auto'` leaves
  a `color-scheme` you wrote on `<html>` alone; `set('light')` or `set('dark')` writes over it.
  Code that read the attribute to learn the scheme reads `WrTheme.resolved()` instead. The
  codemod lists every file that names `data-theme`.
- **`theme.dark`, `dark-selector()` and `$theme-attribute` are removed**, with no replacement
  helper. Write the dark value in the declaration itself: `color: light-dark(#0f172a, #e6ebf3)`.
  `light-dark()` takes colours only. The codemod lists each file.
- **Every `-rgb` token is removed**, theme and component alike. Replace
  `rgba(var(--wr-color-primary-rgb), 0.12)` with
  `color-mix(in srgb, var(--wr-color-primary) 12%, transparent)`. `--wr-color-backdrop-rgb` becomes
  the colour `--wr-color-backdrop`, `--wr-calendar-accent-rgb` goes in favour of
  `--wr-calendar-accent`, and `--wr-color-picker-rgb` is now `--wr-color-picker-color`, holding a
  whole colour. A leftover read drops its whole declaration, with no error. The codemod rewrites
  every `rgba(var(--…-rgb), <alpha>)` whose base token has a successor, and lists the rest: a
  `secondary` read, an interpolated name, an alpha it cannot read.
- **Three animation components changed a hook or a blend.** `--wr-star-border-stop` is removed:
  the ray's fade is fixed, at 10% then 16% in light and 10% in dark, so override the gradient on
  `.wr-star-border__ray` instead. `<wr-border-glow>`'s `--wr-border-glow-halo-blend`,
  `--wr-border-glow-fill-blend` and `--wr-border-glow-fill-scale` now default to `normal`,
  `normal` and `0.25` in both schemes; set them to `plus-lighter`, `soft-light` and `1` on a dark
  page to restore the old additive look. `[wrTilt]`'s glare blends `normal` in both schemes too,
  where light used `multiply` and dark `overlay`, so a `--wr-tilt-glare-color` of your own now
  paints at face value. The codemod lists `--wr-star-border-stop`; the blends are yours to check.
- **`provideWrTheme()` is removed.** `WrTheme` is root-provided, so delete the call. To change the
  storage key or the default mode, pass `withTheme()` to `provideWr()` (see
  [One `provideWr()` call](#one-providewr-call)); the `attribute` option is gone, from the config
  and from `wrThemePrePaintScript()` alike. `withTheme()` also creates the service at boot, as
  `provideWrTheme()` did, which is what applies a stored choice or a non-`auto` `defaultMode` on
  the first screen. Without the feature **the service is created on first `inject()`**, so an app
  whose first screen injects nothing paints the OS scheme. On a prerendered page, ship
  `wrThemePrePaintScript()` with the same options as well. The script writes `color-scheme` on
  `<html>` for a stored `light` or `dark` choice, or for a non-`auto` `defaultMode` passed to it,
  and nothing for `auto`. The codemod moves `provideWrTheme()` into `provideWr()` as `withTheme()`,
  and lists a call or a pre-paint script that passes `attribute`.
- **`wrThemeTokens()`, `wrIntentTokens()` and `wrContrastFor()` are removed**, and runtime
  rebranding with them. Rebrand at compile time: `@use 'ngwr/theme' with ($base-colors: (…))`
  moves the light side, and `@include theme.rebrand($colors, $dark)` moves both, its second map
  being the dark seeds. The codemod lists each file.
- **Code that reads a token in TypeScript gets the raw text.** `getPropertyValue('--wr-color-…')`
  returns `light-dark(…)` unresolved; read an element's computed `color` instead, and always do so
  before handing a colour to a canvas, which cannot draw `light-dark()`. `wrResolveCssColor()` from
  `ngwr/utils` is that read: it takes an element, any colour expression and a fallback. The codemod
  lists each `getPropertyValue()` of a colour token.
- **The browser floor is Chrome 123, Firefox 120 and Safari 17.5**, the first releases with
  `light-dark()`. Below them themed colours are lost outright rather than degraded.

### The palette is five intents

`secondary`, `light`, `medium` and `dark` are gone. What replaced the last three is a six-step
neutral gray ramp read through role aliases that name the job — `--wr-color-surface`,
`-on-surface`, `-on-surface-muted`, `-hover`, `-fill`, `-fill-subtle`, `-fill-strong`,
`-placeholder`, and the border family `--wr-border-subtle`, `-base`, `-strong`. Rename these:

| v14                                                                         | v15                           |
| --------------------------------------------------------------------------- | ----------------------------- |
| `--wr-color-light`, `--wr-color-outline`                                    | `--wr-border-base`            |
| `--wr-color-border`, `--wr-color-border-subtle`, `--wr-color-border-strong` | `--wr-border-subtle`          |
| `--wr-color-dark`                                                           | `--wr-color-on-surface`       |
| `--wr-color-white-contrast` (dark theme only)                               | `--wr-color-on-surface`       |
| `--wr-color-medium`, `--wr-color-muted-text`                                | `--wr-color-on-surface-muted` |

`--wr-border-strong` is new, and darker than any border v14 had. For a firmer line than
`--wr-border-subtle`, use `--wr-border-base`.

The codemod rewrites every READ of a name in the left column, in stylesheets, templates and
TypeScript. It lists a DECLARATION of one instead of renaming it — `--wr-color-medium: #888`, a
`[style.--wr-color-medium]` binding, `setProperty('--wr-color-medium', …)` or a style-object key:
setting `--wr-color-medium` restyled a fill in v14, and the same value on
`--wr-color-on-surface-muted` would restyle every muted text.

Their `-rgb` companions follow the table into `color-mix()`: the codemod turns
`rgba(var(--wr-color-dark-rgb), 0.5)` into
`color-mix(in srgb, var(--wr-color-on-surface) 50%, transparent)`. The shades and tints of a
removed intent have no successor. A `color` naming a removed intent is a compile error under
`strictTemplates` and renders neutral without it; which intent it should become, if any, is your
call — `<wr-btn color="dark">` and `<wr-btn>` are different buttons. For the neutral variant, omit
`color` on `wr-btn`, `wr-divider` and `wr-skeleton`, but bind `[color]="null"` on `wr-tag` and
`wr-badge`: their `color` defaults to `primary`, so deleting the attribute gives a primary tag.
`wr-progress` has no neutral variant. A `.wr-*--secondary` (or
`--light`, `--medium`, `--dark`) selector stops matching, and a `$base-colors` map still carrying
one of the four keys stops the Sass build. The codemod lists every file with one of these: a removed
`color`, a removed class, a `--wr-color-secondary*` token, a shade of a removed intent, a
`$base-colors` key and a `WrColor` literal.

Two values named after a removed intent moved to the name of what they paint, BEM class included:
`[wrTypography]`'s `tone="dark"` is `tone="base"` and `tone="medium"` is `tone="muted"`
(`.wr-typography--tone-base`, `--tone-muted`), and `<wr-timeline-item color="medium">` is
`color="neutral"` (`.wr-timeline-item--neutral`). The codemod rewrites both, classes included.

### Charts and bits moved, and the Sass umbrella is gone

- **The seven charts and the 21 animation components moved under two folders.** Each import
  path changes from `ngwr/<name>` to `ngwr/charts/<name>` (bar-chart, calendar-heatmap,
  donut-chart, gauge, line-chart, meter-group, sparkline) or `ngwr/bits/<name>` (aurora,
  blur-text, border-glow, circular-text, click-spark, confetti, decrypt-text, falling-text,
  fuzzy-text, glitch-text, gradient-text, marquee, rotating-text, shiny-text, splash-cursor,
  split-text, spotlight-card, star-border, tilt-card, typewriter, waves). The `@use` path and
  the `/testing` harness path move the same way, and every symbol keeps its name. The codemod
  rewrites them.
- **`@use 'ngwr'` no longer resolves.** Write `@use 'ngwr/theme'` first, then one `@use` per
  entry point you render, for example `@use 'ngwr/button';`. The page for each component shows
  its own two lines under Installation. The codemod lists the files; which entry points you render
  is your list.
- **The umbrella also carried the density scale.** If you use `withDensity()` or `[wrDensity]`,
  add `@use 'ngwr/density'`. No component loads it, so without that line the setting does nothing.
  The codemod lists the files that use density when no stylesheet loads the sheet.
- **`ngwr/animations` and `ngwr/typography-utilities` load the theme now.** Write them below a
  configured `@use 'ngwr/theme' with (…)`. Above it, the build fails with "This module was already
  loaded". The codemod lists a sheet that sits above one.

### The sortable list

It moved to an entry point of its own: `ngwr/drag-drop` is `ngwr/sortable-list`, in imports and
in the `@use`, every symbol keeping its name. It no longer owns its loop — write your own and
project one `<wr-sortable-item>` per row; `trackBy` went with the loop. The codemod rewrites the
path and lists every list that still holds an `<ng-template>` or a `trackBy`.

### The sidebar

`<wr-sidebar>` has a new look, and its items changed with it:

- **`badge` is a `{ text, tone }` object**, where it was a string, and numbers go in the new
  `count`: `badge: { text: 'New', tone: 'primary' }`, `count: 12`. `tone` is `neutral` (the
  default), `primary` or `danger`.
- **A group's `children` can hold groups.** Code that walks the tree checks `'children' in child`
  before it reads `url`, `disabled` or `activeOptions`.
- **No icons by default.** `defaultGroupIcon` and `defaultItemIcon` were `folder` and
  `caret-forward`, and are `null` now. Bind them to keep the old icons.
- **The row classes are renamed.** `.wr-sidebar__entry` and `.wr-sidebar__item` are
  `.wr-sidebar__row`, with their `--active` and `--disabled` modifiers; `.wr-sidebar__group-toggle`
  is `.wr-sidebar__row--group`; `.wr-sidebar__item-title` is `.wr-sidebar__title`.

A string `badge` is a compile error. The lost default icons and the old class names are silent.
The codemod lists all three: a string `badge` in a file that names `WrSidebar`, a `<wr-sidebar>`
that binds neither default icon, and the old classes.
`--wr-sidebar-padding`, the only sidebar hook v14 published, is unchanged.

### The icon adapters are gone

`ngwr/icon/adapters/lucide` and `ngwr/icon/adapters/feather` are removed. `wrLucideIcons()`,
`wrLucide()` and the `WrLucideIconNode` type moved into `ngwr/icon`, so for
Lucide the import path is the whole change. Feather has no helper any more: register its own SVG
files with `wrSvgIcon()`, the way every other set is registered. The codemod rewrites the Lucide path
and lists the Feather files.

```diff
- import { lucideIcons } from 'ngwr/icon/adapters/lucide';
+ import { wrLucideIcons } from 'ngwr/icon';

- import featherSource from 'feather-icons/dist/icons.json';
- import { featherIcons } from 'ngwr/icon/adapters/feather';
- provideWrIcons(featherIcons({ plus: featherSource.plus }));
+ import plusSvg from 'feather-icons/dist/icons/plus.svg?raw';
+ import { wrSvgIcon } from 'ngwr/icon';
+ provideWrIcons([wrSvgIcon('plus', plusSvg)]);
```

In an Angular CLI app `?raw` needs `"loader": { ".svg": "text" }` in the build options and a
`declare module '*.svg?raw' { const svg: string; export default svg; }`. Or skip the build
option: import the file as
`import plusSvg from 'feather-icons/dist/icons/plus.svg' with { loader: 'text' };` and declare
`'*.svg'` instead.

A Feather glyph no longer carries `wr-icon__svg`: its files bring their own
`feather feather-<name>` classes. Inside `<wr-icon>` it renders the same, so only a stylesheet of
yours that reached the glyph through that class needs `.wr-icon svg` instead.

### Removed outright

`ngwr/squircle`, which v14 deprecated: use `shape="squircle"` on `<wr-btn>` / `<wr-avatar>` /
`<wr-badge>`, or the `smooth-br` mixin from `@use 'ngwr/theme'`. They are not equivalent — the
native `corner-shape` falls back to a plain rounded corner where a browser has not shipped it, and
takes no radius or border inputs. `<wr-action-sheet>`, with its test harness: ngwr is not a mobile
library, and the sheet was a preset over `<wr-drawer position="bottom" rounded>`, which is what to
write instead. And `<wr-drawer showHandle>`, the grab handle and the swipe-to-dismiss it gated, for
the same reason — the drawer still closes on the backdrop, on Escape and through its own dismiss
button, so deleting the attribute is usually the whole migration.

A leftover import or `@use` fails the build and a bound `[showHandle]` is a compile error, but a
bare `wrSquircle` attribute, a `<wr-action-sheet>` without `strictTemplates` and a
`.wr-drawer__handle`, `.wr-drawer__grabber` or `.wr-drawer__panel--handle` selector are all silent.
The codemod lists every file holding any of them, the silent ones included.

### ngwr ships no validation copy

`provideWrFormErrors()`, `WR_FORM_ERRORS`, `WR_FORM_ERROR_FALLBACKS` and the
`WrFormErrorContext`, `WrFormErrorMessage` and `WrFormErrorMessages` types are removed, and
ngwr's catalogs no longer carry a `validation` namespace. For an error no
`<wr-form-error key>` claims, `<wr-form-field>` shows, in order:

1. the validator's own message — `required(path.email, { message: 'Enter your email.' })`, or a
   `message` string on a custom validator's error object;
2. `validation.<key>` from **your** i18n catalog, with the error payload as params
   (`'Minimum length is {{requiredLength}}.'`);
3. nothing. Dev mode logs one warning per field and key naming the three ways to supply copy:
   `{ message }` on the validator, `validation.<key>` in your catalog, or
   `<wr-form-error key="…">`.

A projected `<wr-form-error key>` still claims its key on that field. A field that leaned on
ngwr's sentences is still marked invalid and shows no message, and a production build says
nothing — so search for every `<wr-form-field>` without a `<wr-form-error>` and give each of its
errors a source. A `provideWrFormErrors()` map becomes a `validation` namespace in each locale
your loader serves; a function message becomes a template over the payload, and one that read the
field's `label` moves onto that field's validator as `{ message }`.

The date picker's refusals have no English default either: `<wr-date-picker>` and
`<wr-date-range-picker>` word a refused entry from `validation.dateFormat`, `minDate`, `maxDate`
and `dateFilter` in your catalog, with the example date as the `example` param. Without those keys
a refusal still shows as a danger border and `aria-invalid`, with no sentence.

The codemod lists `provideWrFormErrors()` and its types. While no catalog in the project has a
`validation` namespace it also lists every `<wr-form-field>` without a `<wr-form-error>`, and while
none has `validation.dateFormat`, every date picker.

### No app-wide component defaults

`ngwr/config` is removed, with `provideWrConfig()`, `WR_CONFIG`, `useConfigValue()` and the
`WrConfig` types. A component's default is the one written on its input, and nothing app-wide
changes it: bind the input wherever you want another value, or wrap the component in one of your
own.

```diff
- import { provideWrConfig } from 'ngwr/config';
- provideWrConfig({ button: { size: 'sm' }, select: { rounded: true } }),
+ <wr-btn size="sm">Save</wr-btn>
+ <wr-select rounded>…</wr-select>
```

The import fails the build. Deleting the call is what is silent: every control it reached goes
back to its own default — `md` and the standard radius — so bind each key the call set before you
remove it. An `editor` or `markdown` key has nothing left to bind; the markdown section below
says what replaces both. The codemod lists each file.

### No breakpoint service

`ngwr/media` is removed, with `WrMedia`, `provideWrMedia()`, `WR_BREAKPOINTS`,
`DEFAULT_WR_BREAKPOINTS` and the `WrBreakpoint` / `WrBreakpointMap` types. For a breakpoint
signal, use the CDK's `BreakpointObserver` from `@angular/cdk/layout`, a peer ngwr already
requires. The SCSS mixins in `@use 'ngwr/breakpoints'` are unchanged.

```diff
- import { WrMedia } from 'ngwr/media';
- protected readonly isMd = inject(WrMedia).matches('md');
+ import { BreakpointObserver } from '@angular/cdk/layout';
+ import { toSignal } from '@angular/core/rxjs-interop';
+ import { map } from 'rxjs';
+ protected readonly isMd = toSignal(inject(BreakpointObserver).observe('(min-width: 768px)').pipe(map(s => s.matches)), { initialValue: false });
```

A named key has to become its width: `md` is `(min-width: 768px)`, and the rest of the map is the
`$breakpoints` list in `ngwr/breakpoints`. A query string `matches()` accepted passes to
`observe()` unchanged. Both answer `false` on the server, so a template that branched on one
prerenders the same arm it did. `current()` has no equivalent: observe the widths you branch on
and pick the largest that matches. The codemod lists each file.

### No responsive bottom sheets

`provideWrResponsiveOverlays()`, `WR_RESPONSIVE_OVERLAYS`, `wrPresentAsSheet` and the
`WrResponsiveOverlaysConfig` type are removed from `ngwr/overlay`, and so is its stylesheet, which
held only the sheet. The `responsive` input on `<wr-select>`, `[wrDropdown]`, `[wrPopover]` and
`<wr-command-palette>` goes with them, as do the `responsive` option of `WrDialog.open()`,
`WrPopoverHarness.isSheet()` and `WrCommandPaletteHarness.isPresentedAsSheet()`
(`WrDrawerHarness.isSheet()` stays). Overlays always float now: on a phone a select, dropdown or
popover stays anchored to its trigger, and a dialog or command palette stays a centred modal. An
app that wants a sheet there opens a `<wr-drawer position="bottom">` itself.

```diff
- import { provideWrResponsiveOverlays } from 'ngwr/overlay';
- provideWrResponsiveOverlays({ breakpoint: 768 }),
- @use 'ngwr/overlay';
- <wr-select responsive [(value)]="size">…</wr-select>
+ <wr-select [(value)]="size">…</wr-select>
- this.dialog.open(EditProfile, { responsive: true });
+ this.dialog.open(EditProfile);
+ <wr-drawer position="bottom" rounded [(open)]="filtersOpen">…</wr-drawer>
```

The import, the `@use` and the harness calls fail the build, and so do a bound `[responsive]` and
an inline `{ responsive: true }`. A bare `responsive` attribute is inert, and a rule on
`.wr-overlay-sheet`, `.wr-overlay-backdrop` or `.wr-command-palette--sheet` matches nothing, so
search for both. The codemod lists the files, bare attributes and selectors included.

### No date-fns or Luxon adapter

`ngwr/date/adapters/fns` and `ngwr/date/adapters/luxon` are removed, with `WrDateFnsAdapter`,
`provideWrDateFnsAdapter()`, `WR_DATE_FNS_LOCALE`, `WrLuxonAdapter` and `provideWrLuxonAdapter()`,
and `date-fns` and `luxon` are no longer optional peers. `ngwr/date` keeps the native adapter, over
`Date` and `Intl`, which now needs no provider at all. To stay on another date library, extend
`WrDateAdapter<Date>` (the components hold and compare native `Date` values), do the arithmetic,
formatting and parsing through that library, and pass the class as `adapter`.

```diff
- import { provideWrDateFnsAdapter } from 'ngwr/date/adapters/fns';
- provideWrDateFnsAdapter({ dateFnsLocale: ru }),
- import { provideWrLuxonAdapter } from 'ngwr/date/adapters/luxon';
- provideWrLuxonAdapter({ locale: 'ru' }),
+ import { provideWr } from 'ngwr';
+ import { withDates } from 'ngwr/date';
+ provideWr(withDates({ locale: 'ru' })),
+ provideWr(withDates({ adapter: AppDateAdapter })), // @Service() class AppDateAdapter extends WrDateAdapter<Date>
```

An adapter of your own implements what `WrDateAdapter` declares abstract: `today`, `clone`,
`createDate`, `isValid`, the getters from `getYear` to `getSeconds`, `addYears`, `addMonths`,
`addDays`, `setTime`, `isSameDay`, `isSameMonth`, `compareDate`, `format`, `parse`,
`getFirstDayOfWeek`, `getDayOfWeekNames` and `getMonthNames`. Months are 0-based, as on `Date`,
and `parse` has to read back whatever `format` printed for the same key; returning `null` refuses
the input and leaves the committed value alone.

The imports fail the build. A token format written for date-fns does not: that adapter handed a
`[format]` pattern to date-fns untouched, while the native one reads
`yyyy yy MMMM MMM MM M dd d HH H hh h mm ss a` and prints anything else verbatim, so `EEEE` or
`PPP` reach the field as letters, and `do` as `15o`. A named format (`shortDate`, `time`, …) prints
through `Intl` now, so its exact string can change as well. The Luxon adapter translated the native
tokens but handed every other letter to Luxon, so a Luxon-only token (`EEEE`, `ccc`, `DDD`) now
prints verbatim too, and `MMMM` beside a day token is declined where Luxon printed the standalone
form. The codemod lists every file that names an adapter, and every `WrDateAdapter` subclass without
`@Service()`.

### No markdown, and the editor holds JSON

`ngwr/markdown` is removed: `<wr-markdown>`, `parseMarkdown()`, `parseInlines()`, `plainText()`,
`serializeMarkdown()`, `safeMarkdownUrl()`, `provideWrMarkdownHighlighter()`,
`WR_MARKDOWN_HIGHLIGHTER`, the `WrMarkdown*` and `WrHighlight*` types, the harnesses in
`ngwr/markdown/testing`, `@use 'ngwr/markdown'` and the `markdown.*` keys in every catalog.
`<wr-editor>` loses `format` and the `WrEditorFormat` type: its value is always the document as a
`WrEditorJson` tree, and `null` when nothing is written.

```diff
- import { WrMarkdown, provideWrMarkdownHighlighter } from 'ngwr/markdown';
- @use 'ngwr/markdown';
- <wr-markdown [value]="notes" />
- <wr-editor format="markdown" [(value)]="notes" />
+ <wr-editor [(value)]="notes" />
+ <wr-editor readonly [toolbar]="false" [value]="notes" />
```

An app that stores HTML or markdown converts at its own boundary, in both directions: the tree is
ProseMirror's own `toJSON()` shape, so a ProseMirror `Schema` declaring the same nodes, with
`DOMSerializer` and `DOMParser` from `prosemirror-model`, reads and writes it. A read-only editor
renders a stored document without mounting ProseMirror, which is what most `<wr-markdown>` uses
become.

The imports, the `@use` and a bound `[format]` fail the build. A static `format="…"` is inert,
and an HTML or markdown string that reaches `value` untyped is refused like any value the editor
cannot read: the editor stays empty and read-only with `wr-editor--refused`, and only dev mode
says why. A form model whose editor field started as `''` starts as `null` now. The codemod lists
every file that names `ngwr/markdown` or `WrEditorFormat`, and every `<wr-editor format>`.

### No overlay provider, and no keyboard inset

`provideWrOverlay()` is removed from `ngwr/overlay`, because what it did is the default now: every
ngwr overlay renders into a container of its own, `.wr-overlay-container`, apart from the one
Angular Material, NG-ZORRO and plain CDK overlays share, with no call. `WR_OVERLAY`,
`WR_OVERLAY_CONTAINER` and `WrOverlayContainer` stay. `WrVisualViewport` is removed from
`ngwr/platform`, with the `--wr-keyboard-inset` property it published on the document root, which
nothing in ngwr read any more. `WrPlatform` and `WrHaptics` are unchanged.

```diff
- import { provideWrOverlay } from 'ngwr/overlay';
- provideWrOverlay(),
- import { WrVisualViewport } from 'ngwr/platform';
- padding-bottom: var(--wr-keyboard-inset, 0px);
+ const vv = window.visualViewport; // in the browser, again on its resize and scroll events
+ const inset = vv ? Math.max(0, document.documentElement.clientHeight - vv.height - vv.offsetTop) : 0;
```

The imports fail the build. A `var(--wr-keyboard-inset, 0px)` does not: it falls back to its
default and stays there, so search your stylesheets for it. The codemod lists `provideWrOverlay()`,
whose deletion is the whole change, and every `WrVisualViewport` and `--wr-keyboard-inset`.

### Dates need no provider

`WrDateAdapter` resolves to `WrNativeDateAdapter` when nothing provides one, so `<wr-calendar>`,
`<wr-event-calendar>` and every `<wr-date-picker>` mode work with no call, in the locale
`LOCALE_ID` names. `provideWrDateAdapter()` is removed; `withDates()`, a feature of `provideWr()`,
carries the two things it still added: `{ locale }` pins the dates to another locale, and
`{ adapter }` swaps in a `WrDateAdapter<Date>` subclass of your own. `ng add` no longer asks about a date adapter and takes no `--dateAdapter` flag. A
subclass of your own now wants `@Service()`: undecorated, it inherits the base's injectable
definition, and Angular warns about that in dev mode. Its `format` and `parse` also have to handle
ten new `WrDateFormat` keys, the `12h`, `24h` and `Seconds` variants of `time` and `shortDateTime`
(`time24hSeconds`, …), which the date picker now asks for from `timeFormat` and `showSeconds`.
The codemod does not check for them.

```diff
- provideWrDateAdapter(), // a bare call is the default now: delete it, and its import
- provideWrDateAdapter({ locale: 'ru' }),
+ provideWr(withDates({ locale: 'ru' })), // a locale or your own adapter is a feature of provideWr()
- provideWrDateAdapter({ adapter: AppDateAdapter }),
+ provideWr(withDates({ adapter: AppDateAdapter })),
- ng add ngwr --styles=theme --dateAdapter=native
+ ng add ngwr --styles=theme
```

A bare `provideWrDateAdapter()` fails the build now, and deleting it is the whole change. One thing
renders differently. A `wrDate` pipe in an app that never provided an adapter used to fall back to
`Intl`'s `dateStyle` / `timeStyle` shorthands, and now formats through the native adapter, so
`shortDate` prints `3/15/2026` where it printed `3/15/26` and `time` prints `02:30 PM` where it
printed `2:30 PM` (the date-time keys change the same way), and a token string such as
`'dd.MM.yyyy'` is honoured where it used to fall back to `shortDate`. The codemod deletes a bare
`provideWrDateAdapter()` and moves one with options into `provideWr()` as `withDates()`.

### One `provideWr()` call

`provideWrDensity()`, `provideWrToastConfig()`, `provideWrStorage()`, `provideWrMeta()` and
`provideWrDateAdapter()` are removed. App-wide configuration is one `provideWr()` call from
`ngwr`, taking a feature per setting, each from the entry point the old function came from and
with the same options. `provideWrTheme()`, removed above, is `withTheme()` from `ngwr/theme`: it
sets `WR_THEME_CONFIG`, merged with the defaults, and creates `WrTheme` at boot.
`provideWrIcons()`, the i18n providers and `provideWrLoadingBarRouter()` are unchanged.

| Removed                                        | Feature of `provideWr()`                |
| ---------------------------------------------- | --------------------------------------- |
| `provideWrDensity(config)`                     | `withDensity(config)` — `ngwr/density`  |
| `provideWrToastConfig(config)`                 | `withToast(config)` — `ngwr/toast`      |
| `provideWrStorage(options)`                    | `withStorage(options)` — `ngwr/storage` |
| `provideWrMeta(defaults)`                      | `withMeta(defaults)` — `ngwr/meta`      |
| `provideWrDateAdapter(options)`                | `withDates(options)` — `ngwr/date`      |
| `provideWrTheme(config)` (without `attribute`) | `withTheme(config)` — `ngwr/theme`      |

```diff
+ import { provideWr } from 'ngwr';
- import { provideWrDensity } from 'ngwr/density';
+ import { withDensity } from 'ngwr/density';
- import { provideWrToastConfig } from 'ngwr/toast';
+ import { withToast } from 'ngwr/toast';
+ import { withTheme } from 'ngwr/theme';

  providers: [
-   provideWrDensity({ defaultDensity: 'sm' }),
-   provideWrToastConfig({ duration: 6000 }),
-   provideWrTheme({ defaultMode: 'dark' }),
+   provideWr(
+     withDensity({ defaultDensity: 'sm' }),
+     withToast({ duration: 6000 }),
+     withTheme({ defaultMode: 'dark' }),
+   ),
    provideWrIcons(wrLucideIcons({ check: Check })), // unchanged
  ]
```

Every removed call fails the build, so the compiler finds them. The features keep the rules the
functions had: `withDensity()`, `withToast()` and `withTheme()` configure root-provided services,
so they belong in the application's providers, and in a lazy route they are never read;
`withDates()` also works in a route's `providers`. A `WR_THEME_CONFIG` you provide yourself still
works, but `withTheme()` sets it and boots the service in one call. Passing the same feature twice
throws in dev mode. Two option types are renamed with their functions: `WrDateAdapterOptions` is
`WrDatesOptions`, and `ProvideWrStorageOptions` is `WrStorageOptions`. `withDensity()` also needs
`@use 'ngwr/density'` in your styles, which the umbrella used to carry.

The codemod makes this move wherever each call is a plain entry of a `providers` (or
`makeEnvironmentProviders`) array: one `provideWr()` per array, merged into one that is already
there, with the imports fixed and both option types renamed. It lists a call it cannot move — kept
in a variable, a spread or a ternary, imported under another name, already present as a feature,
a second call of one kind in the same array (the same feature twice throws in dev mode), or
passing the theme `attribute`.

### Table sort and control names

- **Only the primary sort column announces `aria-sort`.** The other sorted columns say `none` and
  show their rank as a number. A test that read a secondary key's direction reads
  `getSortIndicator()` and `getSortOrder()` from `ngwr/table/testing` instead.
- **Row and group controls are named through `aria-labelledby`**: an action word plus the row's
  first cell (the tree column in a tree) or the group's label, so a row checkbox reads "Select row
  Ada". They carry no `aria-label`, and `selectRowLabel`, `expandRowLabel`, `toggleRowLabel`,
  `selectGroupLabel` and `toggleGroupLabel` now set only the action word. A test that found a
  control by its old shared name finds it by the new one.

### The cascader panel has one tab stop

- **Tab leaves the open `<wr-cascader>` panel from any option**, and the arrow keys (or a typed
  letter) move between options, as in a tree. A test that tabbed from option to option presses the
  arrows instead; `getTabIndex()` from `ngwr/cascader/testing` answers `0` for one option only.

### Windows take focus, and a drawer without a backdrop is not modal

- **`WrWindowManager.open()` moves focus into the window** and gives it back on close. A window
  that opens in the background, a log or a monitor, passes `autoFocus: false`.
- **A drawer with `hasBackdrop` off is non-modal**: no focus trap, no `aria-modal`, and the page
  keeps scrolling. A drawer that has to stay modal keeps its backdrop, made invisible with
  `.wr-drawer-backdrop { background: none; backdrop-filter: none; }` if the dimming was what you
  turned off.

### Chart numbers

- **Charts write numbers with `Intl` in `LOCALE_ID`, and abbreviate the way it does.** Line-chart
  ticks and bar-chart labels from a thousand up are compact (unless the full numbers are shorter;
  tooltips never are), so English `5k` reads `5K` and a bar labelled `12500` reads `13K`, and the
  `lineChart.thousands` catalog key is gone: drop it from your catalogs. For any other format, pass
  the new `valueFormat` input, which every chart takes.
- **Line-chart tick labels are HTML beside the plot**, no longer SVG `<text>` inside it, so `fill`
  on `.wr-line-chart__tick` does nothing: restyle it with `color` or the `--wr-line-chart-tick-*`
  hooks.

### `wrAffix` in a flex or grid parent

- **A `static` flex or grid parent of a `wrAffix` becomes `position: relative`** while an affix is
  in it, through the `wr-affix__container` class. Its absolutely positioned children now anchor to
  it, and a `z-index` on it starts to apply. A position you give the parent wins.

### Looks different, nothing to rename

Three visual changes with no API change behind them. Nothing errors and there is nothing to search
for, so check the pages.

- **The gray scale moved from Tailwind's slate to its gray.** Every `--wr-color-gray-*` value
  changed, and with them the neutral surfaces, text and borders, which are less blue:
  `--wr-color-gray-50` from `#f8fafc` to `#f9fafb`, `-500` from `#64748b` to `#6b7280`, `-900`
  from `#0f172a` to `#111827`.
- **Paddings, gaps and margins snapped to the `--wr-space-*` scale**, five steps from `0.25rem` to
  `1.5rem`, so many components moved by a pixel or two. `wr-alert`'s padding went from
  `0.625rem 0.875rem` to `0.75rem 1rem`.
- **A `<wr-btn outlined>` with no `color` is transparent**, with a hover tint. It used to paint
  the same as a plain button.

---

## v13 to v14

The largest release so far. Six renames, all rewritten by the v14 migration — `wr-alert`'s
`closeable` to `closable`, `wr-table`'s `totalItems` to `total`, `wr-pagination`'s `currentPage`
to `page` (and `currentPageChange` to `pageChange`), `isDisabledWhenLoading` to
`disabledWhenLoading`, `wr-window`'s `chromeSize` from `compact`/`normal` to `sm`/`md`, and
`[wrInput]`'s `wrSize` to plain `size`. That last one was announced by v13's release notes and
never made; it lands here.

**Three changes fail silently, and they are the reason to read rather than skim.** `wr-loading-bar`
no longer follows the router by itself — add `provideWrLoadingBarRouter()` from
`ngwr/loading-bar/router`, or the bar simply never moves. A translated `pagination.of` stops being
read, because the range is one `pagination.range` template now, so a catalog keeping the old key
reverts that line to English. And a named date format (`shortDate`, `time`, …) now refuses input it
cannot parse instead of committing whatever `new Date()` made of it — a German field printing
`15.3.2026` used to read its own output back as 1 January 2001.

`<wr-pagination ofLabel>` is gone with the catalog key — the whole range is one template, rather
than a word translated in the middle of an order many languages do not use. Router tabs need
`wrTabsRouting` on the strip and `WrTabsRouting` in `imports`; that one throws, so the build finds
it. Locale for dates and catalogs now resolves from Angular's `LOCALE_ID` rather
than the browser. The codemod reports every one of these by file.

---

## v12 to v13

`[id]` on `wr-checkbox`, `wr-radio` and `wr-switch` no longer lands on the host element, so
`document.getElementById` returns the inner `<input>` — the association the input always
documented. A CSS or E2E selector written as `wr-checkbox#agree` stops matching; `#agree` alone
still works. The v13 migration, a step of `ng update ngwr`, lists every file holding such a
selector and rewrites none of them: which of the two elements a selector meant is not derivable
from the source.

---

## v11 to v12

Two breaking changes needing opposite treatment. The three date entry points moved —
`ngwr/date-adapter` to `ngwr/date`, and the two adapters under `ngwr/date/adapters/*` (v15 later
removed both) — which is pure import paths, so the v12 migration, a step of `ng update ngwr`, rewrites all of it. And `wrReadI18nText()` returns
`Signal<string>` instead of `string`, so every call site needs a `()`. That one is deliberately not
codemodded: adding parentheses means knowing which identifiers hold the result, and a wrong guess
is a silent behaviour change, whereas the type error names every site for you.

---

## v10 to v11

Five intents deepened so their labels can be white — `secondary`, `success`, `danger`, `info` and
`medium`. Painted colour, like v10, so there is no codemod for the same reason: an empty one would
tell you your regressions were handled when they were not. Check the pages, not the logs.

---

## v9 to v10

Three breaking changes, all of them visual defaults. **There is no v10
migration**, so `ng update ngwr` runs nothing for this step — and that is deliberate: nothing here can be rewritten
mechanically, and an empty codemod would tell you your regressions were handled
when they were not. Nothing errors at build time either, so the way to check
this upgrade is to look at the pages, not the logs.

### `--wr-color-*-contrast` picks foreground by WCAG ratio

Five of the nine intents flip from white to dark text: `secondary`, `success`,
`danger`, `info` and `medium`. All five failed WCAG AA before; all nine pass
now, in both themes. If a design system depended on the old pairing, override
`$contrast-dark` / `$contrast-light` or the base colours.

### Table headers no longer force uppercase

`--wr-table-head-transform` defaulted to `uppercase`, which rewrote every column
title's casing; it now defaults to `none`, and the tracking moves with it. Your
headers will render exactly as you wrote them — check for titles like
`created at` that the transform used to mask. To keep the old look:

```scss
.wr-table {
  --wr-table-head-transform: uppercase;
  --wr-table-head-letter-spacing: 0.04em;
}
```

### Tooltips follow the theme instead of inverting

A tooltip used to be a light chip on a dark canvas and vice versa. It now uses
`--wr-color-surface` / `--wr-color-on-surface` with the standard outline. To
restore the inverted look:

```scss
.wr-tooltip {
  --wr-tooltip-bg: var(--wr-color-on-surface);
  --wr-tooltip-color: var(--wr-color-dark-contrast);
  --wr-tooltip-border: transparent;
}
```

---

## v8 to v9

Three breaking changes. One is auto-fixed; the other two need a manual
pass, and both fail **silently** — no template error, no build error, the
behaviour just changes.

### `<wr-checkbox>` — `value` → `checkboxValue`

`WrCheckbox` is now a Signal Forms-native `FormCheckboxControl`, and that
contract reserves `value` for the form value. So the checkbox's own state
is the boolean `checked` model, and group membership moved to a separate
input:

| v8                      | v9                                      |
| ----------------------- | --------------------------------------- |
| `value="autosave"`      | `checkboxValue="autosave"`              |
| `[value]` / `[(value)]` | `[checkboxValue]` / `[(checkboxValue)]` |
| the checked state       | the `checked` model (`[(checked)]`)     |

```diff
  <wr-checkbox-group [formField]="form.features">
-   <wr-checkbox value="autosave">Autosave</wr-checkbox>
-   <wr-checkbox value="notifications">Notifications</wr-checkbox>
+   <wr-checkbox checkboxValue="autosave">Autosave</wr-checkbox>
+   <wr-checkbox checkboxValue="notifications">Notifications</wr-checkbox>
  </wr-checkbox-group>
```

**This one fails silently.** A leftover `value="autosave"` raises no
template error — it lands on the host as a plain DOM attribute, so every
checkbox in the group keeps the default identity (`null`) and they all
toggle together. The v9 migration, a step of `ng update ngwr`, rewrites `value=`, `[value]=` and
`[(value)]=` scoped to the `<wr-checkbox` open tag, in both `.html` files
and inline `.ts` templates.

### Lucide icon names are registered verbatim

`wrLucideIcons()` used to kebab-case its keys; it now registers them exactly
as written, matching the singular `wrLucide()` helper and every other
adapter. Quote multi-word keys:

```diff
- provideWrIcons(lucideIcons({ chevronDown: ChevronDown }))
+ provideWrIcons(wrLucideIcons({ 'chevron-down': ChevronDown }))
```

**No codemod** — the key is yours to name, and we can't know which spelling
your templates use. Also silent: `<wr-icon name="chevron-down">` simply
stops rendering.

### `info` added to `WR_COLORS` / `WrColor`

The palette always had an `info` role; the type now matches it. Ordinary
usage is unaffected — only exhaustive `switch`es over `WrColor` and
`Record<WrColor, …>` maps need the new key. No codemod.

---

## v7 to v8

Three breaking changes. The v8 migration, a step of `ng update ngwr`, auto-fixes density and
pagination, and warns — with file paths — about the two removed
components, which have no automatic replacement.

### Density values renamed

| v7              | v8                         |
| --------------- | -------------------------- |
| `'compact'`     | `'sm'`                     |
| `'default'`     | `'md'` — still the default |
| `'comfortable'` | `'lg'`                     |
| `'touch'`       | unchanged                  |

Affects `provideWrDensity({ defaultDensity })`, the `wrDensity` directive
and the `[data-wr-density]` selector:

```diff
- provideWrDensity({ defaultDensity: 'comfortable' })
+ provideWrDensity({ defaultDensity: 'lg' })

- <aside wrDensity="compact">…</aside>
+ <aside wrDensity="sm">…</aside>

- [data-wr-density='comfortable'] { … }
+ [data-wr-density='lg'] { … }
```

### Pagination sizes trimmed

`WrPaginationSize` drops `xs` and `xl` — it is now `'sm' | 'md' | 'lg'`.
The codemod rewrites `size="xs"` to `"sm"` and `size="xl"` to `"lg"`, scoped
to `<wr-pagination>` so a `size` on any other element is untouched.

### Removed components

`WrReveal` (the `wrReveal` directive in `ngwr/directives`) and
`WrScrambleText` (`ngwr/scramble-text`) were removed — both were
unreliable. There is no drop-in replacement; the codemod lists every file
that uses them so you can swap them out by hand.

```diff
- <div wrReveal [threshold]="0.5">…</div>
+ <div>…</div>

- <wr-scramble-text>Hover me</wr-scramble-text>
+ <wr-decrypt-text text="Hover me" />
```

---

## v6 to v7

v7 aligned the library with the current
[Angular style guide](https://angular.dev/style-guide) and
[Google TypeScript style guide](https://google.github.io/styleguide/tsguide.html).
The visible change is the **drop of class- and file-name suffixes**
(`*Component`, `*Directive`, `*Pipe`, `*Service`); alongside it, a batch of
single-purpose entry points was folded into shared components.

The v7 migration, the first step `ng update ngwr` runs from 6.x, handles the class renames, the entry-point rewrites and
the SCSS `@use` paths — ≥ 95 % of the work.

### Class names

| v6                                                                           | v7              |
| ---------------------------------------------------------------------------- | --------------- |
| `WrButtonComponent`                                                          | `WrButton`      |
| `WrButtonGroupComponent`                                                     | `WrButtonGroup` |
| `WrCheckboxComponent`                                                        | `WrCheckbox`    |
| `WrToastService`                                                             | `WrToast`       |
| `WrThemeService`                                                             | `WrTheme`       |
| `WrTypographyDirective`                                                      | `WrTypography`  |
| `WrBytesPipe`                                                                | `WrBytes`       |
| _… every other component / directive / pipe / service follows the same rule_ |                 |

### File names

| v6                      | v7            |
| ----------------------- | ------------- |
| `button.component.ts`   | `button.ts`   |
| `button.component.html` | `button.html` |
| `button.component.scss` | `button.scss` |
| `toast.service.ts`      | `toast.ts`    |
| `tooltip.directive.ts`  | `tooltip.ts`  |

Tests stay on `.spec.ts`.

### Selectors

Mostly unchanged — `<wr-btn>`, `[wrSquircle]`, `[wrTypography]` and
`wrBytes` (pipe) all behave exactly as in v6. The exception is the
tooltip: `ngwr/tooltip` and its `[wrTooltip]` directive were folded into
`ngwr/popover`, which covers the same job in `mode="tooltip"`.

```diff
- <button wr-btn wrTooltip="Save changes">Save</button>
+ <button wr-btn [wrPopover]="'Save changes'" mode="tooltip">Save</button>
```

The other consolidations follow the same shape, and the codemod rewrites
all of them: `wr-autocomplete` / `wr-chips-input` → `wr-select` (with
`mode`), `wr-time-picker` / `wr-date-time-picker` → `wr-date-picker`,
`wr-tree-select` → `wr-tree openOn="overlay"`, `wr-bottom-sheet` →
`wr-drawer position="bottom"`, `ngwr/count-up` / `ngwr/count-up-text` →
`ngwr/counter` (the `<wr-count-up>` tag is unchanged), `ngwr/tag` →
`ngwr/badge`, `ngwr/form-field` → `ngwr/form`, `wr-image` →
`wr-lightbox`, and `wr-animated-text` → `wr-typewriter` /
`wr-decrypt-text` / `wr-split-text` (per mode).

### Collision map

A handful of packages had two classes that would collapse to the same
bare name. The consumer-facing class keeps the bare name; the other gets
a descriptive label:

| v6                       | v7                   | Reason                                     |
| ------------------------ | -------------------- | ------------------------------------------ |
| `WrPopconfirmComponent`  | `WrPopconfirmPanel`  | `WrPopconfirmDirective` → `WrPopconfirm`   |
| `WrToastComponent`       | `WrToastItem`        | `WrToastService` → `WrToast`               |
| `WrContextMenuComponent` | `WrContextMenuPanel` | `WrContextMenuDirective` → `WrContextMenu` |
| `WrSquircleComponent`    | `WrSquircleHost`     | `WrSquircleDirective` → `WrSquircle`       |
| `WrMetaDirective`        | `WrMetaBinding`      | `WrMetaService` → `WrMeta`                 |
| `WrHotkeyDirective`      | `WrHotkeyBinding`    | `WrHotkeyService` → `WrHotkey`             |

### Type renames

These were data types that collided with a class once the suffix dropped:

| v6 type       | v7 type            | Class that took the old name |
| ------------- | ------------------ | ---------------------------- |
| `WrIcon`      | `WrIconDef`        | `WrIcon` (component)         |
| `WrTableSort` | `WrTableSortState` | `WrTableSort` (directive)    |

Usage sites in your code (`provideWrIcons([{ … } satisfies WrIconDef])`,
`signal<readonly WrTableSortState[]>([])`) are automatically rewritten by
the codemod.

### Manual review checklist

After `ng update ngwr` has run the v7 migration, sanity-check:

- [ ] **Imports compile**: `tsc --noEmit` (or `ng build`) has no `cannot
find name 'WrXxxComponent'` errors.
- [ ] **Re-export aliases**: if you re-export a v6 class under its old
      name (`export { WrButtonComponent as MyButton }`), update to the
      v7 class.
- [ ] **String references**: code that builds class lookup strings (rare)
      isn't touched by the codemod — search for the literal string
      `"WrButtonComponent"` etc.
- [ ] **`exportAs` references**: template refs like `#menu="wrDropdownMenu"`
      still work, but anything pointing at a consolidated entry point (the
      tooltip, autocomplete, chips-input, …) needs the replacement's name.

### Why we made the change

The previous Angular style guide explicitly recommended the suffixes;
the current one ([angular.dev/style-guide](https://angular.dev/style-guide))
drops them. Angular Material already shipped this pattern (`MatButton`,
not `MatButtonComponent`). v7 brought ngwr in line with the framework's
canonical style.

If you have v6 code that you can't immediately migrate, pin to
`ngwr@^6.1.1` — it stays installable.
