/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { Directionality } from '@angular/cdk/bidi';
import { coerceBooleanProperty, coerceNumberProperty } from '@angular/cdk/coercion';
import { type ConnectedPosition, type OverlayRef, ScrollStrategyOptions } from '@angular/cdk/overlay';
import { TemplatePortal } from '@angular/cdk/portal';
import { NgTemplateOutlet, isPlatformBrowser } from '@angular/common';
import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  PLATFORM_ID,
  TemplateRef,
  ViewContainerRef,
  ViewEncapsulation,
  afterEveryRender,
  afterNextRender,
  computed,
  contentChild,
  contentChildren,
  effect,
  forwardRef,
  inject,
  input,
  linkedSignal,
  model,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import type { FormValueControl } from '@angular/forms/signals';

import {
  type Observable,
  Subject,
  catchError,
  debounce,
  defer,
  finalize,
  from,
  isObservable,
  map,
  merge,
  of,
  skip,
  switchMap,
  tap,
  timer,
} from 'rxjs';

import { WR_FORM_FIELD, useFormFieldAria } from 'ngwr/form';
import { useI18nFormatter, useI18nText } from 'ngwr/i18n';
import { WR_OVERLAY, WrOutsideClick, wrFollowDirection } from 'ngwr/overlay';
import { WrSpinner } from 'ngwr/spinner';
import {
  WR_LIVE_LOCALE,
  wrIsComposing,
  wrToClassList,
  wrFoldSearchText,
  wrWarnObjectOptions,
  wrCheckStyles,
  wrGetFocusableElements,
  wrIsTabStop,
  wrTypeahead,
  type WrClassInput,
  type WrTypeaheadItem,
} from 'ngwr/utils';

import { WrSelectLoadError } from './load-error';
import { WrOption } from './option';
import { WrOptionLeading } from './option-leading';
import { WrSelectFooter, WrSelectHeader } from './panel-slots';
import { WR_SELECT } from './tokens';
import type {
  WrOptionLeadingContext,
  WrSelectMode,
  WrSelectPosition,
  WrSelectSearchLoader,
  WrSelectTagValidator,
  WrSelectSize,
  WrSelectContext,
  WrSelectOptionRegistration,
} from './types';

let listboxUid = 0;

/** How far from its end, in px, the list counts as scrolled there. */
const SCROLL_END_PX = 48;

/**
 * `activeIndex` while the keyboard cursor is on the select-all row, which is no
 * option: every reader that asks for an option bounds its index at zero, so to
 * them it is "no option", as `-1` is.
 */
const SELECT_ALL_INDEX = -2;

/**
 * How long the search status stands still before it is read out, in ms: longer
 * than the gap between two keystrokes, so typing does not queue announcements.
 */
const ANNOUNCE_DELAY = 500;

/** One pick added or removed: `label` is the removed chip's, `null` for an added one. */
interface SelectPick {
  readonly value: unknown;
  readonly label: string | null;
  /** The value the edit asked for. */
  readonly next: readonly unknown[];
}

/** Pads follow from `start`, `end`, the row height and the total, so a scroll inside one row changes nothing. */
function sameWindow(
  a: { start: number; end: number; padTop: number; padBottom: number },
  b: { start: number; end: number; padTop: number; padBottom: number }
): boolean {
  return a.start === b.start && a.end === b.end && a.padTop === b.padTop && a.padBottom === b.padBottom;
}

const DEFAULT_DISPLAY = (item: unknown): string => String(item);

function searchLabelOf(option: WrSelectOptionRegistration): string {
  return option.searchLabel ? option.searchLabel() : wrFoldSearchText(option.label());
}

/** Orders two registrations as their hosts sit in the document; 0 when it cannot tell. */
function byDocumentPosition(a: WrSelectOptionRegistration, b: WrSelectOptionRegistration): number {
  if (!a.host || !b.host || a.host === b.host) return 0;
  const relation = a.host.compareDocumentPosition(b.host);
  // `compareDocumentPosition` returns a BITMASK — a node can be both
  // following and contained — so masking is the API's own idiom, not a
  // cleverness to be rewritten as a comparison.
  /* eslint-disable no-bitwise -- reading the flags of a DOM bitmask */
  // DISCONNECTED is checked FIRST, and it is not defensive noise. Projected
  // `<wr-option>` hosts live in an `<ng-template>` that only instantiates
  // when the panel opens, so on the first change detection they are not in
  // the document yet — and the template's own `aria-activedescendant`
  // binding reads this order on exactly that pass. For disconnected nodes
  // the spec lets a UA answer PRECEDING or FOLLOWING arbitrarily, as long as
  // it answers consistently; the answer means nothing, and the order is
  // KEPT until the registry changes or the panel attaches, so one
  // meaningless comparison would decide the cursor order until then. Chromium
  // happens to answer in tree order and jsdom happens to answer in reverse,
  // which is the whole difference between a working component and one where
  // End lands on the first option. Registration order is the honest fallback:
  // the sort is stable, and it is already DOM order for a static list.
  if (relation & Node.DOCUMENT_POSITION_DISCONNECTED) return 0;
  if (relation & Node.DOCUMENT_POSITION_FOLLOWING) return -1;
  if (relation & Node.DOCUMENT_POSITION_PRECEDING) return 1;
  /* eslint-enable no-bitwise */
  return 0;
}

interface SelectedChip {
  readonly value: unknown;
  readonly label: string;
  /** The item behind the value, or the value itself when no row carries one. */
  readonly item: unknown;
  /** The leading template this chip draws, or `null`. */
  readonly leading: TemplateRef<WrOptionLeadingContext> | null;
}

/**
 * Combobox primitive. Renders a button that opens a CDK overlay
 * containing the projected `<wr-option>` (and optionally
 * `<wr-option-group>`) children. Every shape is the same component
 * with a different `[mode]`:
 *
 * - `'single'` (default) — one value, no input. Classic dropdown.
 * - `'multi'` — array value, chips on the trigger; clicking an option
 *   toggles instead of closing, Backspace removes the last chip.
 * - `'search'` — type-ahead with sync `[options]` filter or async
 *   `[loader]`. Replaces the standalone `<wr-autocomplete>`.
 * - `'tag'` — free-text + chips with `[separators]` / `[validate]` /
 *   `[allowDuplicates]`. Replaces `<wr-chips-input>`.
 *
 * `[searchable]` is orthogonal to the mode — it adds the type-ahead filter to
 * `single` / `multi` without changing the value shape, which is how you get a
 * searchable multi-select. Server-side search hangs off the `(searchChange)` output
 * plus `[options]` / `[loading]`.
 *
 * A signal-forms native control: it implements `FormValueControl`, so
 * `[formField]` binds straight to its `value` model — no
 * `ControlValueAccessor` in between. `[(value)]` works standalone, and classic
 * `[(ngModel)]` / reactive forms keep working through Angular's bridge.
 *
 * `T` is an item of `[options]` or of what `[loader]` returns, and `V` is an
 * option's value: the return type of `[valueWith]`, or else the type of the
 * value binding. `value` is `V | readonly V[] | null`: one `V` in single and
 * search mode, an array of them in multi and tag mode. The mode is a runtime
 * input, so the type cannot pick one shape; narrow in the handler, or leave
 * both at their default `unknown`.
 *
 * @example
 * ```html
 * <!-- Single (signal forms) -->
 * <wr-select placeholder="Pick a size" [formField]="form.size">
 *   <wr-option value="sm">Small</wr-option>
 *   <wr-option value="md">Medium</wr-option>
 *   <wr-option value="lg">Large</wr-option>
 * </wr-select>
 *
 * <!-- Multi (standalone two-way binding) -->
 * <wr-select mode="multi" placeholder="Pick tags" [(value)]="tags">
 *   <wr-option value="ts">TypeScript</wr-option>
 *   <wr-option value="ng">Angular</wr-option>
 * </wr-select>
 *
 * <!-- Multi + type-ahead, options from a store -->
 * <wr-select
 *   mode="multi"
 *   searchable
 *   [options]="results()"
 *   [loading]="pending()"
 *   [(value)]="categories"
 *   (searchChange)="store.search($event)"
 * />
 *
 * <!-- Options of objects, the id in the model -->
 * <wr-select [options]="people()" [displayWith]="personName" [valueWith]="personId" [(value)]="assigneeId" />
 * ```
 *
 *
 * @see https://ngwr.dev/reference/components/select
 */
@Component({
  selector: 'wr-select',
  templateUrl: './select.html',
  encapsulation: ViewEncapsulation.None,
  host: { class: 'wr-select', '[class]': 'classes()' },
  imports: [WrOption, NgTemplateOutlet, WrSpinner],
  providers: [
    {
      provide: WR_SELECT,
      // eslint-disable-next-line @angular-eslint/no-forward-ref
      useExisting: forwardRef(() => WrSelect),
    },
  ],
})
export class WrSelect<T = unknown, V = T> implements FormValueControl<V | readonly V[] | null>, WrSelectContext {
  /** Placeholder shown when no option is selected. Falls back to `select.placeholder`. */
  readonly placeholder = input<string | null>(null);

  /** Clear-selection (×) button aria-label. Falls back to `select.clearSelection`. */
  readonly clearLabel = input<string | null>(null);

  protected readonly resolvedPlaceholder = useI18nText(this.placeholder, 'select.placeholder', '');
  protected readonly resolvedClear = useI18nText(this.clearLabel, 'select.clearSelection', 'Clear selection');

  /**
   * Accessible name of the trigger. Falls back to the placeholder, then to
   * `select.label` — `role="combobox"` on an empty trigger otherwise has no name
   * at all, which is the common case before anything is selected.
   */
  readonly ariaLabel = input<string | null>(null);

  private readonly labelText = useI18nText(this.ariaLabel, 'select.label', 'Select');
  protected readonly resolvedAriaLabel = computed(() => {
    // Not `??`: an empty placeholder must fall through to the catalog string.
    const explicit = this.ariaLabel();
    if (explicit) return explicit;
    const placeholder = this.resolvedPlaceholder();
    return placeholder ? placeholder : this.labelText();
  });

  /**
   * The field's own label, when it renders one — `null` otherwise, and `null`
   * when `[ariaLabel]` was set deliberately.
   *
   * `aria-label` outranks a `<label for>` in the accname order, so a control
   * inside `<wr-form-field label="Delivery notes">` with a placeholder of its
   * own announced the PLACEHOLDER and the visible label reached nobody.
   * Nothing catches it: the control has a name, so axe is satisfied, and the
   * name is plausible, so a reader is too — it fails WCAG 2.5.3, where the
   * visible label has to be IN the accessible name.
   */
  protected readonly labelledBy = computed(() => (this.ariaLabel() ? null : this.fieldAria.labelledBy()));

  /** `null` once `aria-labelledby` is carrying the name — see {@link labelledBy}. */
  protected readonly nameLabel = computed(() => (this.labelledBy() ? null : this.resolvedAriaLabel()));

  /** Per-chip ARIA label — interpolates `{{label}}`. @internal */
  protected readonly chipRemoveLabel = useI18nFormatter('select.removeItem', 'Remove {{label}}');

  /**
   * The overflow chip past `maxTagCount` — interpolates `{{count}}`. Through the
   * catalog, like every other string here: printed as a bare `+{{ extra }} more`
   * it stayed English in a fully localized app, beside an event-calendar cell
   * reading "ещё 3" from the same string. @internal
   */
  protected readonly moreLabel = useI18nFormatter('select.more', '+{{count}} more');

  private readonly pickAdded = useI18nFormatter('select.added', '{{label}} added');
  private readonly pickRemoved = useI18nFormatter('select.removed', '{{label}} removed');

  private readonly field = inject(WR_FORM_FIELD, { optional: true });

  /**
   * Id the surrounding `<wr-form-field>`'s `<label for>` points at.
   *
   * The field renders its label before it can see what was projected into it, so
   * the id travels the other way and the control adopts it, exactly as `[wrInput]`
   * and `wr-slider` do. Without this the `for` named an element that was nowhere in
   * the document: clicking the label did nothing, and the field's own text reached
   * the control through no path at all.
   *
   * It lands on the ONE focusable element each trigger shape has — the button, the
   * search input, or the tag input — never on the host, because only a labelable
   * element can be a label's target and `<wr-select>` is not one.
   *
   * What this does NOT change is that element's NAME: `aria-label` outranks a
   * `<label>` in the accname order, and the trigger keeps `resolvedAriaLabel()`
   * because the field cannot promise it has a name to give — `<wr-form-field>`
   * renders a label only when its `label` input is set, and a combobox that traded
   * a generic name for no name would be the worse bug. `WrFormFieldContext`
   * publishes no "do I have a visible label" signal to key that on. Until it does,
   * set `[ariaLabel]` to the field's label where the two should read alike.
   */
  protected readonly controlId = computed(() => this.field?.controlId() ?? null);

  /**
   * The field's error message — or, failing that, its hint — wired to the same
   * element, plus the invalid flag.
   *
   * Without it the copy `<wr-form-field>` renders is visible and nothing else: a
   * screen reader on the trigger never learns the field is invalid, nor what the
   * message says. Composed by `useFormFieldAria()` rather than read off the field
   * here, so the trigger picks up the hint the same way the other value controls
   * do and `aria-invalid` stays keyed on the error rather than on "is anything
   * describing me".
   */
  private readonly fieldAria = useFormFieldAria();
  protected readonly describedBy = this.fieldAria.describedBy;
  protected readonly ariaInvalid = this.fieldAria.ariaInvalid;
  protected readonly ariaRequired = this.fieldAria.ariaRequired;

  /**
   * Disable the select. Bound automatically from the field's disabled state
   * when used with `[formField]`.
   *
   * @default false
   */
  readonly disabled = input(false, { transform: coerceBooleanProperty });

  /**
   * Refuse changes while the trigger stays focusable and the value still
   * submits. Bound automatically from the field's readonly state when used with
   * `[formField]`.
   *
   * The panel is where every edit happens, so a read-only select does not open —
   * and with it go the clear button, the chip ×, the tag draft and the search
   * query. The text-input shapes take the native `readonly` attribute, which is
   * what keeps them focusable and selectable where `disabled` would not; every
   * shape mirrors `aria-readonly`, which role `combobox` supports.
   *
   * @default false
   */
  readonly readonly = input(false, { transform: coerceBooleanProperty });

  /** Stretch the select to fill its parent's width. @default false */
  readonly block = input(false, { transform: coerceBooleanProperty });

  /** Pill-shaped corners on the trigger. @default false */
  readonly rounded = input(false, { transform: coerceBooleanProperty });

  /**
   * Control size — shares the `--wr-control-*` contract. Read by the trigger's
   * host classes AND by the overlay panel, which builds its size modifier
   * separately. @default 'md'
   */
  readonly size = input<WrSelectSize>('md');

  /**
   * Behavior mode. `<wr-select>` is the unified combobox primitive —
   * pick the shape via `[mode]`:
   *
   * - `'single'` (default) — one value, no input. Classic dropdown.
   * - `'multi'` — array value, chips on the trigger.
   * - `'search'` — type-ahead with sync filter or async loader.
   * - `'tag'` — free-text + chips.
   *
   */
  readonly mode = input<WrSelectMode | null>(null);

  /** Resolved mode — `'single'` unless `[mode]` says otherwise. */
  protected readonly effectiveMode = computed<WrSelectMode>(() => this.mode() ?? 'single');

  /** Convenience — `effectiveMode() === 'multi'`. */
  protected readonly isMulti = computed(() => this.effectiveMode() === 'multi');

  /** Convenience — `effectiveMode() === 'tag'`. */
  protected readonly isTag = computed(() => this.effectiveMode() === 'tag');

  /** Convenience — `effectiveMode() === 'search'`. Exposed via context for options. */
  readonly isSearch = computed(() => this.effectiveMode() === 'search');

  /**
   * Add a type-ahead filter without changing the value shape — the missing
   * multi-with-search combination, since `[mode]` picks exactly one shape:
   *
   * ```html
   * <wr-select mode="multi" searchable [(value)]="categories">…</wr-select>
   * ```
   *
   * On `multi` the trigger keeps its chips and grows an inline text field (the
   * shape `tag` mode already uses); on `single` it is equivalent to
   * `mode="search"`. Every search input (`[loader]`, `[debounceMs]`,
   * `[minChars]`, the `(searchChange)` output, …) applies
   * either way. Ignored in `tag` mode, which owns its own input.
   * @default false
   */
  readonly searchable = input(false, { transform: coerceBooleanProperty });

  /**
   * Filtering is active — either `mode="search"` or `[searchable]`. Exposed via
   * context so each `<wr-option>` can self-hide non-matching rows.
   */
  readonly isSearchable = computed(() => this.isSearch() || (this.searchable() && !this.isTag()));

  /** The trigger *is* the search input: `mode="search"`, or a searchable single. */
  protected readonly isSearchTrigger = computed(() => this.isSearch() || (this.searchable() && !this.hasChips()));

  /** Chips plus an inline search field — a searchable multi-select. */
  protected readonly hasChipSearch = computed(() => this.searchable() && this.isMulti());

  /** WrSelectContext — resolved multi-selection flag for child options. */
  readonly multi = computed(() => this.effectiveMode() === 'multi' || this.effectiveMode() === 'tag');

  /** Both multi and tag render chips on the trigger. */
  protected readonly hasChips = computed(() => {
    const m = this.effectiveMode();
    return m === 'multi' || m === 'tag';
  });

  /**
   * The live search query. Empty string = no filter. Exposed via context so
   * each `<wr-option>` can self-hide non-matching rows.
   *
   * Two-way bindable, so the query can be owned or reset from outside:
   * `[(searchQuery)]="query"`. For server-side search prefer the debounced
   * {@link searchChange} output — `searchQueryChange` fires on every keystroke.
   */
  readonly searchQuery = model('');

  /**
   * Option array, in every mode with a panel. Each item is rendered as a
   * `<wr-option>` whose value is the item, or `[valueWith]` of it, and whose
   * label comes from `[displayWith]`, before any projected `<wr-option>`
   * children; a search query filters both lists alike. Ignored in `tag` mode,
   * which has no panel.
   *
   * @example
   * ```html
   * <wr-select [options]="countries" [displayWith]="countryName" [(value)]="country" />
   * <wr-select [options]="countries" [displayWith]="countryName" [valueWith]="countryCode" [(value)]="code" />
   * <wr-select mode="multi" [options]="tags" [(value)]="picked" />
   * ```
   */
  readonly options = input<readonly T[]>([]);

  /**
   * Maps an `[options]` item to its label: on its row, on the trigger when it is
   * selected, on its chip in multi mode. @default String
   */
  readonly displayWith = input<(item: T) => string>(DEFAULT_DISPLAY);

  /**
   * Maps an `[options]` item, or a `[loader]` result, to the value the model
   * holds, so a list of objects can bind an id. The trigger and the chips show
   * the label of the item whose value matches. Values are compared with `===`.
   * Without it an item is its own value. Not read by `freeText`, which commits
   * the typed string, or by `tag` mode, which has no options.
   *
   * @example
   * ```html
   * <wr-select [options]="people()" [displayWith]="personName" [valueWith]="personId" [(value)]="assigneeId" />
   * ```
   */
  readonly valueWith = input<((item: T) => V) | null>(null);

  // Search-mode-only inputs (ignored in other modes)

  /**
   * Search mode: async loader. When set, the loader is called on every
   * (debounced) keystroke and its result replaces `[options]`. Supports
   * Observables, Promises, and plain arrays. Its second argument carries an
   * `AbortSignal` for `fetch`, aborted when a newer query replaces the call or
   * the select is destroyed.
   */
  readonly loader = input<WrSelectSearchLoader<T> | null>(null);

  /**
   * The option list is already scoped to the query upstream — skip the built-in
   * client-side label filter. Set it when `[options]` is fed from a server via
   * the {@link searchChange} output; the async `[loader]` path implies it.
   *
   * Without this, a server that ranks or fuzzy-matches (returning rows whose
   * labels don't literally contain the query) would have those rows hidden
   * again on the client. @default false
   */
  readonly serverSearch = input(false, { transform: coerceBooleanProperty });

  /**
   * Whether the built-in label filter runs. Exposed via context so each
   * `<wr-option>` knows whether to self-hide. @internal
   */
  readonly clientFilter = computed(() => !this.loader() && !this.serverSearch());

  /** Search mode: debounce (ms) applied to the loader. @default 250 */
  readonly debounceMs = input(250, { transform: (v: unknown): number => Math.max(0, Number(v) || 0) });

  /** Search mode: minimum query length before the panel opens / loader fires. @default 0 */
  readonly minChars = input(0, { transform: (v: unknown): number => Math.max(0, Number(v) || 0) });

  /**
   * Search mode: allow values not in the options list. The trimmed query
   * becomes the form value on Enter, when the panel is open and no option is
   * highlighted (Enter on a highlighted option picks it), and on blur, Tab
   * included, unless focus left for a click in the panel. An empty query
   * commits nothing and keeps the value. @default false
   */
  readonly freeText = input(false, { transform: coerceBooleanProperty });

  /**
   * Window the option panel so thousands of `[options]` keep only ~one viewport
   * of rows in the DOM, with or without search (`tag` mode has no panel). Opt-in and OFF by
   * default. Engages ONLY on the pure data-array tier — it silently falls back
   * to the full render when static `<wr-option>` children are projected. While
   * on, rows are plain `role="option"` elements (no `<wr-option>`), navigated
   * via `aria-activedescendant`, selected by value. @default false
   */
  readonly virtualScroll = input(false, { transform: coerceBooleanProperty });

  /**
   * Uniform option-row height in px for the virtual window. `0`
   * (default) measures the first rendered row once and reuses it, so it adapts
   * to the control size. Read only when `virtualScroll` engages. @default 0
   */
  readonly rowHeight = input(0, { transform: (v: unknown): number => Math.max(0, coerceNumberProperty(v, 0)) });

  /**
   * Height of the virtual scroll viewport — a number (px) or any
   * CSS length. @default 256
   */
  readonly viewportHeight = input<number | string>(256);

  /** Extra rows kept above/below the virtual viewport. @default 6 */
  readonly overscan = input(6, { transform: (v: unknown): number => Math.max(0, coerceNumberProperty(v, 6)) });

  /** Search mode: text shown when the filter / loader returns nothing. Falls back to `select.noResults`. */
  readonly noResultsText = input<string | null>(null);

  /** Search mode: text shown while the async loader is in flight. Falls back to `select.loading`. */
  readonly loadingText = input<string | null>(null);

  /**
   * Search mode: text shown in place of the "no results" row when the async
   * loader fails. Falls back to `select.loadError`.
   */
  readonly loadErrorText = input<string | null>(null);

  /**
   * Search mode: let a failed load be tried again, for the same query, while the
   * panel has nothing else to offer. The error row draws a Try again button, and
   * Enter in the field reaches it, except under `freeText`, where Enter still
   * commits the typed text. Without it the row only reports the failure; the next keystroke
   * tries again either way.
   *
   * @default false
   */
  readonly retryable = input(false, { transform: coerceBooleanProperty });

  /**
   * Search mode: the host's own search failed. Shows the error row in place of
   * "no results", for a select fed through `(searchChange)` and `[options]`
   * (a `[loader]` reports its own failures). Clear it when the host searches
   * again. With `retryable`, the row's button emits {@link searchRetry}.
   *
   * @default false
   */
  readonly error = input(false, { transform: coerceBooleanProperty });

  /**
   * Search mode: the error row's retry was pressed on a select with no
   * `[loader]`. Run the search again for the current query.
   */
  readonly searchRetry = output<void>();

  /** Search mode: label of the retry action on the error row. Falls back to `select.retry`. */
  readonly retryText = input<string | null>(null);

  /**
   * Search mode: what a screen reader hears once a search has settled on some
   * options. `{{count}}` is their number. Falls back to `select.results`.
   */
  readonly resultsText = input<string | null>(null);

  protected readonly resolvedNoResults = useI18nText(this.noResultsText, 'select.noResults', 'No results');
  protected readonly resolvedNoOptions = useI18nText(signal<string | null>(null), 'select.empty', 'No options');
  protected readonly resolvedLoading = useI18nText(this.loadingText, 'select.loading', 'Loading…');
  protected readonly resolvedLoadError = useI18nText(this.loadErrorText, 'select.loadError', 'Could not load results');
  protected readonly resolvedRetry = useI18nText(this.retryText, 'select.retry', 'Try again');
  private readonly resultsFormat = useI18nFormatter('select.results', 'Results available: {{count}}');

  /**
   * Debounced search query, gated to searchable selects. Emits on every settled
   * change — including the empty string when the field is cleared — so a
   * store-backed option list can stay in sync and reset itself. `[debounceMs]`
   * controls the delay; `[minChars]` does NOT gate it, for the same reason the
   * `[loader]` path clears its results below that threshold.
   *
   * This is the hook for server-side search: dispatch on `(searchChange)`, feed
   * the results back through `[options]` (plus `[serverSearch]`), and drive the
   * panel's progress row with `[loading]`. Prefer it over the model's raw
   * `(searchQueryChange)`, which fires on every keystroke.
   *
   * @example
   * ```html
   * <wr-select
   *   mode="search"
   *   serverSearch
   *   [options]="results()"
   *   [loading]="pending()"
   *   (searchChange)="store.search($event)"
   * />
   * ```
   */
  readonly searchChange = output<string>();

  /**
   * Show the panel's progress row. Independent of `[loader]`, which raises and
   * lowers its own flag — use this when the options come from a store fed by
   * the {@link searchChange} output. @default false
   */
  readonly loading = input(false, { transform: coerceBooleanProperty });

  /**
   * The open list is scrolled near its end, or its options do not fill it: the
   * moment to load the next page. Fires once for each number of options, and
   * never while `loading`; closing the list, or a list with another first option,
   * starts over. Append the page to `[options]`. A `[loader]` replaces its
   * results, so it cannot page.
   *
   * @example
   * ```html
   * <wr-select [options]="customers()" [loading]="pending()" (scrollEnd)="loadNextPage()" />
   * ```
   */
  readonly scrollEnd = output<void>();

  /** Search mode: results returned by the async loader. @internal */
  protected readonly loadedOptions = signal<readonly T[]>([]);

  /** True while the async `[loader]` is in flight. @internal */
  private readonly loaderLoading = signal(false);

  /** Either flag shows the panel's progress row. @internal */
  protected readonly isLoading = computed(() => this.loading() || this.loaderLoading());

  /** The query whose load failed, until a load for another query starts or one succeeds. */
  private readonly failedQuery = signal<string | null>(null);

  /** What the failed load threw or rejected with. */
  private readonly loadErrorValue = signal<unknown>(null);

  /** A retry is in flight. The error row stays up for it, with a loader. */
  protected readonly retrying = signal(false);

  /**
   * The load for the query on screen failed. Keyed by the query, so a keystroke
   * takes the error down at once, rather than when its debounced load starts.
   */
  protected readonly loadFailed = computed(
    () => (this.error() && !this.loader()) || this.failedQuery() === this.searchQuery()
  );

  /** Asks the loader pipeline to run the current query again. */
  private readonly retryRequests = new Subject<void>();

  // Tag-mode-only inputs (ignored in other modes)

  /**
   * Tag mode: keys / characters that commit the current draft into a chip.
   * `'Enter'` is the key name; everything else is a literal character watched
   * in keypresses and pastes. @default ['Enter', ',']
   */
  readonly separators = input<readonly string[]>(['Enter', ',']);

  /** Tag mode: allow the same value to appear more than once. @default false */
  readonly allowDuplicates = input(false, { transform: coerceBooleanProperty });

  /**
   * Tag mode: custom validator — return `true` to accept the value, `false`
   * to reject. Receives the trimmed draft + the existing chips. A refusal is
   * reported by {@link tagRejected}; see {@link keepRejected}.
   */
  readonly validate = input<WrSelectTagValidator | null>(null);

  /**
   * Tag mode: leave the text `validate` refused in the field, to be corrected,
   * instead of dropping it. That holds for a separator key, a typed or pasted
   * separator and leaving the field. Accepted pieces of one paste still become
   * chips and the refused ones stay, joined by the separator; Enter or leaving
   * the field checks each again. The kept text is not part of the value.
   * A duplicate, and a piece past `maxItems`, is dropped as before.
   * @default false
   */
  readonly keepRejected = input(false, { transform: coerceBooleanProperty });

  /**
   * Tag mode: `validate` refused this text. Emits once for each refused piece,
   * with or without `keepRejected`.
   */
  readonly tagRejected = output<string>();

  /** Tag-mode draft (text currently typed in the inline input). @internal */
  protected readonly draft = signal('');

  /**
   * Show a clear (×) button once at least one option is selected.
   *
   * NOT multi-only, which this said for a long time and which the template
   * refutes: only the button trigger gates on `isMulti()`, so the chips trigger
   * AND a single `mode="search"` / `[searchable]` select carry it too. The
   * wording mattered little while the default was `true`; it decides what a
   * reader expects to lose now that it is not.
   *
   * The default changed from `true` to `false`: the affordance is opt-in, so a
   * trigger that grew an × on its own no longer does — pass `clearable` to keep
   * it. In `search` mode this also gates Backspace-to-clear on an empty field,
   * since that key is the keyboard twin of this button. @default false
   */
  readonly clearable = input(false, { transform: coerceBooleanProperty });

  /**
   * Extra CSS classes for the dropdown panel's overlay pane.
   *
   * The pane is appended to the overlay container, not to this component, so
   * nothing in the consumer's own template encloses it and no descendant rule
   * written around the trigger can reach it. This input is the only per-instance
   * handle on it. A space-separated string works as well as an array.
   *
   * The pane is a positioning wrapper carrying the gap above the list; the
   * box that paints is `.wr-select-panel` inside it, so a rule meant for the
   * surface reads `.my-class .wr-select-panel`.
   */
  readonly panelClass = input<WrClassInput>(null);

  /**
   * Side of the trigger the panel opens on. A side with no room gives way to
   * the other, so `'top'` still drops below at the top of the viewport.
   * @default 'bottom'
   */
  readonly position = input<WrSelectPosition>('bottom');

  /**
   * Cap on selected items (multi mode). `0` = unlimited. Once reached, the
   * unselected options are marked unavailable — `aria-disabled` and the
   * disabled look — and refuse a pick until one is removed. @default 0
   */
  readonly maxItems = input(0, {
    transform: (v: unknown): number => Math.max(0, Number(v) || 0),
  });

  /**
   * Multi mode: a first, pinned "Select all" row in the panel. It toggles every
   * enabled option the panel is offering, so under a search only the ones the
   * query matches, and with `virtualScroll` the whole filtered list rather than
   * the rendered rows. It adds in display order and stops at `maxItems`; a
   * second press, with nothing left to add, takes the offered options out again.
   * A selection the search is hiding is never touched.
   *
   * The row is a `role="option"`, since a listbox owns nothing else, and says
   * its state through `aria-checked`: `true` when every offered option is
   * selected, `mixed` when some are, `false` when none. The arrows and Home
   * reach it like any row and Enter or Space toggles it. Not drawn in single
   * mode, in tag mode, or while the panel offers no option. @default false
   */
  readonly selectAll = input(false, { transform: coerceBooleanProperty });

  /** Text of the select-all row. Falls back to `select.selectAll`, then `'Select all'`. */
  readonly selectAllLabel = input<string | null>(null);

  protected readonly resolvedSelectAll = useI18nText(this.selectAllLabel, 'select.selectAll', 'Select all');

  /**
   * Maximum number of chips rendered before collapsing the rest into a
   * `+N more` indicator. `0` = render every chip. @default 0
   */
  readonly maxTagCount = input(0, {
    transform: (v: unknown): number => Math.max(0, Number(v) || 0),
  });

  /**
   * Unified value. Single mode holds a scalar (or `null`); multi / tag
   * mode holds `readonly V[]`. Bound by `[formField]`, or two-way
   * via `[(value)]`.
   */
  readonly value = model<V | readonly V[] | null>(null);

  /**
   * Leave `value` to the app. Every user edit (an option pick, a multi toggle,
   * a chip remove, clear, a new tag, select all, a free-text commit) emits
   * `valueRequest` with the value asked for and writes nothing: the select keeps
   * showing `value` until the app binds a new one. For a direct `[value]`
   * binding to a server value, not for a form field: with `[formField]` the form
   * owns the value.
   *
   * @default false
   */
  readonly controlled = input(false, { transform: coerceBooleanProperty });

  /**
   * The value the user asked for, in the shape `value` holds. Emitted only while
   * `controlled`, in place of the write to `value`.
   */
  readonly valueRequest = output<V | readonly V[] | null>();

  /** Emitted on blur / commit so a bound field can mark itself touched. */
  readonly touch = output<void>();

  /** Fires after the panel opens. */
  readonly opened = output<void>();

  /** Fires after the panel closes. */
  readonly closed = output<void>();

  /** Listbox id used by the trigger's `aria-controls`. */
  protected readonly listboxId = `wr-select-listbox-${++listboxUid}`;

  /**
   * Registered options by id, in creation order. Internal, distinct from the
   * public `[options]` input. A plain map and not a signal of arrays: every
   * option registers as the panel opens and unregisters as it closes, and a
   * copy of the list per option is quadratic. Readers track `registryVersion`.
   */
  private readonly registrations = new Map<string, WrSelectOptionRegistration>();
  private readonly registryVersion = signal(0);

  /** The first registration carrying each value, as `find` over creation order answered. */
  private readonly registryByValue = computed<ReadonlyMap<unknown, WrSelectOptionRegistration>>(() => {
    this.registryVersion();
    const byValue = new Map<unknown, WrSelectOptionRegistration>();
    for (const reg of this.registrations.values()) {
      if (!byValue.has(reg.value)) byValue.set(reg.value, reg);
    }
    return byValue;
  });

  /**
   * The registry sorted by document position. Kept between reads and appended
   * to while each new option follows the last one, as every `[options]` row of
   * an opening panel does: each option's `active` binding reads the order
   * between two registrations, so a sort per read is a sort per option.
   */
  private ordered: WrSelectOptionRegistration[] = [];
  private orderStale = false;
  /** `ordered` is also creation order, so an option no sort can place goes last in both. */
  private orderIsCreation = true;

  /**
   * The registry in DOM order — the list the keyboard cursor walks.
   *
   * The registry is CREATION order, and projected `<wr-option>` children are created
   * before the panel renders its own `[options]` rows, so with both in play the
   * cursor moved in an order the eye could not follow: opening highlighted the
   * third row on screen and ArrowDown went to the last. Value lookups do not
   * care about order, and a registration with no element keeps its place, since
   * the sort is stable.
   *
   * It hands out the one `ordered` array, so it never compares equal.
   */
  private readonly orderedRegistry = computed<readonly WrSelectOptionRegistration[]>(
    () => {
      this.panelAttached();
      this.registryVersion();
      if (this.orderStale) {
        const list = [...this.registrations.values()];
        this.ordered = list.length < 2 ? list : [...list].sort(byDocumentPosition);
        this.orderIsCreation = this.ordered.every((reg, i) => reg === list[i]);
        this.orderStale = false;
      }
      return this.ordered;
    },
    { equal: () => false }
  );

  /**
   * Bumped once the panel is attached. Only then are projected option hosts in
   * the document, so only then can `orderedRegistry` sort what was added or
   * moved while the panel was closed.
   */
  private readonly panelAttached = signal(0);

  /** Keyboard cursor index into `options`. -1 = none. */
  protected readonly activeIndex = signal(-1);

  /** Id of the active option (for `aria-activedescendant`). */
  readonly activeOptionId = computed<string | null>(() => {
    // The error row is the one thing on offer after a failed load, so the field
    // names it as active: a screen reader reads it, and Enter runs the retry.
    if (this.retryOffered() && !this.freeText()) return this.retryRowId;
    if (this.selectAllActive()) return this.selectAllId;
    const idx = this.activeIndex();
    if (this.virtualActive()) {
      // Virtual rows aren't registered; the active id is derived from the index,
      // and returned only while the row is inside the rendered window so
      // `aria-activedescendant` never dangles at a recycled element.
      const { start, end } = this.virtualWindow();
      return idx >= start && idx < end ? this.virtualRowId(idx) : null;
    }
    const list = this.orderedRegistry();
    return idx >= 0 && idx < list.length ? list[idx].id : null;
  });

  private readonly openState = signal(false);

  /** Whether the panel is open. Read-only: `open()` and `close()` change it. */
  readonly isOpen = this.openState.asReadonly();

  /** WrSelectContext — whether the panel is open. Options gate their leading visual on it. */
  readonly panelOpen = this.isOpen;

  /**
   * A `<ng-template wrOptionLeading>` declared as a DIRECT child of the select —
   * `descendants: false`, so an option's own template is never mistaken for the
   * select-wide default.
   */
  private readonly defaultLeading = contentChild(WrOptionLeading, { descendants: false });

  /**
   * WrSelectContext — the select-wide leading template, or `null`. The only
   * way to give a leading visual to the rows the select draws itself (`[options]`,
   * `[loader]` results, virtual rows), and the default for projected options that
   * declare none of their own.
   */
  readonly optionLeading = computed<TemplateRef<WrOptionLeadingContext> | null>(
    () => this.defaultLeading()?.template ?? null
  );

  /**
   * The leading template for a value: the registered option's (its own, or the
   * default it resolved to), else the select-wide default for a value with no
   * registered option — a virtual row, or one a loader has since dropped.
   */
  private leadingFor(value: unknown): TemplateRef<WrOptionLeadingContext> | null {
    const found = this.registryByValue().get(value);
    if (found?.leading) return found.leading();
    return this.optionLeading();
  }

  /**
   * The leading visual beside the selected value on a single-mode BUTTON trigger
   * — one instance, for the one selected value. A search-shaped trigger draws the
   * same visual through {@link searchLeading}, on a narrower condition.
   */
  protected readonly selectedLeading = computed<TemplateRef<WrOptionLeadingContext> | null>(() => {
    if (this.isMulti() || this.selectedLabel() == null) return null;
    return this.leadingFor(this.value());
  });

  /**
   * The same visual on a SEARCH-shaped trigger (`mode="search"`, a searchable
   * single), drawn before the input — the surface an assignee picker actually
   * uses, and the one that lost its avatar the moment the trigger became a field.
   *
   * The condition is {@link searchShowsValue} rather than `hasSelection()`, and
   * the two part company on every open panel: focusing the field replaces the
   * label with the live query, which starts empty, so what is on screen is the
   * placeholder. An avatar left standing there names a value the field no longer
   * shows, and then sits in front of whatever the user types next — the visual
   * would be answering a different question from the text beside it. It comes
   * back with the label, which is one signal flipping rather than two things
   * kept in step: committing a choice clears the query and closes the panel.
   *
   * Nothing is instantiated for a search select with no selection, panel open or
   * shut — `selectedLabel()` is `null` there, and this returns `null` with it.
   *
   * The COST of that rule, stated because it is a consumer's to weigh: stepping
   * aside is a destroy, so opening the picker and dismissing it unchanged
   * re-creates the visual — a template built on an `<img>` re-mounts once per
   * round trip, and re-requests unless the cache answers. Kept rather than
   * traded for a hidden-but-alive node: the panel's own rows already create and
   * destroy one apiece on the same gesture, so holding this one back buys a
   * fraction of that, and a node retained while it must not be seen is a second
   * piece of state to keep in step with the field. Pinned in `option.spec.ts`
   * ("re-creates it after a round trip"), so a future change here has to say so.
   */
  protected readonly searchLeading = computed<TemplateRef<WrOptionLeadingContext> | null>(() => {
    if (!this.isSearchTrigger() || !this.searchShowsValue()) return null;
    if (this.selectedLabel() == null) return null;
    return this.leadingFor(this.value());
  });

  /**
   * Trigger label for single mode. Multi reads `selectedChips` instead.
   *
   * A `computed`, and that is the whole point. It used to be a `signal` written
   * from an effect keyed on `value` / the registry / `isMulti` / `displayWith` —
   * not one of which moves when the OPTION'S OWN TEXT does, and that text is
   * projected content whose ordinary way of changing is a translation catalog
   * landing a microtask after the first pass. The trigger kept the English
   * fallback while the open panel beside it showed the translation. The
   * registration now carries the label as a signal, so a late catalog and a
   * runtime locale switch both repaint the trigger with the panel.
   */
  protected readonly selectedLabel = computed<string | null>(() => {
    const v = this.value();
    if (this.isMulti()) return null;
    // Read before the registry answers, so the item is kept while its row is still there.
    const items = this.valueWith() ? this.selectedItems() : null;
    const match = this.registryByValue().get(v);
    if (match) return match.label();
    if (v == null) return null;
    if (items) {
      if (items.has(v)) return this.displayWith()(items.get(v) as T);
      // Only `freeText` puts a value here that is its own label.
      return this.isSearchable() && this.freeText() ? String(v) : null;
    }
    // A value picked from a virtualized (or since-unmounted) row has no
    // registered `<wr-option>`, so derive its label from `displayWith` — the
    // same function that rendered the row. Outside search mode only an item of
    // `[options]` qualifies: the rows live in the panel and register when it
    // opens, while a value no option carries keeps showing the placeholder.
    if (this.isSearchable() || this.itemsByValue().has(v)) return this.displayWith()(v as T);
    return null;
  });

  /**
   * Selected chips (multi + tag modes). Multi reads labels from the
   * registered `<wr-option>` children; tag uses each raw string as
   * both value and label.
   */
  protected readonly selectedChips = computed<readonly SelectedChip[]>(() => {
    if (!this.hasChips()) return [];
    const arr = this.asArray(this.value());
    if (this.isTag()) {
      // Tag values are free text with no option behind them, so no leading.
      return arr.map<SelectedChip>(v => ({ value: v, item: v, label: String(v), leading: null }));
    }
    const byValue = this.registryByValue();
    const items = this.valueWith() ? this.selectedItems() : null;
    return arr.map<SelectedChip>(v => {
      const found = byValue.get(v);
      // Fall back to `displayWith` (defaults to `String`) rather than `String`
      // directly: a searchable multi fed from `[options]` has no registered
      // `<wr-option>` for a virtualized or unmounted row, and object items
      // would otherwise render as "[object Object]".
      return {
        value: v,
        item: this.itemFor(v),
        label: found?.label() ?? (items ? this.itemLabel(items, v) : this.displayWith()(v as T)),
        leading: found?.leading ? found.leading() : this.optionLeading(),
      };
    });
  });

  protected readonly visibleChips = computed<readonly SelectedChip[]>(() => {
    const cap = this.maxTagCount();
    const chips = this.selectedChips();
    return cap > 0 && chips.length > cap ? chips.slice(0, cap) : chips;
  });

  protected readonly hiddenChipCount = computed(() => {
    const cap = this.maxTagCount();
    const total = this.selectedChips().length;
    return cap > 0 && total > cap ? total - cap : 0;
  });

  /** Id of the drawn chip at `index`, or of the "+N more" one, for the input's description. */
  protected chipId(index: number | 'more'): string {
    return `${this.listboxId}-chip-${index}`;
  }

  /** The chip input's description: the field's hint or error, then what is picked. */
  protected readonly chipsDescribedBy = computed(() => {
    const ids = this.visibleChips().map((_, index) => this.chipId(index));
    if (this.hiddenChipCount()) ids.push(this.chipId('more'));
    const field = this.describedBy();
    if (field) ids.unshift(field);
    return ids.join(' ') || null;
  });

  protected readonly hasSelection = computed(() => {
    if (this.hasChips()) return this.selectedChips().length > 0;
    return this.value() != null;
  });

  /** Effective disabled state. Part of {@link WrSelectContext} for child options. */
  readonly isDisabled = computed(() => this.disabled());

  /** Effective readonly state — refuses every write path without removing focus. */
  protected readonly isReadonly = computed(() => this.readonly());

  protected readonly classes = computed(() => {
    const parts: string[] = [];
    if (this.isOpen()) parts.push('wr-select--open');
    if (this.rounded()) parts.push('wr-select--rounded');
    if (this.block()) parts.push('wr-select--block');
    const size = this.size();
    if (size !== 'md') parts.push(`wr-select--${size}`);
    if (this.isMulti()) parts.push('wr-select--multi');
    if (this.isTag()) parts.push('wr-select--tag');
    if (this.isSearchTrigger()) parts.push('wr-select--search');
    if (this.hasChipSearch()) parts.push('wr-select--searchable');
    if (this.isDisabled()) parts.push('wr-select--disabled');
    else if (this.isReadonly()) parts.push('wr-select--readonly');
    return parts.join(' ');
  });

  /**
   * The rows the panel draws itself. Loader results win when the loader is
   * set; otherwise the `[options]` array. Each item is rendered as an internal
   * `<wr-option>` in the panel, in every mode that has one.
   */
  protected readonly dynamicOptions = computed<readonly T[]>(() =>
    this.loader() ? this.loadedOptions() : this.options()
  );

  /** An item's value: `valueWith` of it, or the item itself. */
  protected valueOf(item: T): V {
    const valueWith = this.valueWith();
    return valueWith ? valueWith(item) : (item as unknown as V);
  }

  /**
   * WrSelectContext - the item behind a value, for a leading template's `item`:
   * the `[options]` item, else the one kept from an earlier pass, else the value.
   */
  itemFor(value: unknown): unknown {
    // `has`, not `??`: an option item may itself be null.
    const byValue = this.itemsByValue();
    if (byValue.has(value)) return byValue.get(value);
    const selected = this.selectedItems();
    return selected.has(value) ? selected.get(value) : value;
  }

  /** The first of `dynamicOptions()` carrying each value. */
  private readonly itemsByValue = computed<ReadonlyMap<unknown, T>>(() => {
    const byValue = new Map<unknown, T>();
    for (const item of this.dynamicOptions()) {
      const value = this.valueOf(item);
      if (!byValue.has(value)) byValue.set(value, item);
    }
    return byValue;
  });

  /**
   * Under `valueWith`, the item behind each selected value. An item stays here
   * after a loader or a server search has dropped its row, so the label of an
   * id outlives the query it was picked under.
   */
  private readonly selectedItems = linkedSignal<
    { readonly values: readonly unknown[]; readonly items: ReadonlyMap<unknown, T> },
    ReadonlyMap<unknown, T>
  >({
    source: () => ({ values: this.asArray(this.value()), items: this.itemsByValue() }),
    computation: ({ values, items }, previous) => {
      const kept = new Map<unknown, T>();
      for (const value of values) {
        if (items.has(value)) kept.set(value, items.get(value) as T);
        else if (previous?.value.has(value)) kept.set(value, previous.value.get(value) as T);
      }
      return kept;
    },
  });

  /** A chip's label under `valueWith`: its item's, or the value as text while no item carries it. */
  private itemLabel(items: ReadonlyMap<unknown, T>, value: unknown): string {
    return items.has(value) ? this.displayWith()(items.get(value) as T) : String(value);
  }

  /** Lowercased labels of `dynamicOptions()`, by index: a query reads them, and never `displayWith`. */
  private readonly dynamicSearchLabels = computed<readonly string[]>(() => {
    const label = this.displayWith();
    return this.dynamicOptions().map(it => wrFoldSearchText(label(it)));
  });

  // --- Virtual scroll (data-array path) --------------------------------------

  private static readonly FALLBACK_ROW_PX = 34;
  private static readonly FALLBACK_VIEWPORT_PX = 256;

  /**
   * Consumer-projected `<wr-option>` children only (NOT the `@for`-rendered ones
   * — those live in the panel's own view, which a content query never sees).
   *
   * `descendants: true` because a projected option is as often wrapped in a
   * `<wr-option-group>` as it is a direct child, and the signal default is
   * `false`. A grouped list therefore read as NO projected options: `virtualActive`
   * engaged over the (empty) data array, so the panel rendered the group's rows
   * with a virtual window beside them that owned the keyboard — no
   * `aria-activedescendant`, no active row, and Enter committing nothing.
   */
  private readonly projectedOptions = contentChildren(WrOption, { descendants: true });

  /**
   * `dynamicOptions()` narrowed to the current search query. `dynamicOptions()`
   * is intentionally UNFILTERED (projected `<wr-option>` self-hide via CSS), so
   * the virtual path — which renders plain rows that can't self-hide — filters
   * here. Loader / `serverSearch` results are already query-scoped upstream.
   */
  protected readonly filteredDynamicOptions = computed<readonly T[]>(() => {
    const items = this.dynamicOptions();
    if (!this.clientFilter()) return items;
    const q = wrFoldSearchText(this.searchQuery().trim());
    if (!q) return items;
    const labels = this.dynamicSearchLabels();
    return items.filter((_, i) => labels[i].includes(q));
  });

  /**
   * Virtualization engaged: opt-in, a mode with a panel, and NO projected `<wr-option>`
   * children — grouped ones included (those keep the full-render registry path so
   * their DOM-derived labels / selection still work).
   *
   * NOT gated on there being matches. It used to also require
   * `filteredDynamicOptions().length > 0`, which meant a query matching nothing
   * fell back to the full-render path and mounted the ENTIRE unfiltered array —
   * 2000 `<wr-option>` hosts, every one of them `--hidden`, behind a "No
   * results" line — and then tore all of them down again on the next keystroke
   * that matched. The empty window is handled where it belongs: `virtualWindow`
   * already short-circuits on `total === 0`, and `firstEnabled` / `lastEnabled`
   * already answer -1.
   */
  protected readonly virtualActive = computed<boolean>(
    () => this.virtualScroll() && !this.isTag() && this.projectedOptions().length === 0
  );

  private readonly scrollTop = signal(0);
  private readonly viewportPx = signal(0);
  private readonly measuredRowPx = signal(0);

  /** Effective uniform row height (px). */
  protected readonly effRowH = computed(() =>
    this.rowHeight() > 0 ? this.rowHeight() : this.measuredRowPx() || WrSelect.FALLBACK_ROW_PX
  );

  private readonly fallbackViewportPx = computed(() => {
    const h = this.viewportHeight();
    if (typeof h === 'number') return h;
    return /^\d+$/.test(h) ? Number(h) : WrSelect.FALLBACK_VIEWPORT_PX;
  });

  /** `viewportHeight` as a CSS length for the inline max-height (bare number → px). */
  protected readonly resolvedViewportHeight = computed(() => {
    const h = this.viewportHeight();
    return typeof h === 'number' || /^\d+$/.test(h) ? `${h}px` : h;
  });

  /** Rendered window [start,end) + spacer pads (px). */
  protected readonly virtualWindow = computed<{ start: number; end: number; padTop: number; padBottom: number }>(
    () => {
      const total = this.filteredDynamicOptions().length;
      if (!this.virtualActive() || total === 0) return { start: 0, end: total, padTop: 0, padBottom: 0 };
      const h = this.effRowH();
      const vp = this.viewportPx() || this.fallbackViewportPx();
      const over = this.overscan();
      const first = Math.min(Math.floor(this.scrollTop() / h), total - 1);
      const count = Math.ceil(vp / h) + 1;
      const start = Math.max(0, first - over);
      const end = Math.min(total, first + count + over);
      return { start, end, padTop: start * h, padBottom: (total - end) * h };
    },
    { equal: sameWindow }
  );

  /** The windowed slice of options, each carrying its absolute index. */
  protected readonly windowOptions = computed<readonly { item: T; value: V; index: number }[]>(() => {
    const { start, end } = this.virtualWindow();
    return this.filteredDynamicOptions()
      .slice(start, end)
      .map((item, k) => ({ item, value: this.valueOf(item), index: start + k }));
  });

  /** Stable id for a virtual option row at filtered index `i`. */
  protected virtualRowId(i: number): string {
    return `${this.listboxId}-vopt-${i}`;
  }

  /** The virtual scroll container inside the overlay panel, if attached. */
  private get vlistElement(): HTMLElement | null {
    return this.overlayRef?.overlayElement.querySelector<HTMLElement>('.wr-select-panel__vlist') ?? null;
  }

  /** The scrolling listbox inside the overlay panel, if attached. */
  private get panelElement(): HTMLElement | null {
    return this.overlayRef?.overlayElement.querySelector<HTMLElement>('.wr-select-panel') ?? null;
  }

  /**
   * Scroll the ordered index `i` just into view. Two implementations, because the
   * two panels scroll different elements and know the row geometry in different
   * ways — the virtual list is index maths against a measured row height, the
   * projected list has to read the row it is moving to.
   *
   * The non-virtual half is not an optimisation, it is the whole keyboard
   * contract: `activeIndex` drives `aria-activedescendant`, and NOTHING else
   * moves a projected panel, because the rows never take DOM focus. Without it
   * End on a 250-option `mode="search"` panel announced Zimbabwe while the panel
   * sat at `scrollTop` 0 with the cursor 9 218 px below the fold, and Enter then
   * committed a row the user could not see.
   */
  private ensureVisible(i: number): void {
    if (i < 0) return;
    if (!this.virtualActive()) {
      this.ensureRowVisible(i);
      return;
    }
    const h = this.effRowH();
    const vp = this.viewportPx() || this.fallbackViewportPx();
    const top = i * h;
    const cur = this.scrollTop();
    let next = cur;
    if (top < cur) next = top;
    else if (top + h > cur + vp) next = top + h - vp;
    if (next !== cur) {
      this.scrollTop.set(next);
      this.vlistElement?.scrollTo({ top: next });
    }
  }

  /**
   * Scroll the projected row at ordered index `i` just into view.
   *
   * Geometry is READ rather than computed: projected `<wr-option>` rows are
   * consumer content, so they are not a uniform height the way a virtual row is
   * — a row with a description, an icon or a wrapped label is taller than its
   * neighbours, and index maths would land the panel next to the cursor instead
   * of on it. The offset is taken relative to the panel's own scroll content
   * (`rect.top` difference plus the current `scrollTop`) rather than from
   * `offsetTop`, which is measured against whichever ancestor happens to be
   * positioned.
   *
   * `scrollTop` is written directly instead of `scrollTo`, so the write is
   * observable in a spec — jsdom implements the property and does not implement
   * the method. It still reads as a no-op there, since every jsdom rect is 0×0:
   * a spec asserting a scroll has to stub `getBoundingClientRect` and
   * `clientHeight` on the panel and the row, which `select.spec.ts` does.
   */
  private ensureRowVisible(i: number): void {
    const panel = this.panelElement;
    if (!panel) return;
    const list = this.orderedRegistry();
    if (i >= list.length) return;
    const row = panel.querySelector<HTMLElement>(`#${CSS.escape(list[i].id)}`);
    if (!row) return;

    const panelRect = panel.getBoundingClientRect();
    const rowRect = row.getBoundingClientRect();
    const cur = panel.scrollTop;
    // The select-all row is pinned over the top of the list, so a row scrolled
    // flush to the top would sit under it.
    const pinned = panel.querySelector('.wr-select-panel__select-all')?.getBoundingClientRect().height ?? 0;
    const top = rowRect.top - panelRect.top + cur - pinned;
    const vp = panel.clientHeight - pinned;

    let next = cur;
    if (top < cur) next = top;
    else if (top + rowRect.height > cur + vp) next = top + rowRect.height - vp;
    if (next !== cur) panel.scrollTop = next;
  }

  /**
   * Count of registered options that pass the current search filter.
   * Hides the noResults state when the panel has at least one visible row.
   */
  protected readonly visibleCount = computed(() => {
    if (this.virtualActive()) return this.filteredDynamicOptions().length;
    this.registryVersion();
    const list = this.registrations;
    if (!this.isSearchable() || !this.clientFilter()) return list.size;
    const q = wrFoldSearchText(this.searchQuery().trim());
    if (!q) return list.size;
    let count = 0;
    for (const o of list.values()) {
      if (searchLabelOf(o).includes(q)) count++;
    }
    return count;
  });

  /**
   * Whether the panel may be open at all. `minChars` is documented as the
   * "minimum query length before the panel OPENS", and nothing gated the open —
   * so a picker with `[minChars]="3"` popped a panel on focus and showed an empty
   * bordered box for the first two keystrokes (with the "no results" row itself
   * gated on the same threshold, there was nothing in it to explain the box).
   */
  protected readonly meetsMinChars = computed(
    () => !this.isSearchable() || this.searchQuery().trim().length >= this.minChars()
  );

  /** Search mode: show "no results" when the panel has nothing to offer. */
  protected readonly hasNoResults = computed(() => {
    if (!this.isSearchable() || !this.isOpen() || this.isLoading() || this.loadFailed()) return false;
    if (this.searchQuery().trim().length < this.minChars()) return false;
    return this.visibleCount() === 0;
  });

  /** Plain mode: an open panel with no options at all says so instead of drawing an empty box. */
  protected readonly hasNoOptions = computed(
    () => !this.isSearchable() && this.isOpen() && !this.isLoading() && this.visibleCount() === 0
  );

  /**
   * Search mode: what the open panel has to say to someone who cannot see it.
   * The loading, error and "no results" rows are text in a listbox, which a
   * screen reader does not read unless the user walks there, and a count is
   * nowhere on screen at all.
   */
  private readonly searchStatus = computed<{ readonly counted: boolean; readonly text: string } | null>(() => {
    if (!this.isSearchable() || !this.isOpen()) return null;
    if (this.isLoading() && !this.showLoadError()) return { counted: false, text: this.resolvedLoading() };
    if (this.showLoadError()) return { counted: false, text: this.resolvedLoadError() };
    if (this.hasNoResults()) return { counted: false, text: this.resolvedNoResults() };
    const count = this.visibleCount();
    if (count === 0) return null;
    const given = this.resultsText();
    return {
      counted: true,
      text: given ? given.replace(/\{\{\s*count\s*\}\}/g, String(count)) : this.resultsFormat({ count }),
    };
  });

  /** Text of the one live region. Written {@link ANNOUNCE_DELAY} ms after the status last changed. */
  protected readonly announcement = signal('');

  /** The status last said, or taken as said when the panel opened: the same one is not said twice. */
  private announced: string | null = null;
  private announceTimer: ReturnType<typeof setTimeout> | null = null;

  /**
   * Says the search status once it has stood still. Every keystroke of a client
   * filter moves the count and every debounced load passes through "Loading", so
   * each change restarts the wait and only what the typing settles on is read. A
   * panel that opens on its full list says nothing: the count is news once a
   * query has changed it.
   */
  private announceStatus(status: { readonly counted: boolean; readonly text: string } | null, open: boolean): void {
    if (this.announceTimer !== null) clearTimeout(this.announceTimer);
    this.announceTimer = null;
    if (!open) {
      this.announced = null;
      this.announcement.set('');
      return;
    }
    if (status === null) return;
    if (this.announced === null) {
      this.announced = status.counted ? status.text : '';
      if (status.counted) return;
    }
    this.announceTimer = setTimeout(() => {
      this.announceTimer = null;
      if (status.text === this.announced) return;
      this.announced = status.text;
      this.announcement.set(status.text);
    }, ANNOUNCE_DELAY);
  }

  /** A controlled select's pick, said once the app binds the value it asked for. */
  private readonly askedPick = signal<SelectPick | null>(null);

  /**
   * Says one added or removed pick through the status box of a chip trigger.
   * The latest event wins, so a search status still waiting is dropped. A bulk
   * change does not come here.
   */
  private announcePick(pick: SelectPick): void {
    if (!this.isTag() && !this.hasChipSearch()) return;
    if (this.controlled()) this.askedPick.set(pick);
    else this.sayPick(pick);
  }

  private sayPick({ value, label }: SelectPick): void {
    // A removed pick brings its label: once it is gone there is no chip to read it from.
    const added = label === null;
    const text = added
      ? this.pickAdded({ label: this.selectedChips().find(chip => chip.value === value)?.label ?? String(value) })
      : this.pickRemoved({ label });
    if (this.announceTimer !== null) clearTimeout(this.announceTimer);
    this.announceTimer = null;
    // A live region is silent about the text it already holds.
    this.announcement.set(this.announcement() === text ? `${text}\u00a0` : text);
  }

  /** Search mode: the error row, in place of "no results", after a failed load and through its retry. */
  protected readonly showLoadError = computed(
    () => this.isSearchable() && this.isOpen() && this.loadFailed() && (!this.isLoading() || this.retrying())
  );

  /** A `<ng-template wrSelectLoadError>` declared as a direct child, or `undefined`. */
  protected readonly loadErrorTpl = contentChild(WrSelectLoadError, { descendants: false });

  /** A `wrSelectHeader` declared as a direct child, or `undefined`. */
  protected readonly headerSlot = contentChild(WrSelectHeader, { descendants: false });

  /** A `wrSelectFooter` declared as a direct child, or `undefined`. */
  protected readonly footerSlot = contentChild(WrSelectFooter, { descendants: false });

  /** What `wrSelectLoadError` is handed. */
  protected readonly loadErrorContext = computed(() => ({
    $implicit: this.loadErrorValue(),
    query: this.failedQuery() ?? '',
    canRetry: this.retryOffered(),
    retry: this.retryFn,
    retrying: this.retrying(),
  }));

  /** One function for the context, gated the way the default button is. */
  private readonly retryFn = (): void => this.onLoadErrorClick();

  /**
   * Search mode: the error row offers a retry. Only while nothing else is on
   * offer, since the arrows walk the options and never reach this row; with
   * options beside it, a retry by pointer alone would have no keyboard twin.
   */
  protected readonly retryOffered = computed(
    () => this.retryable() && this.showLoadError() && this.visibleCount() === 0
  );

  /** Id of the error row, which `aria-activedescendant` names while it offers a retry. */
  protected readonly retryRowId = `${this.listboxId}-retry`;

  /** Id of the select-all row, which `aria-activedescendant` names while the cursor is on it. */
  protected readonly selectAllId = `${this.listboxId}-all`;

  /**
   * What the select-all row acts on: the value of every enabled option the panel
   * is offering, in display order. The virtual path reads the filtered data, not
   * the rendered window; the full-render path reads the registry, where a
   * filtered-out option stays registered and has to be dropped by hand.
   */
  private readonly selectAllTargets = computed<readonly unknown[]>(() => {
    if (!this.selectAll() || !this.isMulti()) return [];
    if (this.virtualActive()) return this.filteredDynamicOptions().map(item => this.valueOf(item));
    return this.orderedRegistry()
      .filter(option => !option.disabled && !this.isOptionHidden(option))
      .map(option => option.value);
  });

  /** Whether the panel draws the select-all row: asked for, multi, and with something to select. */
  protected readonly showSelectAll = computed(() => this.selectAllTargets().length > 0);

  /** How many of the offered options are selected: every one, some, or none. */
  protected readonly selectAllState = computed<'all' | 'some' | 'none'>(() => {
    const targets = this.selectAllTargets();
    const selected = this.selectedSet();
    let count = 0;
    for (const value of targets) if (selected.has(value)) count++;
    if (count === 0) return 'none';
    return count === targets.length ? 'all' : 'some';
  });

  /** The row's `aria-checked`. */
  protected readonly selectAllChecked = computed(() => {
    const state = this.selectAllState();
    return state === 'all' ? 'true' : state === 'some' ? 'mixed' : 'false';
  });

  /**
   * `maxItems` is full of options the panel is not offering, so the row can
   * neither add one nor take one out.
   */
  protected readonly selectAllUnavailable = computed(() => this.selectAllState() === 'none' && this.atCapacity());

  /** Whether the keyboard cursor is on the select-all row. */
  protected readonly selectAllActive = computed(() => this.showSelectAll() && this.activeIndex() === SELECT_ALL_INDEX);

  /**
   * The select-all row. While an offered option can still be added it adds them,
   * in display order, up to `maxItems`; with nothing left to add it removes the
   * offered ones. Values the search is hiding stay as they are either way.
   */
  protected toggleSelectAll(): void {
    if (this.isReadonly() || this.isDisabled() || !this.showSelectAll()) return;
    const targets = this.selectAllTargets();
    const current = this.asArray(this.value());
    const selected = this.selectedSet();
    const missing = targets.filter(value => !selected.has(value));
    const cap = this.maxItems();
    const room = cap > 0 ? Math.max(0, cap - current.length) : missing.length;

    let next: readonly unknown[];
    if (missing.length > 0 && room > 0) {
      next = [...current, ...missing.slice(0, room)];
    } else {
      const offered = new Set(targets);
      next = current.filter(value => !offered.has(value));
      if (next.length === current.length) return;
    }
    this.commitValue(next as readonly V[]);
    this.touch.emit();
  }

  /** Search mode: is this option hidden by the current query? @internal */
  private isOptionHidden(option: WrSelectOptionRegistration): boolean {
    if (!this.isSearchable() || !this.clientFilter()) return false;
    const q = wrFoldSearchText(this.searchQuery().trim());
    if (!q) return false;
    return !searchLabelOf(option).includes(q);
  }

  protected readonly panelTpl = viewChild.required('panelTpl', { read: TemplateRef });

  /** The inline input inside a chip trigger — tag mode or a searchable multi. @internal */
  protected readonly tagInputEl = viewChild<ElementRef<HTMLInputElement>>('tagInput');

  /** Search-mode inline input. Present only when `mode="search"`. @internal */
  protected readonly searchInputEl = viewChild<ElementRef<HTMLInputElement>>('searchInput');

  /** The button trigger — every shape without a text field of its own. @internal */
  private readonly triggerEl = viewChild<ElementRef<HTMLButtonElement>>('trigger');

  /** Set for the length of a `focus()` call, so the field takes focus and nothing opens. @internal */
  private quietFocus = false;

  /**
   * Focus the control's tab stop — what Signal Forms calls to focus this
   * control: the search field, the chip field, or the trigger button, whichever
   * the current shape draws.
   *
   * The panel stays shut. A text field opens it when the USER arrives, since
   * they are about to type; a form focusing its first invalid field is pointing
   * at it, and a listbox over the rest of the form is not what that asked for.
   */
  focus(options?: FocusOptions): void {
    const field = this.searchInputEl() ?? this.tagInputEl();
    if (!field) {
      this.triggerEl()?.nativeElement.focus(options);
      return;
    }
    this.quietFocus = true;
    try {
      field.nativeElement.focus(options);
    } finally {
      this.quietFocus = false;
    }
  }

  protected focusTagInput(): void {
    this.tagInputEl()?.nativeElement.focus();
  }

  protected focusSearchInput(): void {
    this.searchInputEl()?.nativeElement.focus();
  }

  // Chip-trigger input dispatch. One inline input, two owners: tag mode
  // commits a draft into chips, a searchable multi filters the panel.

  protected onChipsInput(event: Event): void {
    if (this.hasChipSearch()) this.onSearchInput(event);
    else this.onTagInput(event);
  }

  protected onChipsKeydown(event: KeyboardEvent): void {
    if (this.imeOwnsKey(event)) return;
    if (this.hasChipSearch()) this.onSearchKey(event);
    else this.onTagKeydown(event);
  }

  /**
   * True when the key belongs to an open IME conversion — and, when it does,
   * stops the event on its way out.
   *
   * Not acting is not enough here. The panel closes on Escape from CDK's overlay
   * keyboard dispatcher, one listener on `<body>` in the bubble phase, so a
   * handler that merely returns still loses the panel: the Japanese user meant
   * to cancel a reading and lost the query with it. Stopping the event at the
   * field that owns the composition is the only place that reaches both.
   */
  private imeOwnsKey(event: KeyboardEvent): boolean {
    if (!wrIsComposing(event)) return false;
    event.stopPropagation();
    return true;
  }

  protected onChipsFocus(): void {
    // Tag mode has no panel to open.
    if (this.hasChipSearch()) this.onSearchFocus();
  }

  protected onChipsPaste(event: ClipboardEvent): void {
    // Splitting a paste into chips is tag-mode behaviour; a search query is
    // pasted as-is.
    if (!this.hasChipSearch()) this.onTagPaste(event);
  }

  protected onChipsBlur(): void {
    if (this.hasChipSearch()) this.touch.emit();
    else this.onTagBlur();
  }

  // Search-mode handlers

  protected onSearchInput(event: Event): void {
    if (this.isDisabled() || this.isReadonly()) return;
    const value = (event.target as HTMLInputElement).value;
    this.searchQuery.set(value);
    if (this.meetsMinChars()) {
      if (!this.isOpen()) {
        this.reseedOnAttach = 'first';
        this.openState.set(true);
      }
    } else if (this.isOpen()) {
      this.openState.set(false);
    }
    // A new filter invalidates every index, so re-seed the cursor onto the first
    // option that still matches. This must happen on BOTH paths: on the
    // projected-`<wr-option>` path the registry keeps filtered-out options (they
    // only self-hide via CSS), so a stale `activeIndex` would leave the cursor on
    // a row the user can no longer see — and Enter would select it.
    this.activeIndex.set(this.firstEnabled());
    if (this.virtualActive()) {
      this.scrollTop.set(0);
      this.vlistElement?.scrollTo({ top: 0 });
      return;
    }
    // The projected panel keeps whatever `scrollTop` the previous query left it
    // at, so the re-seeded cursor lands off screen unless it is scrolled to —
    // and this is the ONE cursor move that cannot be handled synchronously.
    // Filtered-out options only self-hide via CSS, applied on the next pass, so
    // a rect read on this line measures the panel as it was BEFORE the new query
    // removed rows above the cursor. `afterNextRender`, not `queueMicrotask`:
    // under zoneless CD the scheduler refreshes the view in a macrotask, and a
    // microtask queued from this handler runs before the DOM reflects the query
    // that caused it.
    afterNextRender(() => this.ensureVisible(this.activeIndex()), { injector: this.injector });
  }

  protected onSearchFocus(): void {
    if (this.isDisabled()) return;
    // Focus is tracked even while read-only — the field still takes it, and
    // `searchDisplay()` keys off it — but nothing opens. The same holds for a
    // focus that `focus()` asked for, which is the form's and not the user's.
    this.searchHasFocus.set(true);
    if (this.isReadonly() || this.quietFocus) return;
    if (!this.meetsMinChars()) return;
    if (!this.isOpen()) {
      this.seedActiveIndex();
      this.openState.set(true);
    }
  }

  protected onSearchBlur(): void {
    this.searchHasFocus.set(false);
    // A press on a row also takes focus from the field; the click that follows picks.
    if (this.freeText() && !this.pressInPanel) this.commitQuery();
    // Leaving the field is what makes a below-threshold query stale, so this is
    // where the panel-close reset would have run if it could have waited.
    if (!this.isOpen() && this.isSearchable()) this.searchQuery.set('');
    this.touch.emit();
  }

  /** A pointer is down inside the panel: until it lifts, a blur of the field is not a leave. */
  private pressInPanel = false;
  private pressEnd: AbortController | null = null;

  protected onPanelPointerDown(event: PointerEvent): void {
    this.endPanelPress();
    this.pressInPanel = true;
    const pressEnd = (this.pressEnd = new AbortController());
    const target = event.view ?? window;
    const options = { capture: true, signal: pressEnd.signal };
    target.addEventListener('pointerup', () => this.endPanelPress(), options);
    // A touch that becomes a scroll ends with `pointercancel` and never lifts.
    target.addEventListener('pointercancel', () => this.endPanelPress(), options);
  }

  /** The frame around the panel, there only while a header or footer is drawn. */
  private frameEl(): HTMLElement | null {
    return this.overlayRef?.overlayElement.querySelector<HTMLElement>('.wr-select-frame') ?? null;
  }

  /** The controls of the header and the footer Tab lands on, in Tab order. */
  private slotTabStops(): readonly HTMLElement[] {
    const frame = this.frameEl();
    if (!frame) return [];
    const controls = Array.from(
      frame.querySelectorAll<HTMLElement>(':scope > .wr-select-frame__header, :scope > .wr-select-frame__footer')
    ).flatMap(slot => wrGetFocusableElements(slot));
    return controls.filter(el => wrIsTabStop(el, controls));
  }

  /**
   * Tab inside a slot. The pane is the last thing in the document, so a Tab left
   * alone at either end walks out of the page: Shift+Tab off the first control
   * goes back to the trigger, and Tab off the last closes the panel and lands
   * there too, where the next Tab goes on through the page.
   */
  protected onFrameKey(event: KeyboardEvent): void {
    if (event.key !== 'Tab') return;
    const stops = this.slotTabStops();
    if (event.target !== (event.shiftKey ? stops[0] : stops.at(-1))) return;
    event.preventDefault();
    if (!event.shiftKey) this.openState.set(false);
    this.focus();
  }

  private endPanelPress(): void {
    this.pressInPanel = false;
    this.pressEnd?.abort();
    this.pressEnd = null;
  }

  /** `freeText`: a non-empty trimmed query becomes the value. */
  private commitQuery(): void {
    const q = this.searchQuery().trim();
    if (!q) return;
    // The query is the value here, so `V` is a string under `freeText`.
    this.commitValue(q as V);
    this.openState.set(false);
  }

  protected onSearchKey(event: KeyboardEvent): void {
    // Enter accepts an IME candidate, Escape cancels the reading, the arrows walk
    // the candidate list — none of it is the listbox's while a conversion is open.
    if (this.imeOwnsKey(event)) return;

    if (event.key === 'Enter' && this.retryOffered() && !this.freeText()) {
      event.preventDefault();
      this.retryLoad();
      return;
    }

    // freeText: Enter on an unmatched query commits the typed string
    // as the value. Skips when an active option is highlighted (the
    // normal Enter-selects behaviour wins).
    if (event.key === 'Enter' && this.freeText() && this.isOpen()) {
      const q = this.searchQuery().trim();
      const idx = this.activeIndex();
      const list = this.orderedRegistry();
      const hasActive = this.virtualActive()
        ? idx >= 0 && idx < this.filteredDynamicOptions().length
        : idx >= 0 && idx < list.length && !list[idx].disabled && !this.isOptionHidden(list[idx]);
      if (!hasActive && q) {
        event.preventDefault();
        this.commitQuery();
        this.touch.emit();
        return;
      }
    }
    // Space belongs to the text field, not to the listbox. The button trigger
    // uses it to pick the active option, but here swallowing it would make a
    // multi-word query ("dump trucks") impossible to type.
    if (event.key === ' ') return;

    // Home and End move the caret in a text field, as in the APG editable combobox.
    if (event.key === 'Home' || event.key === 'End') return;

    // Backspace on an empty query drops the last chip, matching tag mode. The
    // button-trigger path only does this while closed, and a chip-search input
    // keeps the panel open, so it never reaches that branch.
    if (event.key === 'Backspace' && this.hasChipSearch() && this.searchQuery() === '' && this.hasSelection()) {
      const chips = this.selectedChips();
      if (chips.length > 0) {
        event.preventDefault();
        this.removeChip(chips.length - 1, event);
        return;
      }
    }

    // The same key, for the searchable SINGLE: Backspace on an empty field is
    // its clear control. Every other mode could already undo a selection from
    // the keyboard — the chip modes above, the button trigger one chip per
    // Backspace — while here the × was the only way out, and it is a
    // `tabindex="-1"` span no key can reach. A function offered by pointer
    // alone is a WCAG 2.1.1 failure, not a missing convenience.
    //
    // Gated on `clearable()` because that input IS the clear control: a consumer
    // who turned the × off did not ask for a keyboard twin of it. Gated on the
    // FIELD being empty rather than on `searchQuery()`, which is not the same
    // question — under `[minChars]` a collapsed field shows the selected label
    // while the query is still '', and backspacing over that text has always
    // started a query rather than thrown the selection away.
    if (
      event.key === 'Backspace' &&
      !this.hasChipSearch() &&
      this.clearable() &&
      this.hasSelection() &&
      (event.target as HTMLInputElement | null)?.value === ''
    ) {
      event.preventDefault();
      this.clearAll(event);
      return;
    }

    // Otherwise route through the same keyboard plumbing as the button trigger.
    this.onTriggerKey(event);
  }

  /**
   * Whether the search field is showing the SELECTED VALUE rather than a query.
   * `searchDisplay` takes its text off this, and `searchLeading` the visual that
   * goes before it, so the two can never disagree about which of the two things
   * the field is holding.
   *
   * FOCUS as well as open, and that second term is the whole `[minChars]` story.
   * Backspacing under the threshold closes the panel, and falling back to the
   * selected label the moment `isOpen()` goes false rewrote the field out from
   * under someone who was still typing — "sma" -> "sm" showed an empty box.
   *
   * A NON-EMPTY query, though: picking an option clears it and leaves focus in
   * the field, and there the label is what belongs on screen.
   *
   * Only the search-shaped trigger reads it. A searchable MULTI binds its input
   * to `searchQuery()` directly and shows its selection as chips, which carry
   * their own leading visuals whatever the field holds.
   * @internal
   */
  protected readonly searchShowsValue = computed(() => {
    if (this.isOpen()) return false;
    return !(this.searchHasFocus() && this.searchQuery() !== '');
  });

  /**
   * Display text for the search input. Shows the selected option's
   * label when collapsed, or the live query while typing / panel open.
   * @internal
   */
  protected readonly searchDisplay = computed(() =>
    this.searchShowsValue() ? (this.selectedLabel() ?? '') : this.searchQuery()
  );

  /**
   * Whether the search field holds focus.
   *
   * Read by `searchDisplay`, so it has to be a signal — and it is also what
   * lets the panel-close effect tell "the user walked away" (reset the query)
   * from "the query dropped under `minChars` and they are still typing" (keep
   * it).
   */
  private readonly searchHasFocus = signal(false);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly overlay = inject(WR_OVERLAY);
  private readonly outsideClick = inject(WrOutsideClick);
  private readonly vcr = inject(ViewContainerRef);
  private readonly scrollStrategies = inject(ScrollStrategyOptions);
  private readonly destroyRef = inject(DestroyRef);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly injector = inject(Injector);
  /**
   * Ambient reading direction, for the open panel alone — nothing in this
   * component reads it directly. Optional so a bare `TestBed` needs no
   * provider; `Directionality` is root-provided anyway, and a missing one
   * simply reads as `ltr`.
   */
  private readonly dir = inject(Directionality, { optional: true });
  private overlayRef: OverlayRef | null = null;

  constructor() {
    if (typeof ngDevMode === 'undefined' || ngDevMode) wrCheckStyles('select');
    if (typeof ngDevMode === 'undefined' || ngDevMode) {
      const warned = new Set<string>();
      effect(() =>
        wrWarnObjectOptions(
          'wr-select',
          {
            options: this.options(),
            defaultDisplay: this.displayWith() === DEFAULT_DISPLAY,
            hasValueWith: this.valueWith() !== null,
            value: this.value(),
          },
          warned
        )
      );
    }
    // A component destroyed while the panel is open takes its overlay with it.
    // Without this the pane stays in the CDK container forever.
    this.destroyRef.onDestroy(() => {
      this.endPanelPress();
      this.closeOverlay(false);
      if (this.announceTimer !== null) clearTimeout(this.announceTimer);
    });

    effect(() => {
      const current = this.asArray(this.value());
      untracked(() => {
        const pick = this.askedPick();
        if (!pick) return;
        const { next } = pick;
        if (current.length !== next.length || current.some((value, i) => value !== next[i])) return;
        this.askedPick.set(null);
        this.sayPick(pick);
      });
    });

    effect(() => {
      const status = this.searchStatus();
      const open = this.isSearchable() && this.isOpen();
      untracked(() => this.announceStatus(status, open));
    });

    // Close the panel if the control goes read-only or disabled while it is up —
    // a panel whose every row now refuses the click is a trap, not a view.
    effect(() => {
      if (this.isDisabled() || this.isReadonly()) this.openState.set(false);
    });

    effect(() => {
      if (this.isOpen()) {
        this.openOverlay();
      } else {
        this.closeOverlay();
        // Reset the search query when the panel closes so a re-open doesn't
        // carry a stale filter — but NOT while the field still has focus.
        //
        // With `[minChars]`, backspacing under the threshold closes the panel
        // (`onSearchInput`), and `searchDisplay` falls back to the selected
        // label the moment `isOpen()` is false — so an unconditional reset here
        // erased what the user was still typing, mid-word. A query the user is
        // actively editing is not stale.
        if (this.isSearchable() && !this.searchHasFocus()) this.searchQuery.set('');
      }
    });

    // One debounced query stream feeds both the async loader and the public
    // `searchChange` output, so they fire on exactly the same cadence.
    // `debounce(() => timer(...))` rather than `debounceTime(this.debounceMs())`:
    // this runs in the constructor, where inputs aren't bound yet, so reading
    // the input eagerly would pin the delay to the default and ignore
    // `[debounceMs]` forever.
    // `skip(1)` sits BEFORE the debounce so it drops the mount-time replay of the
    // empty query and nothing else. Downstream of `debounce` it would instead
    // drop the first *settled* emission — and when a fast typist's first
    // keystrokes coalesce with that initial `''`, the dropped emission is their
    // query, not the replay.
    const debouncedQuery = toObservable(this.searchQuery).pipe(
      skip(1),
      debounce(() => timer(this.debounceMs()))
    );

    debouncedQuery.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(query => {
      if (this.isSearchable()) this.searchChange.emit(query);
    });

    // Async loader pipeline (searchable selects only). `switchMap` cancels
    // in-flight requests when a new keystroke arrives. A retry joins after the
    // debounce, with the query that failed.
    merge(
      debouncedQuery.pipe(map(query => ({ query, retry: false }))),
      this.retryRequests.pipe(map(() => ({ query: this.failedQuery() ?? this.searchQuery(), retry: true })))
    )
      .pipe(
        switchMap(({ query, retry }) => {
          const loader = this.loader();
          // No load to run: with no loader, or under `minChars`, a failure is moot.
          if (!loader || !this.isSearchable() || query.length < this.minChars()) {
            this.loaderLoading.set(false);
            this.retrying.set(false);
            this.failedQuery.set(null);
            return of<readonly T[]>([]);
          }
          // A retry keeps the failure on screen, with a loader, until it settles;
          // a new query takes it down at once.
          this.retrying.set(retry);
          if (!retry) this.failedQuery.set(null);
          // Whether this load answered at all, with a value or an error.
          let settled = false;
          // Whether the loader is done with this call: answered, failed or completed.
          let over = false;
          const controller = new AbortController();
          this.loaderLoading.set(true);
          // `defer` so the loader CALL is part of the inner observable too. Called
          // out here, a loader that throws SYNCHRONOUSLY throws from switchMap's
          // project function, which rxjs routes straight to the destination — past
          // the `catchError` below and past `finalize`, so the flag raised on the
          // line above would stay up for good.
          const source = defer((): Observable<readonly T[]> => {
            const result = loader(query, { signal: controller.signal });
            return isObservable(result) ? result : from(Promise.resolve(result));
          });
          return source.pipe(
            // A loader can hand back a long-lived observable (a store selector,
            // say) that emits and never completes — so the first value lowers the
            // flag. `finalize` still covers completion, errors and cancellation,
            // including a loader that completes without emitting.
            tap({
              next: () => {
                settled = true;
                over = true;
                this.loaderLoading.set(false);
                this.failedQuery.set(null);
                this.retrying.set(false);
              },
              complete: () => (over = true),
            }),
            // INSIDE the projection, which is the whole point: an error allowed to
            // reach the outer subscriber closes the subscription for good, and the
            // select then never calls the loader again for the life of the
            // component — silently, since nothing here has an error callback. Kept
            // inside, one failed request costs that query and nothing else. The
            // results go empty rather than stale, since rows for a query two
            // keystrokes old would read as an answer to the current one, and the
            // panel says the load failed instead of "no results".
            catchError((error: unknown) => {
              settled = true;
              over = true;
              this.failedQuery.set(query);
              this.loadErrorValue.set(error);
              this.retrying.set(false);
              return of<readonly T[]>([]);
            }),
            finalize(() => {
              // Torn down before the loader was done: a newer query, or destroy.
              if (!over) controller.abort();
              this.loaderLoading.set(false);
              this.retrying.set(false);
              // A retry that completed with nothing did not fail: "no results".
              if (retry && !settled) this.failedQuery.set(null);
            })
          );
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(items => this.loadedOptions.set(items));

    // Wire the virtual scroll listener + viewport/row measurement while the panel
    // is open and virtualized. Re-runs when the panel opens/closes or the virtual
    // list mounts/unmounts; the microtask defers the DOM read until the overlay
    // portal is attached. Browser-only — the panel never prerenders (overlay).
    effect(onCleanup => {
      if (!isPlatformBrowser(this.platformId)) return;
      if (!this.isOpen() || !this.virtualActive()) return;
      // The first slot to appear and the last to go re-create the viewport.
      this.headerSlot();
      this.footerSlot();
      let raf = 0;
      let ro: ResizeObserver | null = null;
      let el: HTMLElement | null = null;
      // The cleanup can run before the microtask: nothing would be attached yet to remove.
      let cancelled = false;
      const onScroll = (): void => {
        if (raf) return;
        raf = requestAnimationFrame(() => {
          raf = 0;
          if (!el) return;
          this.scrollTop.set(el.scrollTop);
          this.checkScrollEnd();
        });
      };
      queueMicrotask(() => {
        if (cancelled) return;
        el = this.vlistElement;
        if (!el) return;
        this.viewportPx.set(el.clientHeight);
        if (this.rowHeight() === 0) {
          const h = el.querySelector<HTMLElement>('.wr-option')?.offsetHeight ?? 0;
          if (h > 0) this.measuredRowPx.set(h);
        }
        // Re-seed the scroll with the now-measured row height + real viewport so
        // a deep pre-selected active row lands correctly on first open (the seed
        // before open used the fallback height). No-op when it's already in view.
        this.ensureVisible(this.activeIndex());
        // Sync the freshly-attached element to the retained signal — seeds the
        // scroll to the active option and avoids a blank panel on reopen.
        if (el.scrollTop !== this.scrollTop()) el.scrollTop = this.scrollTop();
        el.addEventListener('scroll', onScroll, { passive: true });
        if (typeof ResizeObserver !== 'undefined') {
          ro = new ResizeObserver(() => {
            if (el) this.viewportPx.set(el.clientHeight);
          });
          ro.observe(el);
        }
      });
      onCleanup(() => {
        cancelled = true;
        if (raf) cancelAnimationFrame(raf);
        if (el) el.removeEventListener('scroll', onScroll);
        ro?.disconnect();
      });
    });

    // Read after every render: a list that does not fill its panel never scrolls.
    afterEveryRender({ read: () => this.watchScrollEnd() });
  }

  private scrollEndTarget: HTMLElement | null = null;

  /** The list `scrollEnd` last fired for: its size and first option. */
  private scrollEndSeen = '';

  private watchScrollEnd(): void {
    const el = this.isOpen() ? (this.virtualActive() ? this.vlistElement : this.panelElement) : null;
    if (el !== this.scrollEndTarget) {
      this.scrollEndTarget?.removeEventListener('scroll', this.checkScrollEnd);
      // The virtual list has its own scroll listener, which checks too.
      if (!this.virtualActive()) el?.addEventListener('scroll', this.checkScrollEnd, { passive: true });
      this.scrollEndTarget = el;
    }
    if (el) this.checkScrollEnd();
    else this.scrollEndSeen = '';
  }

  private readonly checkScrollEnd = (): void => {
    const el = this.scrollEndTarget;
    if (!el || this.isLoading() || this.loadFailed()) return;
    if (el.scrollHeight - el.scrollTop - el.clientHeight > SCROLL_END_PX) return;
    const count = this.visibleCount();
    if (count === 0) return;
    const first = this.virtualActive()
      ? this.displayWith()(this.filteredDynamicOptions()[0])
      : el.querySelector('.wr-option:not(.wr-option--hidden)')?.textContent?.trim();
    const seen = `${count}\n${first}`;
    if (seen === this.scrollEndSeen) return;
    this.scrollEndSeen = seen;
    this.scrollEnd.emit();
  };

  // WrSelectContext

  private readonly selectedSet = computed(() => new Set(this.asArray(this.value())));

  isSelected(value: unknown): boolean {
    if (this.isMulti()) return this.selectedSet().has(value);
    return this.value() === value;
  }

  /** Runs the loader again for the query that failed, unless a retry is already in flight. @internal */
  private retryLoad(): void {
    if (this.retrying()) return;
    if (!this.loader()) {
      this.searchRetry.emit();
      return;
    }
    this.retryRequests.next();
  }

  /** The retry button runs the load only while it is on offer. @internal */
  protected onLoadErrorClick(): void {
    if (this.retryOffered()) this.retryLoad();
  }

  /**
   * The one place a user edit reaches `value`. Controlled, it asks instead of
   * writing. `select-controlled.spec.ts` holds that no other line writes the model.
   */
  private commitValue(next: V | readonly V[] | null): void {
    if (this.controlled()) this.valueRequest.emit(next);
    else this.value.set(next);
  }

  selectOption(value: unknown): void {
    // The panel cannot open while read-only, but `selectOption` is reachable
    // from `WrSelectContext` — a projected `<wr-option>` calls it directly — so
    // the guard belongs on the write, not only on the way in.
    if (this.isReadonly()) return;
    if (this.isMulti()) {
      const current = this.asArray(this.value());
      const idx = current.indexOf(value);
      let next: readonly unknown[];
      if (idx >= 0) {
        next = [...current.slice(0, idx), ...current.slice(idx + 1)];
      } else {
        const cap = this.maxItems();
        if (cap > 0 && current.length >= cap) return;
        next = [...current, value];
      }
      const label = idx >= 0 ? (this.selectedChips()[idx]?.label ?? String(value)) : null;
      this.commitValue(next as readonly V[]);
      this.announcePick({ value, label, next });
      this.touch.emit();
      // Keep the panel open in multi mode so the user can keep picking.
      return;
    }
    this.commitValue(value as V);
    this.touch.emit();
    // A committed choice replaces the query, focus or no focus: the field goes
    // back to showing the selected label. The close-effect below deliberately
    // will not do it while the field is focused, which is right for a panel
    // that closed under `minChars` and wrong for one that closed on a pick.
    this.searchQuery.set('');
    this.openState.set(false);
  }

  /**
   * Adds a `<wr-option>` to the registry and returns its unregister function.
   * Public only because `WrSelectContext` requires it: the one caller is the
   * option itself, through `WR_SELECT`, which is why `WrSelectOptionRegistration`
   * is not exported from `ngwr/select`. @internal
   */
  registerOption(reg: WrSelectOptionRegistration): () => void {
    this.registrations.set(reg.id, reg);
    if (!this.orderStale) {
      const last = this.ordered.at(-1);
      const order = last ? byDocumentPosition(last, reg) : -1;
      if (order < 0 || (order === 0 && this.orderIsCreation)) this.ordered.push(reg);
      else this.orderStale = true;
    }
    this.registryVersion.update(n => n + 1);
    return () => {
      this.registrations.delete(reg.id);
      this.orderStale = true;
      this.registryVersion.update(n => n + 1);
    };
  }

  /**
   * Replaces a registered option in its slot, so a change of value or disabled
   * does not move it in the keyboard order. @internal
   */
  updateOption(reg: WrSelectOptionRegistration): void {
    const previous = this.registrations.get(reg.id);
    if (!previous) return;
    this.registrations.set(reg.id, reg);
    if (!this.orderStale) {
      const slot = this.ordered.indexOf(previous);
      if (slot < 0) this.orderStale = true;
      else this.ordered[slot] = reg;
    }
    this.registryVersion.update(n => n + 1);
  }

  // Chip handlers (multi + tag)

  /**
   * Remove one selection (chip × button) BY POSITION. Works for multi and tag
   * modes.
   *
   * Positional, not by value: under `allowDuplicates` two chips carry the same
   * string, and a filter on equality deleted every copy at once — one click on
   * the second "red" took both reds with it. `visibleChips()` slices the HEAD
   * of `selectedChips()`, which maps the value array one for one, so the
   * `$index` a chip was rendered with indexes the value array directly. The
   * multi-mode toggle in `selectOption` was already positional.
   */
  protected removeChip(index: number, event: Event): void {
    event.stopPropagation();
    if (this.isDisabled() || this.isReadonly() || !this.hasChips()) return;
    const current = this.asArray(this.value());
    if (index < 0 || index >= current.length) return;
    const chip = this.selectedChips()[index];
    const next = [...current.slice(0, index), ...current.slice(index + 1)];
    this.commitValue(next as readonly V[]);
    this.announcePick({ value: chip.value, label: chip.label, next });
    this.touch.emit();
  }

  /** Clear every selection (× button). Multi/tag → empty array; search → null. */
  protected clearAll(event: Event): void {
    event.stopPropagation();
    if (this.isDisabled() || this.isReadonly()) return;
    if (this.hasChips()) {
      this.commitValue([]);
      // `isSearchTrigger()`, not `isSearch()` — a searchable single renders the
      // same × and would otherwise fall through to the no-op below.
    } else if (this.isSearchTrigger()) {
      this.commitValue(null);
      this.searchQuery.set('');
    } else {
      return;
    }
    this.touch.emit();
  }

  // Tag-mode draft handlers

  /** Capacity check used by tag mode to refuse the next add. */
  protected readonly atCapacity = computed(() => {
    const cap = this.maxItems();
    return cap > 0 && this.asArray(this.value()).length >= cap;
  });

  /**
   * Whether a multi select already holds `maxItems`, so an option it does not
   * hold cannot be added. The options read it to say so: they used to look and
   * announce as choosable and then ignore the click or Enter in silence.
   * @internal
   */
  readonly atMaxItems = computed(() => this.isMulti() && this.atCapacity());

  protected onTagInput(event: Event): void {
    if (this.isDisabled() || this.isReadonly()) return;
    const field = event.target as HTMLInputElement;
    // Android keyboards name no key on `keydown`, so a typed separator is found in the
    // text. Only single characters: `Enter` or `Tab` name keys, not text.
    // Counted against the draft: text kept after a refusal holds separators already.
    const chars = this.separators().filter(s => s.length === 1);
    const count = (text: string): number => Array.from(text).filter(c => chars.includes(c)).length;
    const split = this.separatorPattern(chars);
    if (split && !(event as InputEvent).isComposing && count(field.value) > count(this.draft())) {
      const parts = field.value.split(split);
      const tail = parts.pop() ?? '';
      // Written by hand: the binding skips a draft equal to the one it wrote last.
      field.value = tail;
      this.draft.set(tail);
      const refused = this.addTags(parts);
      if (this.keepRejected() && refused.length > 0) this.keepDraft([...refused, tail]);
      return;
    }
    this.draft.set(field.value);
  }

  protected onTagKeydown(event: KeyboardEvent): void {
    if (this.isDisabled() || this.isReadonly()) return;
    const seps = this.separators();

    if (seps.includes(event.key)) {
      event.preventDefault();
      this.commitDraft();
      return;
    }

    if (event.key === 'Backspace' && this.draft() === '') {
      const chips = this.selectedChips();
      if (chips.length > 0) {
        event.preventDefault();
        this.removeChip(chips.length - 1, event);
      }
    }
  }

  protected onTagPaste(event: ClipboardEvent): void {
    if (this.isDisabled() || this.isReadonly()) return;
    const text = event.clipboardData?.getData('text') ?? '';
    if (!text) return;

    const split = this.separatorPattern(
      this.separators().filter(s => s !== 'Enter'),
      '\\n'
    );
    if (!split) return;
    // One piece pasted into a draft is part of it, not a tag of its own.
    if (this.draft() && text.split(split).length === 1) return;

    event.preventDefault();
    const draft = this.draft();
    const refused = this.addTags(text.split(split));
    if (this.keepRejected() && refused.length > 0) this.keepDraft([draft, ...refused]);
  }

  /** Put refused pieces back in the field, written by hand as in {@link onTagInput}. */
  private keepDraft(pieces: readonly string[]): void {
    const separator = this.separators().find(s => s.length === 1) ?? '';
    const text = pieces
      .map(piece => piece.trim())
      .filter(Boolean)
      .join(`${separator} `);
    const field = this.tagInputEl()?.nativeElement;
    if (field) field.value = text;
    this.draft.set(text);
  }

  /** A run of any of `seps`, or of `also`; `null` with no separator to split on. */
  private separatorPattern(seps: readonly string[], also = ''): RegExp | null {
    if (seps.length === 0) return null;
    // `-` has to be escaped too, and it is the one that bites: unescaped it
    // OPENS A RANGE inside the class. `[',', '-']` compiled to `/[,-\n]+/` —
    // "Range out of order", a SyntaxError thrown after `preventDefault()`, so
    // the paste was dropped whole; `[',', '-', ';']` compiled without
    // complaint to a `,`–`;` range that swallowed every digit, shredding
    // `2024-01-02` into nothing. A lone `-` only worked because it landed
    // first in the class, where it is literal — position-dependent luck.
    const escaped = seps.map(s => s.replace(/[-.*+?^${}()|[\]\\]/g, '\\$&')).join('');
    return new RegExp(`[${escaped}${also}]+`);
  }

  protected onTagBlur(): void {
    if (this.draft().trim()) this.commitDraft();
    this.touch.emit();
  }

  private commitDraft(): void {
    const v = this.draft().trim();
    this.draft.set('');
    if (!v) return;
    if (!this.keepRejected()) {
      this.addTags([v]);
      return;
    }
    // Text kept from a paste holds several pieces; each is a tag of its own.
    const split = this.separatorPattern(this.separators().filter(s => s.length === 1));
    const refused = this.addTags(split ? v.split(split) : [v]);
    if (refused.length > 0) this.keepDraft(refused);
  }

  /**
   * Checks each part against the list plus the parts already taken, then commits
   * once. Returns what `validate` refused.
   */
  private addTags(parts: readonly string[]): readonly string[] {
    const refused: string[] = [];
    if (!this.isTag()) return refused;
    const cap = this.maxItems();
    const validator = this.validate();
    const list = this.asArray(this.value()).map(String);
    let added = 0;

    for (const raw of parts) {
      if (cap > 0 && list.length >= cap) break;
      const value = raw.trim();
      if (!value) continue;
      if (!this.allowDuplicates() && list.includes(value)) continue;
      if (validator && !validator(value, list)) {
        refused.push(value);
        continue;
      }
      list.push(value);
      added++;
    }

    if (added > 0) {
      this.commitValue(list as unknown as readonly V[]);
      if (added === 1) this.announcePick({ value: list[list.length - 1], label: null, next: list });
      this.touch.emit();
    }
    for (const value of refused) this.tagRejected.emit(value);
    return refused;
  }

  /**
   * Open the panel, as the trigger does. Refused while disabled or read-only, in
   * `tag` mode, which has no panel, and below `minChars`.
   */
  open(): void {
    if (this.isDisabled() || this.isReadonly() || this.isTag() || this.isOpen() || !this.meetsMinChars()) return;
    this.seedActiveIndex();
    this.openState.set(true);
  }

  /** Close the panel. */
  close(): void {
    this.openState.set(false);
  }

  // Template handlers

  protected onTriggerClick(): void {
    if (this.isDisabled() || this.isReadonly()) return;
    // Tag mode has no panel — clicks should land on the inline input,
    // not toggle an overlay that's never created.
    if (this.isTag()) return;
    this.openState.update(v => !v);
  }

  protected onTriggerKey(event: KeyboardEvent): void {
    if (this.isDisabled() || this.isReadonly()) return;

    // Only the button trigger gets here with a letter: a search field keeps its
    // own typing, and Space joins a run only once one has started.
    if (this.typeahead.type(event)) {
      event.preventDefault();
      if (this.isOpen()) {
        this.applyTypeahead();
      } else {
        // A letter on the closed trigger opens the list on its match, as the
        // select-only combobox pattern has it. Nothing is committed.
        this.typeaheadPending = true;
        this.seedActiveIndex();
        this.openState.set(true);
      }
      return;
    }

    if (!this.isOpen()) {
      if (event.key === 'Enter' || event.key === ' ' || event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        this.seedActiveIndex();
        this.openState.set(true);
        return;
      }
      // Multi mode: Backspace on closed trigger removes last chip. Tag
      // mode has its own input handler — never reaches this branch. A
      // searchable multi does, so only claim Backspace once its query is empty
      // — otherwise it would eat a chip and a character at once.
      if (
        event.key === 'Backspace' &&
        this.isMulti() &&
        this.hasSelection() &&
        (!this.hasChipSearch() || this.searchQuery() === '')
      ) {
        event.preventDefault();
        const chips = this.selectedChips();
        if (chips.length > 0) this.removeChip(chips.length - 1, event);
      }
      return;
    }

    // Open — navigation/selection.
    switch (event.key) {
      case 'Tab':
        // Let focus leave naturally — no `preventDefault` — but do not let the panel
        // outlive it. Nothing closed on Tab, so the listbox stayed on screen with a
        // live `aria-activedescendant` while the combobox no longer had focus: it can
        // cover the control that just took it (WCAG 2.4.11), and it keeps tracking a
        // trigger nobody is on, so a click aimed at what is underneath lands on an
        // option and commits into a select the user had already left. `wr-dropdown`
        // and `wr-context-menu` close on Tab for the same reason.
        //
        // Closing does NOT commit the active option. The cursor is SEEDED on open, so
        // tabbing straight through would select a row the user never looked at — and
        // in multi / search / freeText modes there is no single "the option" to take.
        //
        // A header or footer control is the one place Tab goes instead, or it would
        // be a pointer-only function. Not under `freeText`, where leaving the field
        // commits the query and closes.
        if (!event.shiftKey && !this.freeText()) {
          const stop = this.slotTabStops()[0];
          if (stop) {
            event.preventDefault();
            stop.focus();
            break;
          }
        }
        this.openState.set(false);
        break;
      case 'ArrowDown':
        event.preventDefault();
        this.moveActive(1);
        break;
      case 'ArrowUp':
        event.preventDefault();
        this.moveActive(-1);
        break;
      case 'Home':
        event.preventDefault();
        // The select-all row is the first row of the panel.
        this.activeIndex.set(this.showSelectAll() ? SELECT_ALL_INDEX : this.firstEnabled());
        this.ensureVisible(this.activeIndex());
        break;
      case 'End':
        event.preventDefault();
        this.activeIndex.set(this.lastEnabled());
        this.ensureVisible(this.activeIndex());
        break;
      case 'Enter':
      case ' ': {
        event.preventDefault();
        if (this.selectAllActive()) {
          this.toggleSelectAll();
          break;
        }
        const idx = this.activeIndex();
        if (this.virtualActive()) {
          // Virtual rows aren't in the DOM to click — select the value directly.
          const list = this.filteredDynamicOptions();
          if (idx >= 0 && idx < list.length) this.selectOption(this.valueOf(list[idx]));
          break;
        }
        const list = this.orderedRegistry();
        // Filtered-out options stay registered (they only self-hide via CSS), so
        // the hidden check is load-bearing: without it Enter can commit a row
        // that is not on screen.
        if (idx >= 0 && idx < list.length && !list[idx].disabled && !this.isOptionHidden(list[idx])) {
          const id = list[idx].id;
          const el = this.overlayRef?.overlayElement.querySelector<HTMLElement>(`#${CSS.escape(id)}`);
          el?.click();
        }
        break;
      }
      default:
        break;
    }
  }

  /**
   * A seed was taken before the panel attached. The panel's own `[options]` rows
   * register as the portal attaches, and projected ones can only be put in DOM
   * order then, so a seed is redone over the list as rendered: `selected` as
   * `seedActiveIndex` takes it, `first` as a query does. A click-open seeds
   * nothing and stays cursor-less.
   */
  private reseedOnAttach: 'selected' | 'first' | null = null;

  private seedActiveIndex(): void {
    this.reseedOnAttach = 'selected';
    if (this.virtualActive()) {
      const list = this.filteredDynamicOptions();
      const idx = list.findIndex(it => this.isSelected(this.valueOf(it)));
      this.activeIndex.set(idx >= 0 ? idx : this.firstEnabled());
      this.ensureVisible(this.activeIndex());
      return;
    }
    const list = this.orderedRegistry();
    let selectedIdx = -1;
    if (this.isMulti()) {
      const arr = this.asArray(this.value());
      if (arr.length > 0) selectedIdx = list.findIndex(o => o.value === arr[0]);
    } else {
      selectedIdx = list.findIndex(o => o.value === this.value());
    }
    this.activeIndex.set(selectedIdx >= 0 ? selectedIdx : this.firstEnabled());
  }

  private readonly liveLocale = inject(WR_LIVE_LOCALE, { optional: true });
  private readonly typeahead = wrTypeahead({ locale: () => this.liveLocale?.() });
  /** A letter opened the panel: the match is found once its rows are there. */
  private typeaheadPending = false;

  /** Move the cursor to the option the typed letters point at. */
  private applyTypeahead(): void {
    const items: readonly (string | WrTypeaheadItem)[] = this.virtualActive()
      ? this.filteredDynamicOptions().map(item => this.displayWith()(item))
      : this.orderedRegistry().map(o => ({ label: o.label(), disabled: o.disabled || this.isOptionHidden(o) }));
    const index = this.typeahead.find(items, this.activeIndex());
    if (index < 0) return;
    this.activeIndex.set(index);
    this.ensureVisible(index);
  }

  private moveActive(delta: number): void {
    // The select-all row sits between the last option and the first: the arrows
    // wrap through it, so it is one more stop on the same loop.
    if (this.showSelectAll()) {
      const current = this.activeIndex();
      if (current === SELECT_ALL_INDEX) {
        const landing = delta > 0 ? this.firstEnabled() : this.lastEnabled();
        if (landing >= 0) {
          this.activeIndex.set(landing);
          this.ensureVisible(landing);
        }
        return;
      }
      const edge = delta > 0 ? this.lastEnabled() : this.firstEnabled();
      if (current === edge || (current < 0 && delta > 0)) {
        this.activeIndex.set(SELECT_ALL_INDEX);
        return;
      }
    }

    // Virtual rows are never disabled or hidden (the list is already filtered),
    // so navigation is a plain wrap plus a scroll-into-view.
    if (this.virtualActive()) {
      const len = this.filteredDynamicOptions().length;
      if (len === 0) return;
      const i = (this.activeIndex() + delta + len) % len;
      this.activeIndex.set(i);
      this.ensureVisible(i);
      return;
    }
    const list = this.orderedRegistry();
    if (list.length === 0) return;
    let i = this.activeIndex();
    let attempts = list.length;
    while (attempts-- > 0) {
      i = (i + delta + list.length) % list.length;
      const o = list[i];
      if (!o.disabled && !this.isOptionHidden(o)) {
        this.activeIndex.set(i);
        this.ensureVisible(i);
        return;
      }
    }
  }

  /**
   * Both scan `orderedRegistry`, and that is not interchangeable with
   * creation order.
   *
   * They RETURN an index, and every reader of `activeIndex` — `activeOptionId`,
   * `moveActive`, `seedActiveIndex`, the Enter branch of `onTriggerKey` —
   * resolves it against DOM order. Scanning creation order here produced an
   * index into the other list: with projected `<wr-option>` children next to
   * `[options]` rows the two differ, so opening or searching left the cursor on
   * a row the user was not looking at, and Enter committed whatever happened to
   * sit at that position in DOM order — a filter-hidden option, which commits
   * nothing at all.
   */
  private firstEnabled(): number {
    if (this.virtualActive()) return this.filteredDynamicOptions().length > 0 ? 0 : -1;
    return this.orderedRegistry().findIndex(o => !o.disabled && !this.isOptionHidden(o));
  }

  private lastEnabled(): number {
    if (this.virtualActive()) return this.filteredDynamicOptions().length - 1;
    const list = this.orderedRegistry();
    let found = -1;
    list.forEach((o, i) => {
      if (!o.disabled && !this.isOptionHidden(o)) found = i;
    });
    return found;
  }

  /** Coerce the multi-mode value into an array (tolerates a scalar or null write). */
  private asArray(value: unknown): readonly unknown[] {
    if (Array.isArray(value)) return value as readonly unknown[];
    if (value == null) return [];
    return [value];
  }

  // Overlay

  private openOverlay(): void {
    if (this.overlayRef) return;

    const positionStrategy = this.overlay
      .position()
      .flexibleConnectedTo(this.host)
      .withPositions(this.panelPositions())
      .withPush(true);

    this.overlayRef = this.overlay.create({
      positionStrategy,
      scrollStrategy: this.scrollStrategies.reposition(),
      // Floor the panel at the trigger width (it can still grow for long
      // options) instead of pinning it. The panel fills this via `width: 100%`,
      // so the flex overlay pane has no transparent gutter beside a
      // content-narrow panel — that gutter would otherwise sit "inside" the
      // overlay and swallow outside-clicks, leaving the panel open. Mirrors how
      // mat-select sizes its overlay.
      minWidth: this.host.nativeElement.getBoundingClientRect().width,
      panelClass: wrToClassList('wr-select-overlay', this.panelClass()),
    });

    // The CDK captured a direction STRING when this ref was created and never
    // looks again, so a flip while the list is open leaves the options
    // mirroring the wrong way.
    wrFollowDirection(this.overlayRef, this.dir, this.injector);

    const portal = new TemplatePortal(this.panelTpl(), this.vcr);
    this.overlayRef.attach(portal);
    this.orderStale = true;
    this.panelAttached.update(n => n + 1);
    if (!this.virtualActive()) {
      if (this.reseedOnAttach === 'selected') this.seedActiveIndex();
      else if (this.reseedOnAttach === 'first') this.activeIndex.set(this.firstEnabled());
    }
    this.reseedOnAttach = null;
    if (this.typeaheadPending) {
      this.typeaheadPending = false;
      // The panel's own `[options]` rows have no label until they have rendered.
      if (this.virtualActive()) this.applyTypeahead();
      else afterNextRender(() => this.applyTypeahead(), { injector: this.injector });
    }

    // Seed the projected panel's scroll onto the cursor the same way the virtual
    // one is seeded from its own effect: opening a select whose selected option
    // is the 200th shows the cursor, not the top of the list. The virtual path
    // stays on its effect, which has to wait to MEASURE a row height this one
    // never needs.
    //
    // Twice, and both are needed. Synchronously, because `attachTemplatePortal`
    // appends the rows and calls `detectChanges()` before returning, and
    // `activeIndex` was seeded before `isOpen()` flipped, so the row is in the DOM
    // and a panel of plain options lands on the cursor from the first frame.
    // Again after the next render, because that `detectChanges()` refreshes the
    // PORTAL's view and not the options: a projected `<wr-option>` belongs to the
    // consumer's view, so whatever it draws only while the panel is open — its
    // `wrOptionLeading` visual — lands a pass later and makes every row above the
    // cursor taller than it was measured. Measured with 38px avatar rows, the
    // cursor on the last of six sat 9px under the fold of a 90px panel, and the
    // error grows with each row above it. The second call is a no-op for a panel
    // whose rows did not move.
    if (!this.virtualActive()) {
      this.ensureVisible(this.activeIndex());
      afterNextRender(() => this.ensureVisible(this.activeIndex()), { injector: this.injector });
    }

    this.outsideClick
      .outsidePointerEvents(this.overlayRef)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(event => {
        if (this.host.nativeElement.contains(event.target as Node)) return;
        this.openState.set(false);
      });

    this.overlayRef
      .keydownEvents()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(event => {
        // A slot may hold a field of the app's own, with a conversion open in it.
        if (event.key === 'Escape' && !this.imeOwnsKey(event)) {
          event.preventDefault();
          this.openState.set(false);
        }
      });

    this.opened.emit();
  }

  /** The preferred side first, the other as the fallback. Start-aligned either way. */
  private panelPositions(): ConnectedPosition[] {
    const below: ConnectedPosition = { originX: 'start', originY: 'bottom', overlayX: 'start', overlayY: 'top' };
    const above: ConnectedPosition = { originX: 'start', originY: 'top', overlayX: 'start', overlayY: 'bottom' };
    return this.position() === 'top' ? [above, below] : [below, above];
  }

  /** `notify: false` is the destroy path: an output cannot emit from a destroyed view. */
  private closeOverlay(notify = true): void {
    if (!this.overlayRef) return;
    // A slot control that holds focus goes with the pane, and focus with it.
    const focusInSlot = this.frameEl()?.contains(this.host.nativeElement.ownerDocument.activeElement) ?? false;
    this.overlayRef.dispose();
    this.overlayRef = null;
    if (notify) {
      if (focusInSlot) this.focus();
      this.closed.emit();
    }
  }
}
