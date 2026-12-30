/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { InputModalityDetector } from '@angular/cdk/a11y';
import { Directionality } from '@angular/cdk/bidi';
import { coerceBooleanProperty, coerceNumberProperty } from '@angular/cdk/coercion';
import {
  CdkDrag,
  type CdkDragDrop,
  type CdkDragMove,
  type CdkDragSortEvent,
  type CdkDragStart,
  CdkDropList,
  moveItemInArray,
} from '@angular/cdk/drag-drop';
import { CdkScrollable } from '@angular/cdk/scrolling';
import { DOCUMENT, NgTemplateOutlet, isPlatformBrowser } from '@angular/common';
import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  PLATFORM_ID,
  TemplateRef,
  ViewEncapsulation,
  type WritableSignal,
  computed,
  contentChild,
  contentChildren,
  effect,
  inject,
  input,
  isDevMode,
  linkedSignal,
  model,
  output,
  signal,
  untracked,
  viewChild,
  viewChildren,
} from '@angular/core';

import { WrButton } from 'ngwr/button';
import { WrCheckbox } from 'ngwr/checkbox';
import { useI18nFormatter, useI18nText } from 'ngwr/i18n';
import { WrIcon } from 'ngwr/icon';
import { WrPagination, type WrPaginationSize } from 'ngwr/pagination';
import { WrPopover } from 'ngwr/popover';
import { WrSpinner } from 'ngwr/spinner';
import {
  WR_KEYS,
  wrToClassList,
  wrCheckStyles,
  wrDecimal,
  wrDecimalAdd,
  wrDecimalCompare,
  wrDecimalDivide,
  wrDownloadBlob,
  wrFoldSearchText,
  wrIsComposing,
  wrIsPrintableKey,
  wrWatchDragCancel,
  wrStatusText,
  wrRestoreFocus,
} from 'ngwr/utils';

import { WrTableCell } from './table-cell';
import { WrTableColumnChooser } from './table-column-chooser';
import { WrTableColumnFilter } from './table-column-filter';
import { WrTableEditCell } from './table-edit-cell';
import { WrTableExpand } from './table-expand';
import { WrTableFilter, markFilterSelectionChanged } from './table-filter';
import { WrTableGroupHeader } from './table-group-header';
import { plainSearchText } from './table-search';
import { WrTableSelectionBar } from './table-selection-bar';
import { WrTableSort } from './table-sort';
import { WR_TABLE_ROUTING } from './tokens';
import type {
  WrTableCellContext,
  WrTableCellEdit,
  WrTableChooserColumn,
  WrTableColumn,
  WrTableColumns,
  WrTableCsvOptions,
  WrTableEditCellContext,
  WrTableEditable,
  WrTableExpandContext,
  WrTableFilterChange,
  WrTableFilterItem,
  WrTableGroupContext,
  WrTableLayout,
  WrTableLoadingMode,
  WrTableRow,
  WrTableRowClass,
  WrTableRowClick,
  WrTableRowLink,
  WrTableSelectionContext,
  WrTableSize,
  WrTableSortState,
  WrTableSortDirection,
  WrTableState,
  WrTableSummary,
  WrTableSummaryContext,
  WrTableTruncate,
} from './types';

/** Sentinel value for the single synthetic bucket used when grouping is off. */
const WR_TABLE_UNGROUPED = Symbol('wr-table-ungrouped');

/** One `<tbody>` row descriptor. Not exported — same precedent as the tree's flat node. */
type RenderRow =
  | { readonly kind: 'group'; readonly id: string; readonly track: unknown; readonly group: WrTableGroupContext }
  | {
      readonly kind: 'row';
      /** Its place in the body, which the DOM ids are made of. */
      readonly id: string;
      /** What keeps its DOM: the place, or under `rowKey` the record. */
      readonly track: unknown;
      readonly row: Record<string, unknown>;
      /** 0 for a flat table and for every root; +1 per level in tree mode. */
      readonly depth: number;
      /** Whether this row owns a child array — drives the toggle vs the spacer. */
      readonly parent: boolean;
      /** Open state, `null` for a leaf (so `aria-expanded` is omitted entirely). */
      readonly open: boolean | null;
      /** 1-based position among its siblings, for `aria-posinset`. */
      readonly posinset: number;
      /** Sibling count, for `aria-setsize`. */
      readonly setsize: number;
    }
  | {
      readonly kind: 'group-foot';
      readonly id: string;
      readonly track: unknown;
      readonly summaries: ReadonlyMap<string, unknown>;
    };

/** A cell of the group row: a group over its columns, or a blank over columns with none. */
interface HeadGroup {
  /** Key of its first column. */
  readonly key: string;
  readonly label: string | null;
  readonly pin: 'left' | 'right' | null;
  readonly span: number;
  /** Positions of its columns among the shown ones, for its `<colgroup>`. */
  readonly cols: readonly number[];
  readonly edgeLeft: boolean;
  readonly edgeRight: boolean;
  /** Sticky offsets of a pinned cell: its first column's start, its last column's end. */
  readonly start: number | null;
  readonly end: number | null;
}

/**
 * A display column with everything its cells draw from the column alone, so a
 * cell binding reads a property instead of calling a method on every pass.
 */
interface CellColumn<T extends WrTableRow> {
  readonly key: string;
  readonly column: WrTableColumn<T>;
  readonly thClass: string;
  readonly tdClass: string;
  readonly footClass: string;
  readonly pinned: boolean;
  readonly pinLeft: boolean;
  readonly pinRight: boolean;
  /** The inner-edge pinned column of its side, which carries the shadow. */
  readonly edgeLeft: boolean;
  readonly edgeRight: boolean;
  /** Sticky `inset-inline-start` / `-end` offsets in px, `null` off the pinned set. */
  readonly start: number | null;
  readonly end: number | null;
  /** The `width` a truncated column's cells are capped at. */
  readonly maxWidth: number | null;
  /** Whether its template renders inside `.wr-table__actions`. */
  readonly actions: boolean;
  /** Whether its cell names the row (see `labelColumnKey`). */
  readonly label: boolean;
  /** Whether its cell holds the row's link (see `linkColumnKey`). */
  readonly link: boolean;
  /** Whether its cell carries the tree indent and toggle. */
  readonly tree: boolean;
  readonly template: TemplateRef<WrTableCellContext> | undefined;
  /** The column's editor, `undefined` without one and under `editable: false`. */
  readonly editTemplate: TemplateRef<WrTableEditCellContext> | undefined;
  /** The context each row's cell template gets, kept so a pass hands the outlet the same object. */
  readonly contexts: WeakMap<Record<string, unknown>, WrTableCellContext>;
}

/** `$implicit` is read through, so a row edited in place still shows its current value. */
class CellContext implements WrTableCellContext {
  readonly item: Record<string, unknown>;
  readonly column: WrTableCellContext['column'];
  private readonly key: string;

  constructor(item: Record<string, unknown>, column: WrTableCellContext['column'], key: string) {
    this.item = item;
    this.column = column;
    this.key = key;
  }

  get $implicit(): unknown {
    return this.item[this.key];
  }
}

/** One cell edit in flight. */
interface CellEdit {
  /** The edited record, which under `rowKey` new data replaces. */
  readonly row: WritableSignal<Record<string, unknown>>;
  /** The `track` of its row. */
  readonly track: unknown;
  readonly key: string;
  readonly td: HTMLElement;
  readonly previous: unknown;
  readonly pending: WritableSignal<unknown>;
  readonly context: WrTableEditCellContext;
}

/**
 * What an editor's first focus lands on. Not `wrGetFocusableElements`: that one
 * drops an element with no box, and the editor may not be laid out yet.
 */
const EDITOR_FOCUSABLE = [
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'button:not([disabled])',
  'a[href]',
  '[contenteditable]:not([contenteditable="false"])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

/** What a click inside a sortable header cell belongs to instead of the sort. */
const HEADER_CLICK_IGNORE = [
  'button',
  'a[href]',
  'input',
  'select',
  'textarea',
  '[role=button]',
  'label',
  '.wr-table-filter',
  '.wr-table__resize-handle',
].join(', ');

/**
 * Instance counter for the ids the row controls are named through. Counted, not
 * `wrRandomId()`, so the prerendered `aria-labelledby` is the one the browser
 * renders again — the same reason `wr-tabs` and `wr-mention` count.
 */
let tableUid = 0;

/** The grand-total context every `<tfoot>` summary is computed with. */
const WR_TABLE_TOTAL_SCOPE: WrTableSummaryContext = { scope: 'total', group: null };

/** The least a column with no `width` keeps under `layout="fixed"`. */
const FIXED_COLUMN_FLOOR = '8rem';

// `&__col--lead` in the stylesheet holds the same width: keep the two in step.
const LEAD_COLUMN_WIDTH = '2.75rem';

/** A formatted figure such as `-1,234.50`, which no spreadsheet evaluates as a formula. */
const CSV_FIGURE = /^[+-]?[\d\s.,]+%?$/;

/**
 * What a click inside a row belongs to instead of the row. `label` is here
 * because a click on one is replayed on its control.
 */
// `&__tr--link` in the stylesheet lists the same elements: keep the two in step.
const ROW_CLICK_IGNORE = [
  'button',
  'a[href]',
  'input',
  'select',
  'textarea',
  '[role=button]',
  '[contenteditable]:not([contenteditable="false"])',
  'label',
  '[wrTableIgnoreRowClick]',
  '.wr-table__td--editing',
  // A near miss around the row's own checkbox or toggle is not a row click.
  '.wr-table__td--select',
  '.wr-table__td--expand',
].join(', ');

/** A URL with a scheme or a host of its own, which no router serves. */
const EXTERNAL_URL = /^(?:[a-z][a-z\d+.-]*:|\/\/)/i;

/** A row's link as rendered, and the `rowLink` value a routed one came from. */
interface RowLink {
  readonly href: string;
  readonly routed: string | readonly unknown[] | null;
}

function sameList(a: readonly unknown[], b: readonly unknown[]): boolean {
  return a.length === b.length && a.every((value, i) => Object.is(value, b[i]));
}

/** A missing cell value: `null`, `undefined` or `''`. `0` and `false` are values. */
function noValue(value: unknown): value is null | undefined | '' {
  return value == null || value === '';
}

/** What clears a `[wrTableColumnFilter]`. */
function noFilterValue(value: unknown): boolean {
  return noValue(value) || (Array.isArray(value) && value.length === 0);
}

/**
 * A built-in summary over a column that holds decimal STRINGS, exact through
 * `wrDecimal`. A cell it cannot read is left out, the way the number path
 * leaves out a non-finite one; the average divides at the widest scale among
 * the values and never fewer than two places, half away from zero.
 */
function decimalSummary(kind: 'sum' | 'avg' | 'min' | 'max', values: readonly unknown[]): string {
  const decimals: string[] = [];
  let scale = 2;
  for (const value of values) {
    const decimal = wrDecimal(value);
    if (decimal === null) continue;
    decimals.push(decimal);
    const point = decimal.indexOf('.');
    if (point >= 0) scale = Math.max(scale, decimal.length - point - 1);
  }
  if (decimals.length === 0) return '';
  if (kind === 'min' || kind === 'max') {
    const keep = kind === 'min' ? -1 : 1;
    return decimals.reduce((a, b) => (wrDecimalCompare(b, a) === keep ? b : a));
  }
  let sum = '0';
  for (const decimal of decimals) sum = wrDecimalAdd(sum, decimal) ?? sum;
  return kind === 'sum' ? sum : (wrDecimalDivide(sum, decimals.length, scale) ?? '');
}

/**
 * A header or body cell's classes: the base, the `align` modifier and the
 * column's own `class`, in that order.
 */
/**
 * Whether a projected template is an `<ng-template>` element rather than an
 * `@if` / `@for` / `@switch` block, which a `TemplateRef` query matches too.
 * Angular offers no public way to tell them apart. The compiler gives an
 * `<ng-template>` that tag name and never gives it to a block, so this reads
 * it off the template's declaration node. Dev-mode only: where that field is
 * missing, every template counts.
 */
function isNgTemplateElement(tpl: TemplateRef<unknown>): boolean {
  const tag = (tpl as unknown as { _declarationTContainer?: { value?: unknown } })._declarationTContainer?.value;
  return tag === undefined || tag === 'ng-template';
}

function cellClasses(
  base: 'wr-table__th' | 'wr-table__td',
  column: Pick<WrTableColumn, 'actions' | 'align' | 'class'>
): string {
  const aligned = column.align ? `${base} ${base}--align-${column.align}` : base;
  const own = column.actions ? `${aligned} ${base}--actions` : aligned;
  return column.class ? wrToClassList(own, column.class).join(' ') : own;
}

/** A flat row descriptor with the tree fields at their flat-table defaults. */
function flatRow(row: Record<string, unknown>, id: string, posinset: number, setsize: number): RenderRow {
  return { kind: 'row', id, track: id, row, depth: 0, parent: false, open: null, posinset, setsize };
}

/**
 * Data table with sortable / filterable headers and custom cell templates.
 *
 * Columns are defined via the `columns` input (a `Record<key, column>`).
 * Rows are objects whose property names match the column keys. Cells can
 * be customised by projecting an `[wrTableCell]="key"` template.
 *
 * @example
 * ```html
 * <wr-table
 *   [columns]="columns"
 *   [items]="rows"
 *   [(sort)]="sort"
 *   (filterChange)="onFilter($event)"
 * >
 *   <ng-template wrTableCell="role" let-value>
 *     <wr-tag [color]="value === 'admin' ? 'danger' : null">{{ value }}</wr-tag>
 *   </ng-template>
 * </wr-table>
 * ```
 *
 * @see https://ngwr.dev/reference/components/table
 */
@Component({
  selector: 'wr-table',
  templateUrl: './table.html',
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'wr-table',
    '[class.wr-table--sm]': "size() === 'sm'",
    '[class.wr-table--responsive]': 'responsive()',
    '[class.wr-table--virtual]': 'virtualized()',
    '[class.wr-table--sticky-head]': 'scrollable()',
    '[class.wr-table--fill]': 'fillsParent()',
    '[class.wr-table--overflow-start]': 'overflow().start',
    '[class.wr-table--overflow-end]': 'overflow().end',
    '[class.wr-table--selection-bar]': 'selectionBar() !== null',
    // The rows under the veil are stale while a load is in flight, and nothing
    // said so: the veil marked itself, not the table it covers. Same pairing as
    // `wr-card` — mark busy, don't block (the veil is `pointer-events: none`).
    '[attr.aria-busy]': 'loading() ? true : null',
    // The treegrid's row keyboard, delegated: one listener pair for the whole
    // table rather than one per row, and both return at once outside tree mode.
    '(keydown)': 'onTreeKeydown($event)',
    '(focusin)': 'onTreeFocusin($event)',
  },
  imports: [
    CdkScrollable,
    NgTemplateOutlet,
    CdkDropList,
    CdkDrag,
    WrButton,
    WrCheckbox,
    WrIcon,
    WrPagination,
    WrTableColumnChooser,
    WrPopover,
    WrSpinner,
    WrTableSort,
    WrTableFilter,
  ],
})
export class WrTable<T extends WrTableRow = WrTableRow> {
  /**
   * Column definitions, keyed by row property name. Typed against the row
   * `[items]` carries, so a column's `format` sees it: `WrTableColumns<User>`
   * binds to `[items]="users"` and to nothing else, while a bare
   * `WrTableColumns` still binds anywhere.
   */
  readonly columns = input.required<WrTableColumns<T>>();

  /**
   * Row items. `null`/`undefined` renders the empty state; use `[loading]` for
   * the spinner.
   *
   * `T` is inferred from here, and it is constrained to `WrTableRow`
   * (= `object`) rather than `Record<string, unknown>`, so an array of an
   * `interface` binds as readily as an array of a `type` — see
   * {@link WrTableRow} for why those two are not the same to TypeScript.
   */
  readonly items = input<readonly T[] | null | undefined>(null);

  /**
   * The rows as records, for everything downstream that reads a cell by key.
   *
   * One cast at the boundary: the INPUT is wide so any object shape binds, while
   * the body keeps indexing rows the way it always has.
   */
  private readonly source = computed<readonly Record<string, unknown>[] | null | undefined>(
    () => this.items() as unknown as readonly Record<string, unknown>[] | null | undefined
  );

  /**
   * Client-side text search. A row stays when the text some searchable column
   * shows contains the query, ignoring case and accents: the column's `format`
   * over the value, else the value as text. A missing value shows nothing, so
   * its `empty` placeholder is not searched. Columns that take part: the ones
   * on screen, less `actions` columns and `searchable: false`. An empty or
   * blank query is no search.
   *
   * The table filters nothing else itself, so a search runs over whatever
   * `items` holds: filter and sort `items` as before, the search narrows the
   * result. It comes before paging, so the pager counts the matches and the
   * page returns to 1 when the query changes, and `toCsv()`, the summary row
   * and the select-all scope see the matching rows only. In tree mode a parent
   * stays while it or any descendant matches and shows only the children that
   * stay; it keeps its open state, so a parent kept for a deep match may need
   * opening. Server mode (`total` set) holds one page and ignores it.
   * A selection survives a search: rows it hides stay selected, and the count,
   * the bar's `$implicit` and `toCsv({ selectedOnly })` all use the whole selection.
   * @default ''
   */
  readonly search = input<string>('');

  /**
   * The columns the search reads, with the folded text of each cell per row,
   * so a new query only re-runs `includes`. A new `items` array or column list
   * starts an empty cache: `format` may read any field of its row, so only a
   * new list says what a cell shows may have changed.
   */
  private readonly searchColumns = computed(() => {
    this.source();
    return {
      cols: this.displayColumns().filter(c => !c.column.actions && c.column.searchable !== false),
      folded: new WeakMap<object, (string | undefined)[]>(),
    };
  });

  /** The rows after the search, plus the kept children per parent in tree mode. */
  private readonly searched = computed<{
    readonly rows: readonly Record<string, unknown>[] | null | undefined;
    readonly kids: ReadonlyMap<Record<string, unknown>, readonly Record<string, unknown>[]> | null;
  }>(() => {
    const source = this.source();
    const query = wrFoldSearchText((this.search() ?? '').trim());
    if (!source || !query || this.total() !== null) return { rows: source, kids: null };
    const { cols, folded } = this.searchColumns();
    const matches = (row: Record<string, unknown>): boolean => {
      let texts = folded.get(row);
      if (!texts) folded.set(row, (texts = []));
      return cols.some((c, i) => {
        const value = row[c.key];
        if (noValue(value)) return false;
        const cached = texts[i];
        if (cached !== undefined) return cached.includes(query);
        const shown = c.column.format ? c.column.format(value, row as T) : plainSearchText(value);
        const text = wrFoldSearchText(shown);
        texts[i] = text;
        return text.includes(query);
      });
    };
    if (!this.treeMode()) return { rows: source.filter(matches), kids: null };
    const kids = new Map<Record<string, unknown>, readonly Record<string, unknown>[]>();
    const prune = (
      rows: readonly Record<string, unknown>[],
      seen: ReadonlySet<unknown>
    ): readonly Record<string, unknown>[] => {
      const kept: Record<string, unknown>[] = [];
      for (const row of rows) {
        const key = this.rowKeyOf(row);
        if (seen.has(key)) continue;
        const children = prune(this.childrenOf(row, false), new Set(seen).add(key));
        if (children.length > 0 || matches(row)) {
          kids.set(row, children);
          kept.push(row);
        }
      }
      return kept;
    };
    return { rows: prune(source, new Set()), kids };
  });

  private readonly rows = computed<readonly Record<string, unknown>[] | null | undefined>(() => this.searched().rows);

  /** Mark the table as loading; `loadingMode` picks how it shows. @default false */
  readonly loading = input(false, { transform: coerceBooleanProperty });

  /**
   * How `loading` shows. `'overlay'` veils the table under a spinner. `'bar'`
   * runs a thin progress bar along the top edge and leaves the rows as they
   * are, for a table that refreshes while it is being read. `'auto'` is the
   * overlay while no row is shown and the bar once rows are. The host carries
   * `aria-busy` in every form.
   * @default 'auto'
   */
  readonly loadingMode = input<WrTableLoadingMode>('auto');

  /** The form `loading` takes right now, `null` while nothing loads. */
  protected readonly loadingForm = computed<'overlay' | 'bar' | null>(() => {
    if (!this.loading()) return null;
    const mode = this.loadingMode();
    if (mode !== 'auto') return mode;
    return this.renderRows().length ? 'bar' : 'overlay';
  });

  /**
   * Collapse each row to a labelled card when the table's own box is too narrow
   * for columns (a container query on its own width, not the viewport). Every
   * cell shows its column title as a label. @default false
   */
  readonly responsive = input(false, { transform: coerceBooleanProperty });

  /** Enable drag-to-reorder on the column headers. @default false */
  readonly reorderable = input(false, { transform: coerceBooleanProperty });

  /**
   * Two-way bindable column order — an array of column keys. Reflects and drives
   * the header order: the table falls back to declaration order for any key not
   * listed, and updates this on drag. Bind it to persist a user's arrangement.
   */
  readonly columnOrder = model<readonly string[]>([]);

  /**
   * Two-way bindable hidden columns, an array of column keys. A hidden column
   * renders nothing: no header, no cell, no summary, no `<col>`. Its sort and
   * its filter selection stay as they are, and `toCsv()` leaves it out. A
   * column with `hideable: false` is shown whatever this lists, and so is the
   * first column when the list would leave none. Bind it beside `columnOrder`
   * to persist a user's arrangement.
   */
  readonly hiddenColumns = model<readonly string[]>([]);

  /**
   * Show a toolbar above the table with a button that opens the column
   * chooser: one checkbox per column, in column order, named by the column's
   * title. A `hideable: false` column and the last visible one cannot be
   * unchecked. Each toggle writes `hiddenColumns`. @default false
   */
  readonly columnChooser = input(false, { transform: coerceBooleanProperty });

  /**
   * Row selection with a leading checkbox column — `'multiple'` adds a
   * select-all header; `'single'` keeps one row selected. @default null (off)
   */
  readonly rowSelection = input<'single' | 'multiple' | null>(null);

  /**
   * What the header select-all covers. `'page'` is the rows on screen: the
   * current page, less a collapsed group's rows and a closed parent's children.
   * `'all'` is the same rule over every page of `items`, so the box reads
   * checked only when all of them are selected, mixed when some are, and one
   * click selects or clears them all. Either way a selected key that is not in
   * the scope stays selected.
   *
   * The table filters nothing itself: `items` is already what the filters left,
   * so `'all'` never reaches a row a filter removed. Group band checkboxes keep
   * their page scope, since grouping runs after pagination.
   *
   * In server mode (`total` set) the table holds one page and cannot name the
   * rows of the others, so `'all'` behaves as `'page'` there.
   * @default 'page'
   */
  readonly selectAllScope = input<'page' | 'all'>('page');

  /**
   * Extra CSS classes per body row, from the row and its drawn index.
   *
   * The `<tr>` is ngwr's own element and there is no template slot that renders
   * as one, so this is the only way to mark a row — overdue, unsaved, over
   * budget — without a rule that has to re-derive the condition in CSS.
   *
   * Four classes are the table's own and tint the row, pinned cells included,
   * under its hover and selection: `wr-table__tr--danger`, `--warning`,
   * `--success` and `--info`, each painted from `--wr-table-row-<tone>`.
   *
   * It does NOT touch the detail row an expanded row opens, the group header or
   * the summary row: each of those is a sibling `<tr>` with its own meaning, and
   * a row predicate that painted them too would stripe a table's totals.
   */
  readonly rowClass = input<WrTableRowClass | null>(null);

  /**
   * How to identify a row for selection — a property name or a function.
   * Unset uses the row object itself (fine for a stable row array).
   */
  readonly rowKey = input<string | ((row: Record<string, unknown>) => unknown) | null>(null);

  /** Two-way bindable selected row keys. */
  readonly selection = model<readonly unknown[]>([]);

  /** Two-way bindable expanded row keys (needs a `[wrTableExpand]` template). */
  readonly expanded = model<readonly unknown[]>([]);

  /**
   * Group rows under collapsible band headers — a row property name, or a
   * function returning the group value. `null` (default) renders the table
   * exactly as before.
   *
   * Grouping runs AFTER pagination: it buckets the rows on the current page in
   * first-appearance order (it never re-sorts your data — same contract as
   * `[(sort)]`), so a group straddling a page boundary shows a band on both
   * pages, and per-group counts / subtotals are page-scoped. Sort `items` by the
   * same key upstream to keep groups whole, or pair with `pageSize = 0`.
   *
   * Group values are compared by identity (`Map`/`Set`, SameValueZero) — return
   * a primitive, exactly as for `rowKey`. Objects / `Date`s bucket by reference.
   *
   * @default null
   */
  readonly groupBy = input<string | ((row: Record<string, unknown>) => unknown) | null>(null);

  /**
   * Render the rows as a hierarchy: names the property (or computes the array)
   * holding each row's children. `items` then means the ROOTS, and the forest is
   * flattened depth-first into the same `<tbody>` — child rows are ordinary
   * `<tr>`s going through the same cell loop, so column pin / resize /
   * drag-reorder and `[wrTableCell]` templates keep working at every depth.
   *
   * Open state reuses the `expanded` model and row identity reuses `rowKey`, so
   * a tree needs no second key space. Everything collapsed is the default.
   *
   * **Mutually exclusive with `groupBy`** — a forest has no flat list to bucket,
   * so grouping wins and the hierarchy is ignored while it is set. Also
   * mutually exclusive with `[wrTableExpand]` detail rows: both own the row's
   * disclosure affordance.
   *
   * `pageSize` pages the ROOTS; a root brings its open descendants with it.
   *
   * The function form RETURNS `WrTableRow`s, matching `[items]`: a return is
   * covariant, so an array of `interface`-typed children satisfies it. Declared
   * as records it did not, and a forest that bound to `[items]` could not hand
   * its children back out. The PARAMETER stays `Record<string, unknown>` — that
   * side is contravariant, and widening it would reject the callbacks that
   * compile today while leaving `row['reports']` unindexable. See
   * {@link WrTableRow}.
   *
   * @example
   * ```html
   * <wr-table
   *   rowKey="id"
   *   childrenKey="reports"
   *   treeColumn="name"
   *   [columns]="columns"
   *   [items]="org"
   *   [(expanded)]="open"
   * />
   * ```
   */
  readonly childrenKey = input<
    string | ((row: Record<string, unknown>) => readonly WrTableRow[] | null | undefined) | null
  >(null);

  /**
   * Which column carries the indent and the expand toggle. Keyed, not
   * positional, so it survives a `columnOrder` drag. Defaults to whichever
   * column renders first.
   */
  readonly treeColumn = input<string | null>(null);

  /**
   * The action word that names a parent row's expand toggle. The row's own label
   * cell is joined to it, so the toggle reads "Toggle child rows Engineering"
   * rather than one name shared by every row. Falls back to `table.toggleRow`.
   */
  readonly toggleRowLabel = input<string | null>(null);

  /**
   * Two-way bindable collapsed group values (the values `groupBy` returns).
   * Keyed by value, so a collapsed group stays collapsed across page changes and
   * re-sorts. Empty (the default) shows every group expanded.
   */
  readonly collapsedGroups = model<readonly unknown[]>([]);

  /**
   * Render an aggregate row under each group using the same `column.summary`
   * definitions as the grand footer, computed over that group's rows on the
   * current page. No-op unless at least one column defines a `summary`. The grand
   * `<tfoot>` is unaffected and still aggregates the whole client dataset — with
   * client-side pagination the two describe different scopes, so pair grouping
   * with `pageSize = 0` when you need them to reconcile. A summary FUNCTION tells
   * the two apart by its second argument, `{ scope: 'group' | 'total' }` — see
   * `WrTableSummaryContext`. @default false
   */
  readonly groupSummary = input(false, { transform: coerceBooleanProperty });

  /** Show the page-scoped row-count badge in each group band. @default true */
  readonly showGroupCount = input(true, { transform: coerceBooleanProperty });

  /** Two-way bindable sort array. Order in array = application order. */
  readonly sort = model<readonly WrTableSortState[]>([]);

  /** Text shown when there are no rows. Falls back to `table.empty`. */
  readonly emptyLabel = input<string | null>(null);

  /**
   * Show a failed load in the empty row, header kept, instead of the empty text.
   * `loading` wins over it, and rows already on screen stay. @default false
   */
  readonly error = input(false, { transform: coerceBooleanProperty });

  /** Text of the failure. Falls back to `loadState.failed`. */
  readonly errorLabel = input<string | null>(null);

  /** Text of the retry button. Falls back to `loadState.retry`. */
  readonly retryLabel = input<string | null>(null);

  /** Emitted when the retry button of the error row is pressed. */
  readonly retry = output<void>();

  /** Accessible name of a column's sort button. Falls back to `table.sort`. */
  readonly sortLabel = input<string | null>(null);

  /** Accessible name of the select-all checkbox. Falls back to `table.selectAll`. */
  readonly selectAllLabel = input<string | null>(null);

  /**
   * The action word that names a row's select checkbox. The row's label cell is
   * joined to it through `aria-labelledby` — "Select row Ada" — since one name
   * repeated down every row tells a screen reader nothing about which row a box
   * belongs to. Falls back to `table.selectRow`.
   */
  readonly selectRowLabel = input<string | null>(null);

  /**
   * The action word that names a row's detail toggle, joined to the row's label
   * cell like `selectRowLabel`. Falls back to `table.expandRow`.
   */
  readonly expandRowLabel = input<string | null>(null);

  /**
   * The action word that names a group band's select checkbox. The group's label
   * is joined to it — "Select group EMEA". Falls back to `table.selectGroup`.
   */
  readonly selectGroupLabel = input<string | null>(null);

  /**
   * The action word that names a group band's collapse toggle, joined to the
   * group's label like `selectGroupLabel`. Falls back to `table.toggleGroup`.
   */
  readonly toggleGroupLabel = input<string | null>(null);

  /** Accessible name of the loading overlay or bar. Falls back to `table.loading`. */
  readonly loadingLabel = input<string | null>(null);

  /**
   * Text of the selection bar's count, with `{{count}}` where the number goes.
   * Falls back to `table.selected`.
   */
  readonly selectedLabel = input<string | null>(null);

  /** Text of the selection bar's clear button. Falls back to `table.clearSelection`. */
  readonly clearSelectionLabel = input<string | null>(null);

  /** Text of the column chooser's button and name of its panel. Falls back to `table.columns`. */
  readonly columnsLabel = input<string | null>(null);

  protected readonly resolvedErrorLabel = useI18nText(this.errorLabel, 'loadState.failed', 'Could not load');
  protected readonly resolvedRetryLabel = useI18nText(this.retryLabel, 'loadState.retry', 'Try again');
  protected readonly resolvedEmptyLabel = useI18nText(this.emptyLabel, 'table.empty', 'No data');
  /**
   * The loading overlay was a bare spinner in a `<div>` — a busy state with no
   * accessible name, which a screen reader reports as nothing at all while the
   * table sits empty. `table.loading` shipped in both catalogs for it and was
   * never read.
   */
  protected readonly resolvedLoadingLabel = useI18nText(this.loadingLabel, 'table.loading', 'Loading…');
  private readonly statusEl = viewChild<ElementRef<HTMLElement>>('status');

  /** What the one status box says: a load in flight, or its failure. The "no data" row stays quiet. */
  protected readonly statusText = wrStatusText(this.statusEl, () => {
    if (this.loading()) return this.resolvedLoadingLabel();
    return this.error() && !this.renderRows().length ? this.resolvedErrorLabel() : '';
  });
  protected readonly resolvedColumnsLabel = useI18nText(this.columnsLabel, 'table.columns', 'Columns');
  protected readonly resolvedClearSelectionLabel = useI18nText(
    this.clearSelectionLabel,
    'table.clearSelection',
    'Clear selection'
  );
  private readonly selectedText = useI18nFormatter('table.selected', '{{count}} selected');
  private readonly sortText = useI18nFormatter('table.sort', 'Sort {{column}}');

  /**
   * The sort button's accessible name, with the COLUMN in it.
   *
   * It used to be one static string on every sortable header, so a header row
   * with three of them offered a screen reader three buttons called "Sort
   * column". An `aria-label` replaces content, so the title sitting next to
   * the caret reached a sighted reader and nobody else. A consumer's own
   * `sortLabel` still wins whole, unformatted — it is their string.
   */
  protected sortLabelFor(column: string): string {
    return this.sortLabel() ?? this.sortText({ column });
  }
  protected readonly resolvedSelectAllLabel = useI18nText(this.selectAllLabel, 'table.selectAll', 'Select all rows');
  protected readonly resolvedSelectRowLabel = useI18nText(this.selectRowLabel, 'table.selectRow', 'Select row');
  protected readonly resolvedExpandRowLabel = useI18nText(this.expandRowLabel, 'table.expandRow', 'Toggle row details');
  protected readonly resolvedToggleRowLabel = useI18nText(this.toggleRowLabel, 'table.toggleRow', 'Toggle child rows');
  protected readonly resolvedSelectGroupLabel = useI18nText(this.selectGroupLabel, 'table.selectGroup', 'Select group');
  protected readonly resolvedToggleGroupLabel = useI18nText(this.toggleGroupLabel, 'table.toggleGroup', 'Toggle group');

  // --- Control names ----------------------------------------------------------
  //
  // Every row control used to share one generic name: ten checkboxes called
  // "Select row" and ten chevrons called "Toggle child rows", so a screen reader
  // moving down the selection column heard the same word ten times and never the
  // row. Each control now points `aria-labelledby` at TWO ids — an action word,
  // rendered once per table as hidden text, and the row's own label cell — which
  // is the one ARIA mechanism that joins two elements into a name.

  /** Prefix of every id this table renders. Counted, so SSR and the client agree. */
  private readonly uid = `wr-table-${tableUid++}`;

  /** Id of the hidden action word one kind of row control is named with. */
  protected actionId(action: 'select-row' | 'expand-row' | 'toggle-row' | 'select-group' | 'toggle-group'): string {
    return `${this.uid}-${action}`;
  }

  /**
   * Id of a row's label cell, from the row descriptor's id — which is its place
   * in the flattened body (`r3`, `g1r0`, `r0-r2`), deterministic per render.
   */
  protected rowLabelId(rowId: string): string {
    return `${this.uid}-${rowId}-label`;
  }

  /** Id of a group band's label — the visible one, or a hidden copy beside a custom header. */
  protected groupLabelId(groupId: string): string {
    return `${this.uid}-${groupId}-label`;
  }

  /** Id of a group band's row-count badge, which the built-in toggle's name ends with. */
  protected groupCountId(groupId: string): string {
    return `${this.uid}-${groupId}-count`;
  }

  /**
   * The column whose cell names its row: the tree column in tree mode — the one
   * carrying the hierarchy, and the first rendered column unless `treeColumn`
   * says otherwise — and the first rendered column everywhere else.
   *
   * Keyed rather than positional, like `treeColumn`, so it follows a
   * `columnOrder` drag.
   */
  protected readonly labelColumnKey = computed<string | null>(
    () => this.treeColumnKey() ?? this.displayColumns()[0]?.key ?? null
  );

  /**
   * `aria-labelledby` of the built-in group toggle: the action word, the group's
   * label, and its row count while the badge shows — the count the toggle's own
   * text used to carry, which `aria-labelledby` would otherwise replace.
   */
  protected groupToggleLabelledby(groupId: string): string {
    const parts = [this.actionId('toggle-group'), this.groupLabelId(groupId)];
    if (this.showGroupCount()) parts.push(this.groupCountId(groupId));
    return parts.join(' ');
  }

  /** `aria-labelledby` of a row control: its action word, then the row's label cell. */
  protected rowControlLabelledby(action: 'select-row' | 'expand-row' | 'toggle-row', rowId: string): string {
    return `${this.actionId(action)} ${this.rowLabelId(rowId)}`;
  }

  /** `aria-labelledby` of a group band's checkbox, or of the toggle beside a custom header. */
  protected groupControlLabelledby(action: 'select-group' | 'toggle-group', groupId: string): string {
    return `${this.actionId(action)} ${this.groupLabelId(groupId)}`;
  }

  /** Fires when a column's filter selection, or the value of its `[wrTableColumnFilter]`, changes. */
  readonly filterChange = output<WrTableFilterChange>();

  /**
   * Restores the table in one write: the sort, each column's filter selection
   * and filter value,
   * the page, the page size, the column order and the hidden columns. A saved
   * view binds here. It is applied when the bound object changes, so hand it a
   * new object to restore the same view a second time; a key left out keeps
   * what the table has. The models it writes fire their own `*Change`, and
   * `pageSizeChange` fires for a new size; `filterChange` and `stateChange` do
   * not, since the host already holds what it restored. A restored filter also
   * applies to `filterItems` that arrive later or are rebuilt with no `selected`
   * of their own, until the reader changes it. Pairs with `stateChange` as `[(state)]`.
   * @default null
   */
  readonly state = input<Partial<WrTableState> | null>(null);

  /**
   * Fires with the whole state after a change the reader makes: a sort, a
   * filter, a page, a page size, a column drag, a column shown or hidden. One
   * action is one event, so a new page size that also moves the page fires
   * once. A write from the host, through `state` or a model, does not fire.
   */
  readonly stateChange = output<WrTableState>();

  /** Bumped by every reader action `stateChange` reports. */
  private readonly readerChanges = signal(0);

  /** The last state emitted, which comes straight back under `[(state)]`. */
  private emittedState: WrTableState | null = null;

  /** The filters `state` asked for, by column, less those the reader has changed since. */
  private restoredFilters = new Map<string, { readonly values: ReadonlySet<unknown>; applied: boolean }>();

  /** The values of the `[wrTableColumnFilter]` filters in force, by column. */
  protected readonly filterValues = signal<Readonly<Record<string, unknown>>>({});

  private currentState(): WrTableState {
    const filters: Record<string, readonly unknown[]> = {};
    for (const [key, column] of Object.entries(this.columns())) {
      const selected = column.filterItems?.filter(item => item.selected).map(item => item.value);
      const waiting = column.filterItems?.length ? undefined : this.restoredFilters.get(key)?.values;
      if (selected?.length) filters[key] = selected;
      else if (waiting) filters[key] = [...waiting];
    }
    return {
      sort: this.sort(),
      filters,
      ...(this.columnFilters().length || Object.keys(this.filterValues()).length
        ? { filterValues: this.filterValues() }
        : null),
      page: this.page(),
      pageSize: this.currentPageSize(),
      columnOrder: this.columnOrder(),
      hiddenColumns: this.hiddenColumns(),
    };
  }

  private restoreState(state: Partial<WrTableState>): void {
    const { sort, filters, filterValues, page, pageSize, columnOrder, hiddenColumns } = state;
    if (filterValues) {
      this.filterValues.set(Object.fromEntries(Object.entries(filterValues).filter(([, v]) => !noFilterValue(v))));
    }
    if (
      sort &&
      !(
        sort.length === this.sort().length &&
        sort.every((entry, i) => entry.key === this.sort()[i].key && entry.direction === this.sort()[i].direction)
      )
    ) {
      this.sort.set(sort);
    }
    if (columnOrder && !sameList(columnOrder, this.columnOrder())) this.columnOrder.set(columnOrder);
    if (hiddenColumns && !sameList(hiddenColumns, this.hiddenColumns())) this.hiddenColumns.set(hiddenColumns);
    if (pageSize !== undefined && pageSize !== this.currentPageSize()) {
      this.currentPageSize.set(pageSize);
      this.pageSizeChange.emit(pageSize);
    }
    if (page !== undefined && page !== this.page()) this.page.set(page);
    if (filters) {
      this.restoredFilters = new Map(
        Object.entries(filters)
          .filter(([, values]) => values.length > 0)
          .map(([key, values]) => [key, { values: new Set(values), applied: false }])
      );
      this.selectFilterItems(Object.keys(this.columns()));
    }
  }

  /**
   * Ticks the items of these columns as the restored filters ask. Items `rebuilt`
   * after that keep a `selected` the host wrote itself, which is how it resets one.
   */
  private selectFilterItems(keys: Iterable<string>, rebuilt = false): void {
    const columns = this.columns();
    let changed = false;
    for (const key of keys) {
      const restored = this.restoredFilters.get(key);
      const items = columns[key]?.filterItems ?? [];
      const keep = rebuilt && restored?.applied;
      for (const item of items) {
        const selected = restored?.values.has(item.value) ?? false;
        if (!!item.selected === selected || (keep && item.selected !== undefined)) continue;
        item.selected = selected;
        changed = true;
      }
      if (restored && items.length > 0) restored.applied = true;
    }
    if (changed) markFilterSelectionChanged();
  }

  /**
   * Fires when a body row is clicked, with the row, its index in `items` and the
   * click. Group bands, summary rows and detail rows do not fire it.
   *
   * A click on an interactive element inside the row is that element's own and
   * does not fire: a button, a link, a form field, a label, `[role=button]`,
   * editable content, the table's own toggles and its selection and expand
   * cells. Mark anything else with the `wrTableIgnoreRowClick` attribute,
   * which needs no import: `<app-menu wrTableIgnoreRowClick />`.
   *
   * Pointer only: a row takes no focus and no key for it, so give the same
   * action a control of its own in the row (a link or a button in a cell) for
   * keyboard and screen reader users, or use `rowLink` when the row leads to a
   * URL. The table adds no cursor either: style `.wr-table__tr--clickable`.
   *
   * While it is bound the rows wear `wr-table__tr--clickable` and tint on
   * hover. A row with a `rowLink` does not fire it for a click that follows
   * the link.
   */
  readonly rowClick = output<WrTableRowClick<T>>();

  /**
   * Whether anything listens to `rowClick`. Angular has no public read for
   * it, so this looks at the emitter's own list, and `table-row-link.spec.ts`
   * holds it across Angular bumps.
   */
  protected rowClickBound(): boolean {
    return !!(this.rowClick as unknown as { listeners?: readonly unknown[] | null }).listeners?.length;
  }

  /**
   * Makes a row a link: a function from the row to its href, or to `null` for
   * a row that leads nowhere. Each linked row renders one real `<a>` laid
   * under its cells, so Enter, middle click, ctrl / cmd click and "copy link"
   * work anywhere on the row, and the row is one tab stop.
   *
   * The link is named by the row's label cell: the tree column in tree mode,
   * else the first column. Controls in the row stay their own: the same list
   * `rowClick` skips, with `wrTableIgnoreRowClick` for anything else.
   *
   * A plain href loads the page. In a routed app add `WrTableRouting` from
   * `ngwr/table/router` to the table, and the value becomes a router link: a
   * URL string or an array of commands.
   *
   * Linked rows wear `wr-table__tr--link` and tint on hover.
   *
   * @example
   * ```html
   * <wr-table [columns]="columns" [items]="orders" [rowLink]="orderLink" />
   * ```
   * ```ts
   * protected readonly orderLink = (order: Order) => `/orders/${order.id}`;
   * ```
   * @default null
   */
  readonly rowLink = input<WrTableRowLink<T> | null>(null);

  /** The routing adapter, when `WrTableRouting` from `ngwr/table/router` is on the table. */
  private readonly routing = inject(WR_TABLE_ROUTING, { optional: true });

  private warnedNoRouting = false;

  /** The link of every rendered row that has one, so a virtualized body resolves its window only. */
  protected readonly rowLinks = computed<ReadonlyMap<Record<string, unknown>, RowLink>>(() => {
    const links = new Map<Record<string, unknown>, RowLink>();
    const rowLink = this.rowLink();
    if (!rowLink) return links;
    const routing = this.routing;
    for (const { row } of this.dataRows()) {
      const link = rowLink(row as T);
      if (link == null || link === '') continue;
      if (typeof link === 'string' && (!routing || EXTERNAL_URL.test(link))) {
        links.set(row, { href: link, routed: null });
      } else if (routing) {
        links.set(row, { href: routing.href(link), routed: link });
      } else if (!this.warnedNoRouting && (typeof ngDevMode === 'undefined' || ngDevMode)) {
        this.warnedNoRouting = true;
        // eslint-disable-next-line no-console -- dev-mode validation
        console.error(
          '[NGWR] <wr-table>: `rowLink` returned router commands, but no routing adapter is provided. ' +
            'Add `WrTableRouting` from `ngwr/table/router` to the table, or return an href string.'
        );
      }
    }
    return links;
  });

  /**
   * The column whose cell holds the row's link: the first one that is not
   * pinned, since a pinned cell is sticky and would hold the stretched link
   * inside its own box. The label column when every column is pinned.
   */
  protected readonly linkColumnKey = computed<string | null>(() => {
    if (!this.rowLink()) return null;
    return this.displayColumns().find(c => !c.column.pin)?.key ?? this.labelColumnKey();
  });

  protected onBodyClick(event: MouseEvent): void {
    const target = event.target as Element;
    const index = this.rowEls().findIndex(el => el.nativeElement.contains(target));
    if (index < 0) return;
    const tr = this.rowEls()[index].nativeElement;
    const row = this.dataRows()[index];
    if (!row) return;
    const link = this.rowLinks().get(row.row);
    if (link && target.closest('.wr-table__row-link')?.closest('tr') === tr) {
      if (link.routed !== null) this.routing?.navigate(link.routed, event);
      return;
    }
    const control = target.closest(ROW_CLICK_IGNORE);
    if (control && control !== tr && tr.contains(control)) return;
    // A cut cell stays above the link so that its tooltip can open, and hands
    // its clicks down to it.
    if (link && target.closest('.wr-table__td--truncate')?.parentElement === tr) {
      const { ctrlKey, shiftKey, altKey, metaKey } = event;
      tr.querySelector(':scope > td > .wr-table__row-link')?.dispatchEvent(
        new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey, shiftKey, altKey, metaKey })
      );
      return;
    }
    const item = row.row;
    this.rowClick.emit({ row: item as unknown as T, index: this.rows()?.indexOf(item) ?? -1, event });
  }

  /**
   * Rows per page. Set to `0` (default) to disable client-side pagination
   * and render every row at once.
   */
  readonly pageSize = input(0, { transform: (v: unknown): number => Math.max(0, coerceNumberProperty(v, 0)) });

  /**
   * Sizes the pager offers in a size menu. Empty (default) shows no menu. A size
   * the reader picks pages the rows at once and fires `pageSizeChange`, so
   * `[(pageSize)]` keeps it on the host; the page moves to keep the first visible
   * row on screen.
   *
   * @example
   * ```html
   * <wr-table [columns]="columns" [items]="rows" [(pageSize)]="size" [pageSizeOptions]="[10, 25, 50]" />
   * ```
   */
  readonly pageSizeOptions = input<readonly number[]>([]);

  /** Size of the pager under the table: its cells and its size menu. @default 'md' */
  readonly paginationSize = input<WrPaginationSize>('md');

  /**
   * The pager as the range and two arrows: `compact` of `<wr-pagination>`.
   * @default false
   */
  readonly paginationCompact = input(false, { transform: coerceBooleanProperty });

  /**
   * Accessible name of the pager's navigation landmark. `null` keeps the generic
   * `pagination.label`. Set it when the page holds more than one pager, so each
   * landmark has its own name: two tables on one page, or a table in a dialog
   * over a page with a table.
   *
   * @example
   * ```html
   * <wr-table [columns]="columns" [items]="orders" [pageSize]="25" paginationLabel="Orders pages" />
   * ```
   */
  readonly paginationLabel = input<string | null>(null);

  /** Fires with the size the reader picks in the pager's size menu. */
  readonly pageSizeChange = output<number>();

  /** The size in force: the bound `pageSize`, until the reader picks another. */
  protected readonly currentPageSize = linkedSignal(() => this.pageSize());

  /** Two-way bindable 1-based current page. */
  readonly page = model<number>(1);

  /**
   * Total row count for server-side pagination — when set, the table
   * shows the pager but does NOT slice `items` (you provide the current
   * page's slice yourself and react to `(page)` changes).
   *
   * Spelled `total` / `page` to match `<wr-pagination>`, which is the control
   * this input renders. The two used to disagree about both words — `totalItems`
   * / `page` here against `total` / `currentPage` there — which is a real cost
   * for two components designed to sit on one screen. `null` rather than `0` is
   * the difference that remains, and it carries meaning: it is the OFF switch
   * for server mode, where the pager's own `total` is a count and `0` means an
   * empty list.
   */
  readonly total = input<number | null>(null);

  /**
   * Window the `<tbody>` so a table of thousands of rows keeps only ~one
   * viewport of `<tr>`s in the DOM. Opt-in and OFF by default — a table
   * without it renders byte-identically to today.
   *
   * Engages ONLY on the flat, fixed-height tier: it silently falls back to the
   * full render whenever a variable-height layout is active — `groupBy`, tree
   * rows (`childrenKey`), a `[wrTableExpand]` template, `responsive` card mode,
   * or a visible pager (`pageSize > 0` / `total`). While on, it forces fixed layout for
   * stable column widths and assumes a uniform row height (see `rowHeight`).
   *
   * Intended as static config. Give columns an explicit `width` so the frozen
   * layout is exact (a virtualized table always renders fixed-layout); toggling
   * it off at runtime leaves the frozen widths in place as column minimums.
   * @default false
   */
  readonly virtualScroll = input(false, { transform: coerceBooleanProperty });

  /**
   * Uniform body-row height in px used to map scroll offset to row index. `0`
   * (default) measures the first rendered row once — matching the density at
   * that point — and reuses it; pass an explicit value to remove the
   * post-hydration measure and make SSR pixel-exact (recommended if the density
   * can change at runtime). Read only when `virtualScroll` is on. Keep
   * virtualized cells single-line and no taller than this — a taller custom
   * `[wrTableCell]` template drifts the window. @default 0
   */
  readonly rowHeight = input(0, { transform: (v: unknown): number => Math.max(0, coerceNumberProperty(v, 0)) });

  /**
   * Gives the table its own vertical scroll area, with the header row stuck to
   * its top and the summary footer to its bottom, in every mode: plain, paged,
   * grouped, tree, with pinned columns or selection. The pager stays below the
   * scroll area. `viewportHeight` sizes it. A virtualized table already
   * scrolls this way, so the input adds nothing there.
   * @default false
   */
  readonly stickyHeader = input(false, { transform: coerceBooleanProperty });

  /**
   * Height of the scroll area when `virtualScroll` or `stickyHeader` is on — a
   * number (px), any CSS length (`'70vh'`) or `'fill'`. A length is applied as
   * `max-height` on `.wr-table__scroll` through `--wr-table-scroll-height` (a
   * short table shrinks to fit; a long one caps and scrolls). `'fill'` takes
   * the height the parent has left instead: the parent must be a flex column
   * with a definite height (every flex ancestor up the chain needs
   * `min-height: 0`), or a block with a definite height. The table then never
   * shrinks below `--wr-table-scroll-min-height`. A numeric px value lets the
   * server prerender the exact first window of a virtualized table.
   * @default 480
   */
  readonly viewportHeight = input<number | string>(480);

  /** Extra rows kept rendered above and below the viewport as scroll headroom. @default 6 */
  readonly overscan = input(6, { transform: (v: unknown): number => Math.max(0, coerceNumberProperty(v, 6)) });

  /** Total row count derived for the pager (server-mode wins). */
  protected readonly resolvedTotal = computed<number>(() => {
    const server = this.total();
    if (server !== null) return server;
    return this.rows()?.length ?? 0;
  });

  /**
   * The page the table shows. Clamped at BOTH ends, because `page` is a model the
   * host owns (a `model()` takes no transform) and the data can shrink under it,
   * which used to leave an empty slice with no way back except paging by hand.
   * Below 1 the offset goes negative and `Array.slice` reads a negative start
   * from the END; `|| 1` folds `0` and `NaN` in.
   */
  protected readonly shownPage = computed<number>(() => {
    const page = Math.max(1, this.page() || 1);
    const size = this.currentPageSize();
    const items = this.rows();
    if (!items || size <= 0 || this.total() !== null) return page;
    return Math.min(page, Math.max(1, Math.ceil(items.length / size)));
  });

  /** Items visible on the current page (client mode slices; server mode passes through). */
  protected readonly visibleItems = computed<readonly Record<string, unknown>[] | null | undefined>(() => {
    const items = this.rows();
    if (!items) return items;
    const size = this.currentPageSize();
    if (size <= 0 || this.total() !== null) return items;
    const start = (this.shownPage() - 1) * size;
    return items.slice(start, start + size);
  });

  /** Show the pager footer only when paging is enabled and rows overflow. */
  protected readonly showPager = computed<boolean>(() => {
    const size = this.currentPageSize();
    if (size <= 0) return false;
    // A server page past the end has no rows: the pager is what brings it back.
    if ((this.total() ?? 0) > 0 && this.page() > 1) return true;
    // With a size menu the pager stays while any size on offer would page the
    // rows, so a reader who picked the largest one can still pick a smaller one.
    const options = this.pageSizeOptions();
    return this.resolvedTotal() > (options.length > 0 ? Math.min(size, ...options) : size);
  });

  protected onPageSizeChange(size: number): void {
    const previous = this.currentPageSize();
    if (size === previous) return;
    const firstRow = (Math.max(1, this.page() || 1) - 1) * previous;
    this.currentPageSize.set(size);
    this.page.set(Math.floor(firstRow / size) + 1);
    this.pageSizeChange.emit(size);
    this.readerChanges.update(n => n + 1);
  }

  protected onPagerPage(page: number): void {
    // The pager clamps its own number after the data shrinks and reports it; that is not a reader action.
    const last = Math.max(1, Math.ceil(this.resolvedTotal() / this.currentPageSize()));
    if (page === this.shownPage() || this.page() > last) {
      if (page !== this.page()) this.page.set(page);
      return;
    }
    this.page.set(page);
    this.readerChanges.update(n => n + 1);
  }

  /**
   * Typed at the context's own default: the directive's `T` is whatever each
   * template declared, and the table hands every one the same record.
   */
  private readonly columnFilters = contentChildren(WrTableColumnFilter);

  /** The `[wrTableColumnFilter]` template per column key. */
  protected readonly filterTemplates = computed(
    () => new Map(this.columnFilters().map(filter => [filter.columnKey(), filter.template]))
  );

  private readonly cellTemplates = contentChildren<WrTableCell<Record<string, unknown>>>(WrTableCell);

  /** Map of column key → custom template (if provided via `[wrTableCell]`). */
  protected readonly cellMap = computed(() => {
    const map = new Map<string, TemplateRef<WrTableCellContext>>();
    for (const cell of this.cellTemplates()) map.set(cell.columnKey(), cell.template);
    return map;
  });

  private readonly editTemplates = contentChildren<WrTableEditCell<Record<string, unknown>>>(WrTableEditCell);

  /** Map of column key → editor template (if provided via `[wrTableEditCell]`). */
  private readonly editMap = computed(() => {
    const map = new Map<string, TemplateRef<WrTableEditCellContext>>();
    for (const cell of this.editTemplates()) map.set(cell.columnKey(), cell.template);
    return map;
  });

  // --- Column pinning -------------------------------------------------------

  private readonly platformId = inject(PLATFORM_ID);
  private readonly headerCells = viewChildren<ElementRef<HTMLElement>>('thCell');

  /**
   * Ambient reading direction, for the two header gestures that travel the
   * inline axis: the resize drag and the CDK's drop-slot index.
   *
   * Optional so a bare `TestBed` — or a consumer who never set a direction —
   * needs no provider; `Directionality` is root-provided anyway, and a missing
   * one reads as `ltr`. Read per gesture rather than cached, so a runtime `dir`
   * flip needs no subscription to `change`.
   */
  private readonly dir = inject(Directionality, { optional: true });

  private isRtl(): boolean {
    return this.dir?.value === 'rtl';
  }

  /**
   * Every column in order, hidden ones included — declaration order, overridden
   * by `columnOrder` once reordered; new keys append, removed keys drop out.
   */
  private readonly orderedColumns = computed<readonly { key: string; column: WrTableColumn<T> }[]>(() => {
    const cols = this.columns();
    const seen = new Set<string>();
    const result: { key: string; column: WrTableColumn<T> }[] = [];
    for (const key of this.columnOrder()) {
      if (Object.hasOwn(cols, key) && !seen.has(key)) {
        result.push({ key, column: cols[key] });
        seen.add(key);
      }
    }
    for (const key of Object.keys(cols)) {
      if (!seen.has(key)) {
        result.push({ key, column: cols[key] });
        seen.add(key);
      }
    }
    return result;
  });

  /**
   * Columns in render order: {@link orderedColumns} less `hiddenColumns`. Pin
   * and resize measurement key off this, so it must equal the rendered order.
   * The same array as `orderedColumns()` while nothing is hidden.
   */
  protected readonly displayColumns = computed<readonly { key: string; column: WrTableColumn<T> }[]>(() => {
    const ordered = this.orderedColumns();
    const hidden = new Set(this.hiddenColumns());
    if (hidden.size === 0) return ordered;
    const shown = ordered.filter(c => c.column.hideable === false || !hidden.has(c.key));
    if (shown.length === ordered.length) return ordered;
    // A table with columns always draws one.
    return shown.length > 0 ? shown : ordered.slice(0, 1);
  });

  /**
   * One entry per column in column order, hidden ones included: what a column
   * chooser lists. `<wr-table-column-chooser>` reads it, and so can a menu of
   * your own.
   */
  readonly chooserColumns = computed<readonly WrTableChooserColumn[]>(() => {
    const shown = new Set(this.displayColumns().map(c => c.key));
    return this.orderedColumns().map(({ key, column }) => {
      const hidden = !shown.has(key);
      return {
        key,
        title: column.title || (column.headerHint ?? key),
        ...(column.group ? { group: column.group } : {}),
        hidden,
        hideable: column.hideable !== false,
        locked: column.hideable === false || (!hidden && shown.size === 1),
      };
    });
  });

  /**
   * Hide a shown column or show a hidden one, as its checkbox in the column
   * chooser does: it writes `hiddenColumns` and reports a `stateChange`. A
   * locked column (`hideable: false`, or the last one shown) stays as it is.
   */
  toggleColumn(key: string): void {
    const entry = this.chooserColumns().find(c => c.key === key);
    if (!entry || entry.locked) return;
    const hidden = this.hiddenColumns().filter(k => k !== key);
    this.hiddenColumns.set(entry.hidden ? hidden : [...hidden, key]);
    this.readerChanges.update(n => n + 1);
  }

  /**
   * Write `hiddenColumns` as a reader action, so `stateChange` reports it. A
   * `hideable: false` column is left out of the list, and so is the first
   * column when the list would hide every one.
   */
  setHiddenColumns(keys: readonly string[]): void {
    const asked = new Set(keys);
    const ordered = this.orderedColumns();
    const hideable = ordered.filter(c => c.column.hideable !== false);
    const next = hideable.filter(c => asked.has(c.key)).map(c => c.key);
    if (ordered.length > 0 && next.length === ordered.length) next.shift();
    if (sameList(next, this.hiddenColumns())) return;
    this.hiddenColumns.set(next);
    this.readerChanges.update(n => n + 1);
  }

  /**
   * Sticky offsets for pinned columns, measured from the header cells so any
   * number of columns can stack per side. Also names the inner-edge column on
   * each side (where the separating shadow sits). Empty until measured in the
   * browser; on the server the pins stay at offset 0, corrected on hydration.
   */
  private readonly pins = signal<{
    left: ReadonlyMap<string, number>;
    right: ReadonlyMap<string, number>;
    leftEdge: string | null;
    rightEdge: string | null;
  }>({ left: new Map(), right: new Map(), leftEdge: null, rightEdge: null });

  /**
   * Every template the content declares, registered or not. An unknown
   * `[wrTableCell]` on an `<ng-template>` compiles under `strictTemplates`: a
   * binding on a template is an input for whichever directive claims it, and
   * the compiler reports nothing when none does. The column then shows the raw
   * value and nothing says why, so the dev-mode check below looks for a
   * projected `<ng-template>` no table directive picked up.
   *
   * The query sees more than those. `@if` / `@for` / `@switch` blocks are
   * templates too, and it also reaches into every view made from a projected
   * template, so each rendered cell adds the blocks inside it.
   */
  private readonly projectedTemplates = contentChildren(TemplateRef);

  private readonly hostEl = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  constructor() {
    if (typeof ngDevMode === 'undefined' || ngDevMode) wrCheckStyles('table');
    // Native and delegated: a template listener would run change detection on
    // every `mouseover` inside the table, and one per cell is what this avoids.
    effect(onCleanup => {
      if (!this.hasTips() || !isPlatformBrowser(this.platformId)) return;
      const host = this.hostEl.nativeElement;
      const listener = (event: Event): void => this.onTipTarget(event);
      host.addEventListener('mouseover', listener);
      host.addEventListener('focusin', listener);
      onCleanup(() => {
        host.removeEventListener('mouseover', listener);
        host.removeEventListener('focusin', listener);
      });
    });
    // A cell removed under the pointer fires no `mouseleave` to close its tooltip.
    effect(() => {
      const tip = this.tip();
      if (!tip) return;
      this.windowRows();
      this.displayColumns();
      afterNextRender(
        () => {
          if (!tip.el.isConnected && untracked(this.tip) === tip) this.tip.set(null);
        },
        { injector: this.injector }
      );
    });
    // Rows that trade places move in the DOM, and a moved element loses its focus.
    effect(() => {
      this.windowRows();
      if (!isPlatformBrowser(this.platformId)) return;
      untracked(() => {
        if (this.rowKey() === null) return;
        const host = this.hostEl.nativeElement;
        const root = host.getRootNode() as Document | ShadowRoot;
        const held = root.activeElement;
        if (!(held instanceof HTMLElement) || !host.contains(held)) return;
        afterNextRender(
          () => {
            const now = root.activeElement;
            if (held.isConnected && (now === null || now === this.doc.body)) held.focus({ preventScroll: true });
          },
          { injector: this.injector }
        );
      });
    });
    // An edit whose cell left the screen ends. A row the virtual window
    // dropped still commits, like any other way of leaving the cell; a row or
    // a column that is gone has nothing to commit to. Under `rowKey` a new
    // object for the same record takes the edit over.
    effect(() => {
      const edit = this.editing();
      if (!edit) return;
      const row = edit.row();
      const column = this.cellColumns().find(c => c.key === edit.key && c.editTemplate);
      if (column && this.dataRows().some(entry => entry.row === row)) return;
      const keyed = this.rowKey() !== null;
      const kept = column
        ? this.renderRows().find(
            (entry): entry is Extract<RenderRow, { kind: 'row' }> =>
              entry.kind === 'row' &&
              (entry.row === row || (keyed && entry.track === edit.track && this.cellEditable(entry.row, column)))
          )
        : undefined;
      const shown = !!kept && this.dataRows().includes(kept);
      untracked(() => {
        if (kept) edit.row.set(kept.row);
        if (!shown) this.endEdit(!!kept, 'inside');
      });
    });
    effect(() => {
      this.sort();
      untracked(() => this.endEdit(false, 'inside'));
    });
    // Capture-phase and on the document: the click that leaves the cell may
    // land on something that stops it.
    effect(onCleanup => {
      const edit = this.editing();
      if (!edit || !isPlatformBrowser(this.platformId)) return;
      const doc = this.hostEl.nativeElement.ownerDocument;
      const inside = (target: EventTarget | null): boolean =>
        target instanceof Node &&
        (edit.td.contains(target) || (target instanceof Element && !!target.closest('.cdk-overlay-container')));
      // A press that started in the editor and ended outside (a text
      // selection dragged past the cell) is not a click outside.
      let pressedInside: boolean | null = null;
      const onPress = (event: Event): void => {
        pressedInside = inside(event.target);
      };
      const onClick = (event: Event): void => {
        const within = pressedInside ?? inside(event.target);
        pressedInside = null;
        if (!within) this.endEdit(true, false);
      };
      doc.addEventListener('pointerdown', onPress, true);
      doc.addEventListener('click', onClick, true);
      onCleanup(() => {
        doc.removeEventListener('pointerdown', onPress, true);
        doc.removeEventListener('click', onClick, true);
      });
    });
    if (typeof ngDevMode === 'undefined' || ngDevMode) {
      afterNextRender(() => {
        const claimed = new Set<unknown>(
          [
            ...this.cellTemplates(),
            ...this.editTemplates(),
            ...this.columnFilters(),
            this.expandTpl(),
            this.groupTpl(),
            this.selectionBarTpl(),
          ].map((dir): unknown => dir?.template.elementRef.nativeElement)
        );
        // The content is never projected, so its anchors stay out of the DOM.
        // An anchor inside the host belongs to a view the table rendered.
        const host = this.hostEl.nativeElement;
        const declared = this.projectedTemplates().filter(
          tpl => isNgTemplateElement(tpl) && !host.contains(tpl.elementRef.nativeElement as Node)
        );
        const stray = declared.filter(tpl => !claimed.has(tpl.elementRef.nativeElement)).length;
        if (stray === 0) return;
        // eslint-disable-next-line no-console -- dev-mode validation
        console.warn(
          `[NGWR] <wr-table>: ${stray} of ${declared.length} projected <ng-template>(s) registered with no table directive and will be ignored. ` +
            'Import `WrTableCell` (or `WrTableColumnFilter` / `WrTableEditCell` / `WrTableExpand` / `WrTableGroupHeader` / `WrTableSelectionBar`) beside `WrTable` in the component that declares the template.'
        );
      });
    }
    // A refused pair says so. Tree rows lose to `groupBy` and win over detail
    // rows and windowing, each a documented exclusion — and on screen each one
    // is only a mode that silently is not there.
    if (isDevMode()) {
      const warned = new Set<string>();
      effect(() => {
        if (this.childrenKey() === null) return;
        const refused = [
          this.groupBy() !== null ? '`groupBy` (grouping wins and the hierarchy is ignored)' : null,
          this.expandTpl() ? 'a `[wrTableExpand]` template (tree rows win and no detail row renders)' : null,
          this.virtualScroll() ? '`virtualScroll` (tree rows win and the body renders in full)' : null,
        ].filter((pair): pair is string => pair !== null);
        for (const pair of refused) {
          if (warned.has(pair)) continue;
          warned.add(pair);
          // eslint-disable-next-line no-console -- dev-mode validation
          console.warn(`[NGWR] <wr-table>: \`childrenKey\` cannot be combined with ${pair}.`);
        }
      });
      const untitled = new Set<string>();
      effect(() => {
        for (const [key, column] of Object.entries(this.columns())) {
          if (!column.headerIcon || column.title || untitled.has(key)) continue;
          untitled.add(key);
          // eslint-disable-next-line no-console -- dev-mode validation
          console.warn(
            `[NGWR] <wr-table>: column "${key}" sets \`headerIcon\` without a \`title\`, so the icon has no name.`
          );
        }
      });
      let scopeWarned = false;
      effect(() => {
        if (scopeWarned || this.selectAllScope() !== 'all' || this.total() === null) return;
        scopeWarned = true;
        // eslint-disable-next-line no-console -- dev-mode validation
        console.warn(
          '[NGWR] <wr-table>: `selectAllScope="all"` cannot be combined with `total` (the table holds one page in server mode, so the select-all covers that page).'
        );
      });
    }

    // A new query starts at the first page; the first run keeps a restored page,
    // and server mode, where `search` is ignored, never resets it.
    let lastSearch: string | null = null;
    effect(() => {
      const query = (this.search() ?? '').trim();
      if (lastSearch === null) {
        lastSearch = query;
        return;
      }
      if (query === lastSearch) return;
      lastSearch = query;
      untracked(() => {
        if (this.total() === null && this.page() !== 1) this.page.set(1);
      });
    });

    // Write a clamped page back so `[(page)]` and the pager agree with the rows. An empty
    // dataset is left alone: a host may set the page before its rows arrive.
    effect(() => {
      const shown = this.shownPage();
      if (shown === this.page() || !this.rows()?.length) return;
      untracked(() => this.page.set(shown));
    });

    // One `stateChange` per pass, however many parts one action wrote.
    effect(() => {
      if (this.readerChanges() === 0) return;
      untracked(() => {
        this.emittedState = this.currentState();
        this.stateChange.emit(this.emittedState);
      });
    });
    effect(() => {
      const state = this.state();
      if (!state || state === this.emittedState) return;
      untracked(() => this.restoreState(state));
    });
    // Items a column gets after the restore, or builds anew, are ticked too.
    effect(() => {
      this.columns();
      untracked(() => this.selectFilterItems(this.restoredFilters.keys(), true));
    });

    // The bar takes the header's height and starts after the checkbox cell, which lies
    // over it. Only the browser knows either.
    effect(onCleanup => {
      const head = this.headEl()?.nativeElement;
      if (
        !head ||
        this.selectionBar() === null ||
        !isPlatformBrowser(this.platformId) ||
        typeof ResizeObserver === 'undefined'
      ) {
        this.selectionBarHeight.set(null);
        this.selectionBarInset.set(null);
        return;
      }
      const cell = this.selectCell()?.nativeElement;
      // A header hidden by card mode measures 0, and the bar keeps its own sizes.
      const measure = (): void => {
        const width = cell?.offsetWidth ?? 0;
        // The borders of a `<table>` collapse, so half of the head's line lies below the head.
        const th = head.querySelector('th');
        const below = th ? Math.floor(parseFloat(getComputedStyle(th).borderBottomWidth) / 2) || 0 : 0;
        this.selectionBarHeight.set(head.offsetHeight > 0 ? head.offsetHeight + below : null);
        this.selectionBarInset.set(width > 0 ? width : null);
      };
      const observer = new ResizeObserver(measure);
      observer.observe(head);
      if (cell) observer.observe(cell);
      measure();
      onCleanup(() => observer.disconnect());
    });

    // The bar leaves with the last selected row. Focus that was in it would fall
    // to the document, so it goes to the table instead. This runs before the
    // view drops the bar, while the bar still holds the focus.
    effect(() => {
      if (this.selectionBar() !== null || !isPlatformBrowser(this.platformId)) return;
      const bar = untracked(this.selectionBarEl)?.nativeElement;
      if (!bar?.contains(bar.ownerDocument.activeElement)) return;
      afterNextRender(() => this.focusTable(), { injector: this.injector });
    });

    // "Try again" leaves with the error row. Focus that was on it would fall to
    // the document, so the scroll area takes it. This runs before the view drops
    // the button, while it still holds the focus.
    effect(() => {
      if (!this.loading() && this.error() && !this.renderRows().length) return;
      const button = untracked(this.retryEl)?.nativeElement;
      if (!button?.matches(':focus')) return;
      afterNextRender(
        () => {
          const scroll = this.scrollEl()?.nativeElement;
          if (scroll) wrRestoreFocus(scroll);
        },
        { injector: this.injector }
      );
    });

    // Re-measure whenever the columns or their rendered widths change. Tables
    // with no pinned column skip the observer entirely.
    effect(onCleanup => {
      const cells = this.headerCells();
      const cols = this.displayColumns();
      if (!cols.some(c => c.column.pin)) {
        this.pins.set({ left: new Map(), right: new Map(), leftEdge: null, rightEdge: null });
        return;
      }
      if (!isPlatformBrowser(this.platformId) || typeof ResizeObserver === 'undefined') {
        this.measurePins(cols, cells);
        return;
      }
      const observer = new ResizeObserver(() => this.measurePins(cols, cells));
      for (const cell of cells) observer.observe(cell.nativeElement);
      this.measurePins(cols, cells);
      onCleanup(() => observer.disconnect());
    });

    // Reset resize state when the column KEY SET changes (added/removed/renamed)
    // so a stale frozen width can't collapse a new column under the latched
    // fixed layout. Keyed on sorted keys, not object identity (which churns).
    // Also drops the virtual freeze so activation effect (A), registered after
    // this, re-establishes it from the fresh natural widths.
    effect(() => {
      const keys = Object.keys(this.columns()).sort().join('\n');
      if (keys === this.lastColumnKeys) return;
      this.lastColumnKeys = keys;
      this.resizeWidths.set(new Map());
      this.fixedLayout.set(false);
      this.virtualFixed.set(false);
      this.editHold = null;
      this.editHeld.set(false);
    });

    // (A) Virtual activation: freeze the natural column widths BEFORE fixed
    // layout applies (so there's no jump), then switch to fixed and measure the
    // row height. Tracks columns so a structural change re-freshes the widths —
    // registered AFTER the key-set reset above, so this freeze wins the tie.
    effect(() => {
      const active = this.virtualized();
      this.displayColumns(); // re-run on a structural column change
      // Both view queries are read TRACKED, and that is the whole point: a
      // constructor effect's first run happens before the view's first update
      // pass, so reading them inside `untracked` meant this ran once against an
      // empty DOM — no header cells to freeze, no row to measure — and never
      // again on a statically-configured table. The row height then silently
      // stayed on the 40px fallback and the column widths were never captured.
      const cells = this.headerCells();
      const scroll = this.scrollEl();
      if (!active) {
        this.virtualFixed.set(false);
        return;
      }
      if (!isPlatformBrowser(this.platformId)) return;
      if (cells.length === 0 || !scroll) return; // the view is not up yet; this re-runs when it is
      untracked(() => {
        // Captured while still auto-layout = natural widths, except that a column squeezed
        // under its `width` by a narrow box gets it back, and the table scrolls.
        this.freezeColumnWidths(true);
        this.virtualFixed.set(true); // now fixed, with those exact widths (no jump)
        if (this.rowHeight() === 0) this.measureRow(scroll.nativeElement);
      });
    });

    // A measured row height goes stale when `size` moves the cell padding, when
    // `rowHeight` returns to automatic, and is missing while the table had no
    // rows: measure again once the view has rendered the change. The first run
    // only records where the table starts; the activation effect measures that.
    let measuredFor: string | undefined;
    effect(() => {
      const key = `${this.size()}|${this.rowHeight() === 0}|${(this.rows()?.length ?? 0) > 0}`;
      if (measuredFor === undefined || measuredFor === key) {
        measuredFor = key;
        return;
      }
      measuredFor = key;
      if (!isPlatformBrowser(this.platformId)) return;
      if (!untracked(() => this.virtualized()) || untracked(() => this.rowHeight()) !== 0) return;
      // The rows are held at the old height through `--wr-table-row-h`: let go of
      // it for the render that measures, or the measure reads the old height back.
      this.remeasuring.set(true);
      afterNextRender(
        () => {
          const scrollBox = this.scrollEl()?.nativeElement;
          if (scrollBox) this.measureRow(scrollBox);
          this.remeasuring.set(false);
        },
        { injector: this.injector }
      );
    });

    // (B) Scroll + viewport observer — attached ONLY when virtual + browser, so
    // a non-virtual table gets no scroll listener / no per-scroll change detection.
    effect(onCleanup => {
      const el = this.scrollEl()?.nativeElement;
      if (!el || !this.virtualized() || !isPlatformBrowser(this.platformId)) return;
      let raf = 0;
      const onScroll = (): void => {
        if (raf) return;
        raf = requestAnimationFrame(() => {
          raf = 0;
          this.scrollTop.set(el.scrollTop);
        });
      };
      el.addEventListener('scroll', onScroll, { passive: true });
      // Measured after the render, never here: the box may not wear its height
      // cap yet, and its full content height would window every row at once.
      const measure = (): void => this.viewportPx.set(el.clientHeight);
      const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
      if (ro) ro.observe(el);
      else afterNextRender(measure, { injector: this.injector });
      onCleanup(() => {
        el.removeEventListener('scroll', onScroll);
        if (raf) cancelAnimationFrame(raf);
        ro?.disconnect();
      });
    });

    // (C) The sticky header and footer cover the edges of the scroll area, so
    // their heights become its scroll padding.
    effect(onCleanup => {
      const head = this.headEl()?.nativeElement;
      const foot = this.footEl()?.nativeElement;
      const setEdges = (next: { head: number | null; foot: number | null }): void => {
        const prev = untracked(this.stickyEdges);
        if (prev.head !== next.head || prev.foot !== next.foot) this.stickyEdges.set(next);
      };
      if (!head || !this.scrollable() || !isPlatformBrowser(this.platformId) || typeof ResizeObserver === 'undefined') {
        setEdges({ head: null, foot: null });
        return;
      }
      // A header hidden by card mode measures 0, which is no height to pad by.
      const px = (el: HTMLElement | undefined): number | null => (el && el.offsetHeight > 0 ? el.offsetHeight : null);
      const measure = (): void => setEdges({ head: px(head), foot: px(foot) });
      const observer = new ResizeObserver(measure);
      observer.observe(head);
      if (foot) observer.observe(foot);
      measure();
      onCleanup(() => observer.disconnect());
    });

    // (D) The titles stick under the group row, at its height.
    effect(onCleanup => {
      const row = this.headGroupsEl()?.nativeElement;
      if (!row || !this.scrollable() || !isPlatformBrowser(this.platformId) || typeof ResizeObserver === 'undefined') {
        this.headGroupHeight.set(null);
        return;
      }
      const measure = (): void => {
        const height = row.getBoundingClientRect().height;
        this.headGroupHeight.set(height > 0 ? height : null);
      };
      const observer = new ResizeObserver(measure);
      observer.observe(row);
      measure();
      onCleanup(() => observer.disconnect());
    });

    // (E) The empty label centres on the visible width of the scroll box, not on
    // a table wider than it.
    effect(onCleanup => {
      const el = this.scrollEl()?.nativeElement;
      if (
        !el ||
        this.loading() ||
        this.renderRows().length ||
        !isPlatformBrowser(this.platformId) ||
        typeof ResizeObserver === 'undefined'
      ) {
        this.emptyWidth.set(null);
        return;
      }
      const measure = (): void => this.emptyWidth.set(el.clientWidth);
      const observer = new ResizeObserver(measure);
      observer.observe(el);
      measure();
      onCleanup(() => observer.disconnect());
    });

    // (D) A pinned edge casts its shadow only over content hidden behind it, so
    // the scroll area reports which inline sides it overflows on.
    effect(onCleanup => {
      const el = this.scrollEl()?.nativeElement;
      const table = el?.firstElementChild;
      if (
        !el ||
        !table ||
        !this.hasPins() ||
        !isPlatformBrowser(this.platformId) ||
        typeof ResizeObserver === 'undefined'
      ) {
        this.setOverflow(false, false);
        return;
      }
      let raf = 0;
      const measure = (): void => {
        // `scrollLeft` runs from 0 down to a negative end under RTL, so its
        // magnitude is the distance from the start in either direction. One
        // pixel of slack absorbs the rounding of fractional column widths.
        const offset = Math.abs(el.scrollLeft);
        this.setOverflow(offset > 1, el.scrollWidth - el.clientWidth - offset > 1);
      };
      const onScroll = (): void => {
        if (raf) return;
        raf = requestAnimationFrame(() => {
          raf = 0;
          measure();
        });
      };
      const observer = new ResizeObserver(measure);
      observer.observe(el);
      observer.observe(table);
      el.addEventListener('scroll', onScroll, { passive: true });
      measure();
      onCleanup(() => {
        observer.disconnect();
        el.removeEventListener('scroll', onScroll);
        if (raf) cancelAnimationFrame(raf);
      });
    });
  }

  private setOverflow(start: boolean, end: boolean): void {
    const prev = untracked(this.overflow);
    if (prev.start !== start || prev.end !== end) this.overflow.set({ start, end });
  }

  private measurePins(
    cols: readonly { key: string; column: WrTableColumn<T> }[],
    cells: readonly ElementRef<HTMLElement>[]
  ): void {
    const left = new Map<string, number>();
    const right = new Map<string, number>();
    let leftEdge: string | null = null;
    let rightEdge: string | null = null;

    let acc = 0;
    for (let i = 0; i < cols.length; i++) {
      if (cols[i].column.pin === 'left') {
        left.set(cols[i].key, acc);
        acc += cells[i]?.nativeElement.offsetWidth ?? 0;
        leftEdge = cols[i].key;
      }
    }
    acc = 0;
    for (let i = cols.length - 1; i >= 0; i--) {
      if (cols[i].column.pin === 'right') {
        right.set(cols[i].key, acc);
        acc += cells[i]?.nativeElement.offsetWidth ?? 0;
        rightEdge = cols[i].key;
      }
    }
    this.pins.set({ left, right, leftEdge, rightEdge });
  }

  /** Per column key. Rebuilt with the columns and the cell templates, never on a pin measurement, a resize or a hidden column. */
  private readonly cellContexts = computed(() => {
    this.cellMap();
    return new Map(
      this.orderedColumns().map(c => [c.key, new WeakMap<Record<string, unknown>, WrTableCellContext>()] as const)
    );
  });

  /**
   * {@link displayColumns} with the per-column half of every cell resolved
   * once. Apart from `displayColumns` because the pin effect reads that one
   * and writes `pins`, which this reads.
   *
   * `pin` keeps its physical name — it is public API — but the offsets are
   * LOGICAL. `measurePins()` accumulates in DOM order, which is start-to-end
   * semantics, and under `dir="rtl"` the column order mirrors: a `pin: 'left'`
   * column then sits at the physical right, where a `left: 0` sticky inset can
   * never catch it and the column just scrolls away.
   *
   * The class strings are the BEM class and the consumer's own, merged. One
   * binding rather than a static `class` beside a `[class]` — Angular does
   * merge the two, but `no-duplicate-attributes` refuses the shape, and a
   * reader should not have to know the merge rules to know what a cell ends up
   * with. The summary and group-footer cells take `align` only, on the body
   * cell's modifier, the way they already wear `__td--pin-*`: `column.class`
   * stays off them, as its docs say.
   */
  protected readonly cellColumns = computed<readonly CellColumn<T>[]>(() => {
    const contexts = this.cellContexts();
    const pins = this.pins();
    const templates = this.cellMap();
    const editors = this.editMap();
    const tableTruncate = this.truncate();
    const labelKey = this.labelColumnKey();
    const linkKey = this.linkColumnKey();
    const treeKey = this.treeColumnKey();
    return this.displayColumns().map(({ key, column }) => {
      const { align, pin } = column;
      // The table-wide cut never reaches an actions cell: it would clip the buttons and their rings.
      const truncates =
        (column.truncate === undefined ? (column.actions ? null : tableTruncate) : column.truncate) === 'tooltip';
      const tdClass = cellClasses('wr-table__td', column);
      return {
        key,
        column,
        thClass: cellClasses('wr-table__th', column),
        tdClass: truncates ? `${tdClass} wr-table__td--truncate` : tdClass,
        footClass: align ? `wr-table__foot-cell wr-table__td--align-${align}` : 'wr-table__foot-cell',
        pinned: !!pin,
        pinLeft: pin === 'left',
        pinRight: pin === 'right',
        edgeLeft: pins.leftEdge === key,
        edgeRight: pins.rightEdge === key,
        start: pins.left.get(key) ?? null,
        end: pins.right.get(key) ?? null,
        maxWidth: truncates ? (column.width ?? null) : null,
        actions: !!column.actions,
        label: key === labelKey,
        link: key === linkKey,
        tree: key === treeKey,
        template: templates.get(key),
        editTemplate: column.editable === false ? undefined : editors.get(key),
        contexts: contexts.get(key)!,
      };
    });
  });

  /**
   * The cells of the group row, `null` while no shown column has a `group`:
   * the header then stays one row. One cell per run of neighbours that share
   * a group and a pinned side.
   */
  protected readonly headGroups = computed<readonly HeadGroup[] | null>(() => {
    const cols = this.cellColumns();
    if (!cols.some(c => c.column.group)) return null;
    const cells: HeadGroup[] = [];
    for (const [index, col] of cols.entries()) {
      const label = col.column.group ?? null;
      const pin = col.column.pin ?? null;
      const last = cells.at(-1);
      if (last?.label === label && last.pin === pin) {
        cells[cells.length - 1] = {
          ...last,
          span: last.span + 1,
          cols: [...last.cols, index],
          edgeLeft: last.edgeLeft || col.edgeLeft,
          edgeRight: last.edgeRight || col.edgeRight,
          end: col.end,
        };
      } else {
        cells.push({
          key: col.key,
          label,
          pin,
          span: 1,
          cols: [index],
          edgeLeft: col.edgeLeft,
          edgeRight: col.edgeRight,
          start: col.start,
          end: col.end,
        });
      }
    }
    return cells;
  });

  /** Header rows, for the row numbers a virtualized table announces. */
  protected readonly headRows = computed<number>(() => (this.headGroups() ? 2 : 1));

  /** Measured height (px) of the group row, the sticky offset of the titles under it; `null` until measured. */
  protected readonly headGroupHeight = signal<number | null>(null);

  /** The `<col>` widths in px by column position, `null` for auto. A live resize wins; kept apart so a drag does not rebuild the cells. */
  protected readonly colWidths = computed<readonly (number | null)[]>(() => {
    const resized = this.resizeWidths();
    return this.displayColumns().map(({ key, column }) => resized.get(key) ?? column.width ?? null);
  });

  /**
   * Under `layout="fixed"`, the narrowest the table gets: the declared widths
   * plus a floor for each column without one. A fixed table as wide as its box
   * leaves such a column whatever the widths did not take, which on a phone is
   * nothing; with this the scroll area scrolls instead.
   */
  protected readonly fixedMinWidth = computed<string | null>(() => {
    if (this.layout() !== 'fixed') return null;
    const widths = this.colWidths();
    const floored = widths.filter(width => width === null).length;
    if (floored === 0) return null;
    const declared = widths.reduce<number>((sum, width) => sum + (width ?? 0), 0);
    const lead = (this.rowSelection() ? 1 : 0) + (this.expandable() ? 1 : 0);
    const parts = [`${declared}px`, `${floored} * ${FIXED_COLUMN_FLOOR}`];
    if (lead > 0) parts.push(`${lead} * ${LEAD_COLUMN_WIDTH}`);
    return `calc(${parts.join(' + ')})`;
  });

  private readonly hasPins = computed<boolean>(() => this.displayColumns().some(c => c.column.pin));

  /**
   * Whether columns are hidden past the start and the end of the scroll area,
   * the host's `wr-table--overflow-start` / `--overflow-end`. Only a table with
   * a pinned column measures it.
   */
  protected readonly overflow = signal<{ start: boolean; end: boolean }>({ start: false, end: false });

  // --- Header hints and truncated cells --------------------------------------

  /**
   * `'tooltip'` cuts every body cell to one line with an ellipsis and shows a
   * cut cell's full text in a tooltip on hover and focus; a cell that fits
   * shows none. A column's own `truncate` wins, and `null` there turns it off
   * for that column. A cell is cut only where its column cannot grow: give the
   * column a `width`, or the table a fixed layout (`layout="fixed"`, and a
   * resized or virtualized one has it).
   * @default null
   */
  readonly truncate = input<WrTableTruncate | null>(null);

  /**
   * How the columns are sized. `'auto'` lets the browser size each column to
   * its content. `'fixed'` keeps every column at its `width`, shares what is
   * left between the columns without one, and wraps the text of the header and
   * body cells: sorting or paging never moves a column. A column without a
   * `width` keeps at least 8rem, and a box narrower than that scrolls. A column's
   * `truncate` still cuts its cells to one line. Resizing works in both; a
   * virtualized table keeps its one-line rows.
   * @default 'auto'
   */
  readonly layout = input<WrTableLayout>('auto');

  /**
   * How tightly the cells are padded. `'sm'` is the compact table: it sets
   * `--wr-table-cell-padding-y` and `-x` tighter, for header, body
   * and footer cells alike. The app's density still multiplies both, so `sm`
   * is relative to it. Card mode keeps its own padding.
   * @default 'md'
   */
  readonly size = input<WrTableSize>('md');

  /**
   * A column's name for its controls: the title, the hint after it, or the hint
   * alone under an empty title.
   */
  protected headerName(column: WrTableColumn<T>): string {
    const { title, headerHint } = column;
    if (!headerHint) return title;
    return title ? `${title}, ${headerHint}` : headerHint;
  }

  /** Whether any column has something a tooltip could show. */
  private readonly hasTips = computed<boolean>(
    () =>
      this.truncate() === 'tooltip' ||
      this.displayColumns().some(c => !!c.column.headerHint || !!c.column.headerIcon || c.column.truncate === 'tooltip')
  );

  /**
   * The element the table's one tooltip is for, and its text. One `WrPopover`
   * for the whole table, created on the first hint or cut cell the pointer or
   * the focus reaches: a table of thousands of cells holds none before that.
   */
  protected readonly tip = signal<{ readonly el: HTMLElement; readonly text: string } | null>(null);

  private readonly modality = inject(InputModalityDetector);

  private onTipTarget(event: Event): void {
    // A focus the keyboard did not move (a click, a script handing it back)
    // shows no tooltip, as on any `wrPopover` tooltip.
    if (event.type === 'focusin' && this.modality.mostRecentModality !== 'keyboard') return;
    const host = this.hostEl.nativeElement;
    const cell = (event.target as Element).closest<HTMLElement>('.wr-table__th, .wr-table__td--truncate');
    // A table nested in a cell answers for its own cells.
    if (cell?.closest('.wr-table') !== host) return;
    let text = '';
    if (cell.classList.contains('wr-table__th')) {
      const index = this.headerCells().findIndex(th => th.nativeElement === cell);
      const column = this.displayColumns()[index]?.column;
      // An icon header draws no title, so its tooltip says it.
      text = (column?.headerIcon ? this.headerName(column) : column?.headerHint) ?? '';
    } else if (cell.scrollWidth > cell.clientWidth) {
      text = cell.textContent.trim();
    }
    const current = this.tip();
    if (!text) {
      if (current?.el === cell) this.tip.set(null);
    } else if (current?.el !== cell || current.text !== text) {
      this.tip.set({ el: cell, text });
    }
  }

  /** The row's class with the consumer's own, resolved through the `rowClass` predicate. */
  protected rowClasses(row: Record<string, unknown>, index: number, linked: boolean): string {
    const extra = this.rowClass()?.(row, index);
    let own = 'wr-table__tr';
    if (linked) own += ' wr-table__tr--link';
    if (this.rowClickBound()) own += ' wr-table__tr--clickable';
    return extra ? wrToClassList(own, extra).join(' ') : own;
  }

  // --- Column resizing ------------------------------------------------------

  private readonly resizeWidths = signal<ReadonlyMap<string, number>>(new Map());
  private resizeKey: string | null = null;
  private resizeStartX = 0;
  private resizeStartWidth = 0;
  private lastColumnKeys = '';

  /**
   * Once a column has been dragged, the table switches to fixed layout so the
   * `<col>` widths are honoured exactly (auto layout treats them as minimums).
   */
  protected readonly fixedLayout = signal(false);

  /**
   * Fixed layout held only while a cell edits, so an editor of another width
   * cannot move the columns. `editHold` keeps the widths in force before it, to
   * put back when the edit ends.
   */
  protected readonly editHeld = signal(false);
  private editHold: ReadonlyMap<string, number> | null = null;

  private holdWidthsForEdit(): void {
    if (this.fixedLayoutActive() || !isPlatformBrowser(this.platformId)) return;
    this.editHold = this.resizeWidths();
    this.freezeColumnWidths();
    this.editHeld.set(true);
  }

  private releaseEditHold(): void {
    if (!this.editHeld()) return;
    this.editHeld.set(false);
    // A resize that began during the edit made the layout fixed for good: its widths stay.
    if (this.editHold && !this.fixedLayout()) this.resizeWidths.set(this.editHold);
    this.editHold = null;
  }

  /**
   * The computed height, not `offsetHeight`: whole pixels drift the scroll on a long
   * list. Not the bounding box either, which a dialog's opening animation scales.
   */
  private measureRow(scroll: HTMLElement): void {
    const row = scroll.querySelector<HTMLElement>('.wr-table__tr');
    if (!row) return;
    const computed = Number.parseFloat(getComputedStyle(row).height);
    const height = computed > 0 ? computed : row.offsetHeight;
    if (height > 0) this.measuredRowPx.set(height);
  }

  /**
   * Freeze every column at its current rendered header width (skips frozen keys), or,
   * with `keepDeclared`, at its `width` if that is wider.
   */
  private freezeColumnWidths(keepDeclared = false): void {
    const cols = this.displayColumns();
    const cells = this.headerCells();
    const frozen = new Map(this.resizeWidths());
    for (let i = 0; i < cols.length; i++) {
      if (!frozen.has(cols[i].key)) {
        const width = cells[i]?.nativeElement.offsetWidth;
        if (width) frozen.set(cols[i].key, keepDeclared ? Math.max(width, cols[i].column.width ?? 0) : width);
      }
    }
    this.resizeWidths.set(frozen);
  }

  protected onResizeStart(event: PointerEvent, key: string, th: HTMLElement): void {
    event.preventDefault();
    event.stopPropagation();
    // Freeze every column at its current rendered width, then switch to fixed
    // layout — the drag then resizes precisely (both directions) without the
    // content-sized columns jumping.
    if (!this.fixedLayout()) {
      this.freezeColumnWidths();
      this.fixedLayout.set(true);
    }
    this.resizeKey = key;
    this.resizeStartX = event.clientX;
    this.resizeStartWidth = th.offsetWidth;
    (event.target as HTMLElement).setPointerCapture(event.pointerId);
  }

  /**
   * Pointer travel along the INLINE axis since the drag started, in px.
   *
   * The grip sits on each column's inline-END edge, so a column grows as the
   * pointer moves away from that column's start: rightward in LTR, leftward in
   * RTL. Signed here once rather than sprinkled through the width maths — and
   * this sign is the pair of `inset-inline-end` on `.wr-table__resize-handle`,
   * so the two must move together.
   */
  private resizeDelta(clientX: number): number {
    return this.isRtl() ? this.resizeStartX - clientX : clientX - this.resizeStartX;
  }

  protected onResizeMove(event: PointerEvent): void {
    if (this.resizeKey === null) return;
    const width = Math.max(48, this.resizeStartWidth + this.resizeDelta(event.clientX));
    this.resizeWidths.set(new Map(this.resizeWidths()).set(this.resizeKey, width));
  }

  protected onResizeEnd(event: PointerEvent): void {
    if (this.resizeKey === null) return;
    const target = event.target as HTMLElement;
    if (target.hasPointerCapture?.(event.pointerId)) target.releasePointerCapture(event.pointerId);
    this.resizeKey = null;
  }

  // --- Virtual scroll -------------------------------------------------------

  /** md-density fallback row height (px), used before measuring / on the server. */
  private static readonly FALLBACK_ROW_PX = 40;
  private static readonly FALLBACK_VIEWPORT_PX = 480;

  /** The `.wr-table__scroll` div (always in the template; only read when virtual). */
  private readonly scrollEl = viewChild<ElementRef<HTMLElement>>('scroll');
  private readonly headEl = viewChild<ElementRef<HTMLElement>>('head');
  private readonly headGroupsEl = viewChild<ElementRef<HTMLElement>>('headGroupsRow');
  private readonly footEl = viewChild<ElementRef<HTMLElement>>('foot');
  /** Live vertical scroll offset (px); 0 on the server / before first scroll. */
  private readonly scrollTop = signal(0);
  /** Measured viewport clientHeight (px); 0 until the browser observer fires. */
  private readonly viewportPx = signal(0);
  /** Measured first-row height (px) when `rowHeight` is auto; 0 until measured. */
  private readonly measuredRowPx = signal(0);
  /** True for the render that measures a row after a size change. */
  protected readonly remeasuring = signal(false);

  /**
   * `--wr-table-row-h` on a virtualized table, once a height is known: a given
   * `rowHeight` or a measured one. Unset while measuring, so a row is measured at
   * its own height and not at the fallback or at an older measure.
   */
  protected readonly rowHeightVar = computed(() =>
    this.virtualized() && !this.remeasuring() && (this.rowHeight() > 0 || this.measuredRowPx() > 0)
      ? this.effRowH()
      : null
  );
  /** Fixed layout forced ON by virtualization (distinct from the resize latch). */
  private readonly virtualFixed = signal(false);

  /** `virtualScroll` requested AND the data shape is safe to window. SSR-deterministic. */
  protected readonly virtualized = computed<boolean>(
    () =>
      this.virtualScroll() &&
      this.groupBy() === null && // group bands / subtotals are variable height
      !this.treeMode() && // expanding re-anchors the window; needs scroll anchoring first
      !this.expandable() && // an injected detail <tr> desyncs uniform offsets
      !this.responsive() && // card mode has no uniform row height
      this.currentPageSize() === 0 && // a visible pager owns chunking — the pager wins
      this.total() === null &&
      !!this.visibleItems()
  );

  /** Effective uniform row height (px). */
  protected readonly effRowH = computed<number>(() =>
    this.rowHeight() > 0 ? this.rowHeight() : this.measuredRowPx() || WrTable.FALLBACK_ROW_PX
  );

  /** Deterministic viewport px for SSR + first paint (numeric height, else fallback). */
  private readonly fallbackViewportPx = computed<number>(() => {
    const h = this.viewportHeight();
    return typeof h === 'number' ? h : WrTable.FALLBACK_VIEWPORT_PX;
  });

  /** The table scrolls vertically inside `.wr-table__scroll`, under a sticky header. */
  protected readonly scrollable = computed<boolean>(() => this.virtualized() || this.stickyHeader());

  protected readonly fillsParent = computed<boolean>(() => this.scrollable() && this.viewportHeight() === 'fill');

  /** `viewportHeight` as the value of `--wr-table-scroll-height`; `null` leaves the hook to the stylesheet. */
  protected readonly scrollHeight = computed<string | null>(() => {
    if (!this.scrollable() || this.fillsParent()) return null;
    const h = this.viewportHeight();
    return typeof h === 'number' ? `${h}px` : h;
  });

  /** Measured heights (px) of the sticky header and footer, which `scroll-padding` keeps clear; `null` until measured. */
  /** The scroll box's visible width while the empty row shows, else `null`. */
  protected readonly emptyWidth = signal<number | null>(null);
  protected readonly stickyEdges = signal<{ head: number | null; foot: number | null }>({ head: null, foot: null });

  /** Rendered window [start,end) + spacer pads (px). Pure math, O(1) per scroll frame. */
  protected readonly virtualWindow = computed<{ start: number; end: number; padTop: number; padBottom: number }>(
    () => {
      const total = this.renderRows().length;
      if (!this.virtualized() || total === 0) return { start: 0, end: total, padTop: 0, padBottom: 0 };
      const h = this.effRowH();
      const vp = this.viewportPx() || this.fallbackViewportPx();
      const over = this.overscan();
      // Clamp `first` to the last row: the window is a pure function of a pixel
      // offset, so if the row list shrinks while the user is scrolled deep — a
      // consumer filtering `items`, or a future hierarchy collapsing — `start`
      // overshoots `end` and `slice` returns nothing, leaving a blank body under a
      // spacer the old length's worth of pixels tall.
      const first = Math.min(Math.floor(this.scrollTop() / h), total - 1);
      // `+ 1` covers the partial row at the viewport's bottom edge: at overscan 0
      // with the scroll resting mid-row, `ceil(vp / h)` alone stops one row short.
      const count = Math.ceil(vp / h) + 1;
      const start = Math.max(0, first - over);
      const end = Math.min(total, first + count + over);
      return { start, end, padTop: start * h, padBottom: (total - end) * h };
    },
    {
      equal: (a, b) => a.start === b.start && a.end === b.end && a.padTop === b.padTop && a.padBottom === b.padBottom,
    }
  );

  /** Flat index of the first rendered window row (for `aria-rowindex`). */
  protected readonly windowStart = computed<number>(() => this.virtualWindow().start);

  /** Rows placed in `<tbody>`. SAME array instance as `renderRows()` when off → byte-identical DOM. */
  protected readonly windowRows = computed<readonly RenderRow[]>(() => {
    if (!this.virtualized()) return this.renderRows();
    const { start, end } = this.virtualWindow();
    return this.renderRows().slice(start, end);
  });

  /** Whether the columns hold their widths: `layout="fixed"`, a resize latch, virtualization or an edit hold. */
  protected readonly fixedLayoutActive = computed<boolean>(
    () => this.layout() === 'fixed' || this.fixedLayout() || this.virtualFixed() || this.editHeld()
  );

  /**
   * The fixed layout that also cuts every cell to one line, `.wr-table__table--fixed`.
   * A virtualized body needs it for its row height. A resize or an edit hold
   * takes it only over `layout="auto"`, where the cells did not wrap before.
   */
  protected readonly clippedLayout = computed<boolean>(
    () => this.virtualFixed() || (this.layout() !== 'fixed' && (this.fixedLayout() || this.editHeld()))
  );

  /** Scroll a flat row index to the top of the virtual viewport. No-op on the server / when not virtual. */
  scrollToRow(index: number, behavior: ScrollBehavior = 'auto'): void {
    if (!isPlatformBrowser(this.platformId) || !this.virtualized()) return;
    this.scrollEl()?.nativeElement.scrollTo({ top: Math.max(0, index) * this.effRowH(), behavior });
  }

  protected onColumnDrop(event: CdkDragDrop<unknown>): void {
    // An Escape-cancelled drag still ends in a drop, which must change nothing.
    if (this.dragCancelled) {
      this.dragCancelled = false;
      return;
    }
    if (event.previousIndex === event.currentIndex) return;
    const shown = this.displayColumns().map(c => c.key);
    const slots = new Set(shown);
    moveItemInArray(shown, event.previousIndex, event.currentIndex);
    // A hidden column keeps its place: the visible ones are dealt back into
    // the slots they held.
    let next = 0;
    this.columnOrder.set(this.orderedColumns().map(c => (slots.has(c.key) ? shown[next++] : c.key)));
    this.readerChanges.update(n => n + 1);
  }

  /**
   * Keep pinned columns anchored — a drop can't land on a pinned column's slot,
   * so a scrollable column can't be dragged into the frozen region at either edge.
   *
   * The index the CDK hands over is a slot in the pointer sweep it does along
   * the header, and that sweep is always left-to-right (`SingleAxisSortStrategy`
   * caches item rects sorted by `clientRect.left`). `displayColumns()` is DOM
   * order, which under `dir="rtl"` runs the other way — so without the mirror
   * the guard is asked about the column at the opposite end of the header, and
   * a drop lands on the pinned one it was meant to protect.
   *
   * The drop event itself needs no such mapping: `previousIndex` /
   * `currentIndex` come from `getItemIndex`, which the CDK already un-mirrors
   * back to DOM order.
   */
  protected readonly sortPredicate = (index: number): boolean => this.slotOpen(index);

  /**
   * The one rule for a header slot, in the CDK's left-to-right sweep order: it
   * is open unless a pinned column holds it. The drop guard and the drag cursor
   * both ask it, so they cannot disagree.
   */
  private slotOpen(index: number): boolean {
    const cols = this.displayColumns();
    const slot = this.isRtl() ? cols.length - 1 - index : index;
    return !cols[slot]?.column.pin;
  }

  // --- Column drag cursor ---------------------------------------------------

  private readonly doc = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  /** Sweep-order `[left, right]` of each header slot, measured when a drag starts. */
  private dragSlots: readonly (readonly [number, number])[] = [];
  private dragInList = false;
  private dragActive = false;
  private dragCancelled = false;
  private stopDragCancel: (() => void) | null = null;
  /** The dragged column's current slot in DOM order, kept by the CDK's `sorted` event. */
  private dragOwn = -1;
  // A table destroyed mid-drag never gets its `cdkDragEnded`.
  private readonly clearDragCursor = this.destroyRef.onDestroy(() => {
    this.stopDragCancel?.();
    if (this.dragActive) this.setDragCursor(null);
  });

  /**
   * The pointer cursor of a column drag lives on `<html>`: the CDK preview has
   * `pointer-events: none`, so the cursor is whatever sits under it, and a class
   * on the root is the only place that covers the whole page, margins included
   * (`<body>` ends where its content does).
   */
  private setDragCursor(state: 'allowed' | 'blocked' | null): void {
    const list = this.doc.documentElement.classList;
    list.toggle('wr-table-dragging', state !== null);
    list.toggle('wr-table-dragging--allowed', state === 'allowed');
    list.toggle('wr-table-dragging--blocked', state === 'blocked');
  }

  protected onColumnDragStart(event: CdkDragStart): void {
    if (!isPlatformBrowser(this.platformId) || !this.reorderable()) return;
    const source = event.source.element.nativeElement;
    // The CDK hides the source and leaves a placeholder where it stood.
    const rects = this.headerCells().map(ref => {
      const el = ref.nativeElement === source ? event.source.getPlaceholderElement() : ref.nativeElement;
      const { left, right } = el.getBoundingClientRect();
      return [left, right] as const;
    });
    this.dragSlots = rects.sort((a, b) => a[0] - b[0]);
    this.dragOwn = this.headerCells().findIndex(ref => ref.nativeElement === source);
    this.dragInList = true;
    this.dragActive = true;
    this.dragCancelled = false;
    this.setDragCursor('blocked');
    this.stopDragCancel?.();
    this.stopDragCancel = wrWatchDragCancel(this.doc, event.event, () => {
      this.dragCancelled = true;
      this.onColumnDragEnd();
    });
  }

  protected onColumnDragMoved(event: CdkDragMove): void {
    if (!this.dragActive || !this.dragInList) return;
    const x = event.pointerPosition.x;
    const slot = this.dragSlots.findIndex(([left, right]) => x >= left && x < right);
    const own = this.isRtl() ? this.dragSlots.length - 1 - this.dragOwn : this.dragOwn;
    this.setDragCursor(slot >= 0 && slot !== own && this.slotOpen(slot) ? 'allowed' : 'blocked');
  }

  protected onColumnListSorted(event: CdkDragSortEvent): void {
    this.dragOwn = event.currentIndex;
  }

  protected onColumnListEntered(): void {
    this.dragInList = true;
  }

  protected onColumnListExited(): void {
    if (!this.dragActive) return;
    this.dragInList = false;
    this.setDragCursor('blocked');
  }

  protected onColumnDragEnd(): void {
    this.stopDragCancel?.();
    this.stopDragCancel = null;
    this.dragActive = false;
    this.setDragCursor(null);
  }

  // --- Row selection --------------------------------------------------------

  private rowKeyOf(row: Record<string, unknown>): unknown {
    const rk = this.rowKey();
    if (typeof rk === 'function') return rk(row);
    if (typeof rk === 'string') return row[rk];
    return row;
  }

  /** Keys of the rows on the current page — the select-all scope. */
  /**
   * Scope of the header select-all: the rows currently ON SCREEN. In tree mode
   * that is every VISIBLE node — a collapsed subtree is not on screen and is not
   * swept in, which keeps the checkbox honest about what it just did.
   */
  protected readonly pageRowKeys = computed<readonly unknown[]>(() =>
    // `renderRows()` in EVERY mode, not only tree: it is the list that reaches the
    // screen. Reading `visibleItems()` outside tree mode swept in the rows of a
    // COLLAPSED group — invisible rows, silently selected, which is exactly what
    // the paragraph above promises does not happen.
    this.renderRows()
      .filter((entry): entry is Extract<RenderRow, { kind: 'row' }> => entry.kind === 'row')
      .map(entry => this.rowKeyOf(entry.row))
  );

  /**
   * The header select-all's keys: {@link pageRowKeys}, or under
   * `selectAllScope="all"` the keys every page would put on screen.
   */
  protected readonly selectAllKeys = computed<ReadonlySet<unknown>>(() => {
    const rows = this.rows();
    if (this.selectAllScope() !== 'all' || this.total() !== null || !rows) return new Set(this.pageRowKeys());
    if (this.treeMode()) {
      return new Set(
        this.flattenForest(rows).flatMap(entry => (entry.kind === 'row' ? [this.rowKeyOf(entry.row)] : []))
      );
    }
    const by = this.groupBy();
    if (by === null) return new Set(rows.map(row => this.rowKeyOf(row)));
    const collapsed = new Set(this.collapsedGroups());
    return new Set(
      rows.filter(row => !collapsed.has(typeof by === 'function' ? by(row) : row[by])).map(row => this.rowKeyOf(row))
    );
  });

  protected isRowSelected(row: Record<string, unknown>): boolean {
    return this.selectionSet().has(this.rowKeyOf(row));
  }

  /** Every row in the select-all scope selected (drives the header checkbox). */
  protected readonly allSelected = computed<boolean>(() => {
    const keys = this.selectAllKeys();
    if (keys.size === 0) return false;
    const sel = this.selectionSet();
    for (const key of keys) if (!sel.has(key)) return false;
    return true;
  });

  /** Some but not all selected (drives the header indeterminate). */
  protected readonly someSelected = computed<boolean>(() => {
    if (this.allSelected()) return false;
    const sel = this.selectionSet();
    for (const key of this.selectAllKeys()) if (sel.has(key)) return true;
    return false;
  });

  protected toggleRow(row: Record<string, unknown>, checked: boolean): void {
    const key = this.rowKeyOf(row);
    if (this.rowSelection() === 'single') {
      this.selection.set(checked ? [key] : []);
      return;
    }
    const sel = this.selection();
    this.selection.set(checked ? [...sel, key] : sel.filter(k => k !== key));
  }

  /** Add (or remove) a set of row keys from the selection in one update. */
  private applySelection(keys: Iterable<unknown>, checked: boolean): void {
    const sel = this.selection();
    if (checked) {
      const merged = new Set(sel);
      for (const key of keys) merged.add(key);
      this.selection.set([...merged]);
    } else {
      const drop = new Set(keys);
      this.selection.set(sel.filter(k => !drop.has(k)));
    }
  }

  protected toggleAll(checked: boolean): void {
    this.applySelection(this.selectAllKeys(), checked);
  }

  // --- Selection bar ---------------------------------------------------------

  private readonly selectionBarTpl = contentChild(WrTableSelectionBar);
  private readonly selectionBarEl = viewChild<ElementRef<HTMLElement>>('selectionBarEl');
  private readonly retryEl = viewChild<ElementRef<HTMLButtonElement>, ElementRef<HTMLButtonElement>>('retryButton', {
    read: ElementRef,
  });
  private readonly selectCell = viewChild<ElementRef<HTMLElement>>('selectCell');

  /** Whether a `[wrTableSelectionBar]` template was projected. */
  protected readonly hasSelectionBar = computed<boolean>(() => !!this.selectionBarTpl());

  /** The bar's template while rows are selected, `null` while the bar is away. */
  protected readonly selectionBar = computed<TemplateRef<WrTableSelectionContext> | null>(() =>
    this.selection().length > 0 ? (this.selectionBarTpl()?.template ?? null) : null
  );

  /** The header's measured height in px for the bar to match; `null` until measured. */
  protected readonly selectionBarHeight = signal<number | null>(null);

  protected readonly selectionBarInset = signal<number | null>(null);

  protected readonly selectionCountText = computed<string>(() => {
    const count = this.selection().length;
    const own = this.selectedLabel();
    return own === null ? this.selectedText({ count }) : own.replace(/\{\{\s*count\s*\}\}/g, String(count));
  });

  protected readonly selectionContext = computed<WrTableSelectionContext>(() => ({
    $implicit: this.selectedRows(),
    count: this.selection().length,
    clear: () => this.clearSelection(),
    scope: this.selectAllScope() === 'all' && this.total() === null ? 'all' : 'page',
  }));

  /**
   * Empty the selection. When the focus is in the selection bar, which leaves
   * with the last selected row, it moves to the table.
   */
  clearSelection(): void {
    this.selection.set([]);
  }

  /** Focus the first control of the table: a selection checkbox, else the scroll area. */
  private focusTable(): void {
    const host = this.hostEl.nativeElement;
    const target =
      host.querySelector<HTMLElement>(
        '.wr-table__th--select input:not(:disabled), .wr-table__td--select input:not(:disabled)'
      ) ?? this.scrollEl()?.nativeElement;
    target?.focus();
  }

  // --- Row expansion --------------------------------------------------------

  private readonly expandTpl = contentChild(WrTableExpand);

  /** Whether the expand column shows (a `[wrTableExpand]` template was projected). */
  /**
   * Tree mode is on when `childrenKey` is set AND grouping is not. Grouping wins
   * deliberately: `groupBy` buckets a flat list and a forest has none, so rather
   * than half-support the pair the hierarchy is ignored while a group is set.
   */
  protected readonly treeMode = computed<boolean>(() => this.childrenKey() !== null && this.groupBy() === null);

  /** Detail rows and tree rows both own the row's disclosure — tree mode wins. */
  protected readonly expandable = computed<boolean>(() => !this.treeMode() && !!this.expandTpl());

  /** The column that carries the indent + toggle — named, else whichever renders first. */
  protected readonly treeColumnKey = computed<string | null>(() => {
    if (!this.treeMode()) return null;
    const shown = this.displayColumns();
    const named = this.treeColumn();
    // A hidden tree column hands the toggle to the first one drawn.
    return named !== null && shown.some(c => c.key === named) ? named : (shown[0]?.key ?? null);
  });

  /** This row's children, whatever shape `childrenKey` names. */
  private childrenOf(row: Record<string, unknown>, searched = true): readonly Record<string, unknown>[] {
    const kept = searched ? this.searched().kids : null;
    if (kept) return kept.get(row) ?? [];
    const ck = this.childrenKey();
    if (ck === null) return [];
    const raw = typeof ck === 'function' ? ck(row) : row[ck];
    return Array.isArray(raw) ? (raw as readonly Record<string, unknown>[]) : [];
  }

  /**
   * Depth-first flatten of the forest, descending only into open parents.
   * `seen` is path-scoped rather than global: the same row legitimately appearing
   * under two parents is fine, a row appearing under itself is a cycle and would
   * otherwise hang the walk.
   */
  private flattenForest(roots: readonly Record<string, unknown>[]): readonly RenderRow[] {
    const open = this.expandedSet();
    const out: RenderRow[] = [];

    const walk = (
      rows: readonly Record<string, unknown>[],
      depth: number,
      prefix: string,
      seen: ReadonlySet<unknown>
    ): void => {
      rows.forEach((row, i) => {
        const key = this.rowKeyOf(row);
        if (seen.has(key)) return;
        const children = this.childrenOf(row);
        const parent = children.length > 0;
        const isOpen = parent && open.has(key);
        out.push({
          kind: 'row',
          id: `${prefix}r${i}`,
          track: `${prefix}r${i}`,
          row,
          depth,
          parent,
          open: parent ? isOpen : null,
          posinset: i + 1,
          setsize: rows.length,
        });
        if (isOpen) walk(children, depth + 1, `${prefix}r${i}-`, new Set(seen).add(key));
      });
    };

    walk(roots, 0, '', new Set());
    return out;
  }

  /** Every node in the forest, depth-first — what selection and CSV must see. */
  private allTreeRows(searched = true): readonly Record<string, unknown>[] {
    const out: Record<string, unknown>[] = [];
    const walk = (rows: readonly Record<string, unknown>[], seen: ReadonlySet<unknown>): void => {
      for (const row of rows) {
        const key = this.rowKeyOf(row);
        if (seen.has(key)) continue;
        out.push(row);
        const children = this.childrenOf(row, searched);
        if (children.length > 0) walk(children, new Set(seen).add(key));
      }
    };
    walk((searched ? this.rows() : this.source()) ?? [], new Set());
    return out;
  }

  /** Open / close one parent row. */
  protected toggleTreeRow(row: Record<string, unknown>): void {
    const key = this.rowKeyOf(row);
    const open = this.expanded();
    this.expanded.set(open.includes(key) ? open.filter(k => k !== key) : [...open, key]);
  }

  /** Open every parent in the forest. */
  expandAllRows(): void {
    this.expanded.set(
      this.allTreeRows()
        .filter(row => this.childrenOf(row).length > 0)
        .map(row => this.rowKeyOf(row))
    );
  }

  /** Close every parent. */
  collapseAllRows(): void {
    this.expanded.set([]);
  }

  // --- Treegrid keyboard (row focus) -----------------------------------------
  //
  // The APG treegrid's row-focus model: the ROWS are the items. One row holds the
  // tab stop (roving `tabindex`), the arrows move between visible rows and open or
  // close branches, and the controls inside a row — its checkbox, its toggle, a
  // cell template's buttons — keep their own tab stops, so Tab walks from the row
  // into them. A `treegrid` promises this; announcing the role without it left a
  // keyboard user on a structure only the mouse could travel.
  //
  // A flat table has none of it on purpose: it announces the native `table` role,
  // which promises no keyboard model of its own.

  /** Every body `<tr>` holding data, in DOM order — 1:1 with {@link treeRows} in tree mode. */
  private readonly rowEls = viewChildren<ElementRef<HTMLTableRowElement>>('rowEl');

  /**
   * The row the keyboard last stood on, by `rowKey` — so the tab stop stays on
   * the same row through a sort or a refetch, where a position would not.
   * Wrapped, because a row's key may itself be `null` or `undefined`.
   */
  private readonly activeRow = signal<{ readonly key: unknown } | null>(null);

  /** The rendered tree rows, in the order the arrows travel. Empty outside tree mode. */
  private readonly treeRows = computed<readonly Extract<RenderRow, { kind: 'row' }>[]>(() =>
    this.treeMode()
      ? this.renderRows().filter((entry): entry is Extract<RenderRow, { kind: 'row' }> => entry.kind === 'row')
      : []
  );

  /**
   * Id of the row holding the tab stop: the active row while it is on screen,
   * else the first row. Collapsing a branch around the active row, or a refetch
   * that drops it, must not leave the grid with no tab stop at all — that is a
   * widget the keyboard can no longer enter.
   */
  protected readonly tabStopRowId = computed<string | null>(() => {
    const rows = this.treeRows();
    const active = this.activeRow();
    if (active) {
      const hit = rows.find(entry => this.rowKeyOf(entry.row) === active.key);
      if (hit) return hit.id;
    }
    return rows[0]?.id ?? null;
  });

  /**
   * Focus entering a row from anywhere — a click, Tab into one of its controls —
   * makes that row the tab stop, so Shift+Tab out of a row's checkbox lands on
   * its own row rather than skipping past it to the previous row's controls.
   */
  protected onTreeFocusin(event: FocusEvent): void {
    if (!this.treeMode()) return;
    const target = event.target as Node | null;
    const index = this.rowEls().findIndex(el => target !== null && el.nativeElement.contains(target));
    const entry = this.treeRows()[index];
    if (entry) this.activeRow.set({ key: this.rowKeyOf(entry.row) });
  }

  /**
   * The row-focus keys. Acts only when the ROW itself has focus: an arrow pressed
   * inside a cell's own control — a text field, a select — belongs to that
   * control, and stealing it would break the control.
   */
  protected onTreeKeydown(event: KeyboardEvent): void {
    if (!this.treeMode() || event.altKey || event.metaKey || event.shiftKey) return;
    const rows = this.treeRows();
    const els = this.rowEls();
    // The two lists disagree only between a branch opening or closing and the
    // render that draws it — a few milliseconds in which a position in one is not
    // the same row in the other. A key that lands there waits for the next one
    // rather than moving to the wrong row.
    if (els.length !== rows.length) return;
    const index = els.findIndex(el => el.nativeElement === event.target);
    const entry = rows[index];
    if (!entry) return;

    const key = this.inlineKey(event.key);
    // Ctrl is only meaningful with Home / End (the APG's "first row" chord);
    // with anything else it is someone else's shortcut.
    if (event.ctrlKey && key !== WR_KEYS.HOME && key !== WR_KEYS.END) return;

    switch (key) {
      case WR_KEYS.ARROW_DOWN:
        this.focusTreeRow(Math.min(index + 1, rows.length - 1));
        break;
      case WR_KEYS.ARROW_UP:
        this.focusTreeRow(Math.max(index - 1, 0));
        break;
      case WR_KEYS.HOME:
        this.focusTreeRow(0);
        break;
      case WR_KEYS.END:
        this.focusTreeRow(rows.length - 1);
        break;
      case WR_KEYS.ARROW_RIGHT:
        // Closed: open it, and stay. Open: step down into the first child, which
        // the depth-first flatten always puts on the very next row.
        if (!entry.parent) break;
        if (!entry.open) this.toggleTreeRow(entry.row);
        else if (rows[index + 1]?.depth === entry.depth + 1) this.focusTreeRow(index + 1);
        break;
      case WR_KEYS.ARROW_LEFT:
        // Open: close it, and stay. Closed or a leaf: climb to the parent, which
        // is the nearest row above that sits one level up.
        if (entry.open) {
          this.toggleTreeRow(entry.row);
          break;
        }
        for (let i = index - 1; i >= 0; i--) {
          if (rows[i].depth === entry.depth - 1) {
            this.focusTreeRow(i);
            break;
          }
        }
        break;
      case WR_KEYS.ENTER: {
        // A linked row follows its link, as a click on the anchor does.
        const anchor = this.rowLinks().has(entry.row)
          ? els[index].nativeElement.querySelector<HTMLElement>(':scope > td > .wr-table__row-link')
          : null;
        if (anchor) {
          anchor.click();
          break;
        }
        if (!this.rowSelection()) return;
        this.toggleRow(entry.row, !this.isRowSelected(entry.row));
        break;
      }
      case WR_KEYS.SPACE:
        // Selection is the row's own action when the table offers one. Without
        // it the keys do nothing, rather than guessing at a default.
        if (!this.rowSelection()) return;
        this.toggleRow(entry.row, !this.isRowSelected(entry.row));
        break;
      default:
        return;
    }
    event.preventDefault();
  }

  /**
   * The APG gives ArrowRight the job of opening a branch and ArrowLeft of closing
   * it, because the children indent rightward. Under `dir="rtl"` they indent
   * leftward and the two swap, the way `wr-tree` swaps them.
   */
  private inlineKey(key: string): string {
    if (!this.isRtl()) return key;
    if (key === WR_KEYS.ARROW_RIGHT) return WR_KEYS.ARROW_LEFT;
    if (key === WR_KEYS.ARROW_LEFT) return WR_KEYS.ARROW_RIGHT;
    return key;
  }

  /**
   * Move the tab stop to a tree row, and focus it in the same keystroke.
   *
   * Synchronous on purpose, and safe to be: every row these keys pick — a
   * sibling, the first child of an OPEN row, the parent — is already rendered,
   * and a `tabindex="-1"` row takes focus from script. The render that follows
   * only moves the `tabindex="0"`. Deferring the focus to `afterNextRender`
   * cost one change-detection pass per key — about 25ms on the docs page in a
   * dev build — and a held arrow key outran it, each repeat acting on the row
   * focus had not yet left.
   */
  private focusTreeRow(index: number): void {
    const entry = this.treeRows()[index];
    if (!entry) return;
    this.activeRow.set({ key: this.rowKeyOf(entry.row) });
    this.rowEls()[index]?.nativeElement.focus({ focusVisible: true });
  }

  // --- Inline editing ---------------------------------------------------------
  //
  // An edit template turns the table into a `grid` (a tree stays a `treegrid`):
  // one data cell holds the tab stop, the arrows, Home and End move between the
  // rendered data cells, and Enter, F2, a double click or a typed character put
  // an editable cell's editor in its place. The header, the selection boxes and
  // a cell template's own controls keep their tab stops, as the tree rows do.

  /**
   * Vetoes the edit of single cells: called with the row and the column key,
   * `false` keeps that cell read-only. Asked only for a column that has a
   * `[wrTableEditCell]` template and does not say `editable: false`.
   */
  readonly editable = input<WrTableEditable<T> | null>(null);

  /**
   * Emits when a cell edit commits with a value other than the cell's own. The
   * table does not write it: update the data behind `items` in the handler.
   */
  readonly cellEdit = output<WrTableCellEdit<T>>();

  /** The edit in flight. One cell edits at a time. */
  protected readonly editing = signal<CellEdit | null>(null);

  /** Whether any column has an editor: the table is then a grid of focusable cells. */
  protected readonly editGrid = computed<boolean>(() => {
    const editors = this.editMap();
    return editors.size > 0 && this.orderedColumns().some(c => c.column.editable !== false && editors.has(c.key));
  });

  /** The rendered data rows, 1:1 with {@link rowEls}. */
  private readonly dataRows = computed<readonly Extract<RenderRow, { kind: 'row' }>[]>(() =>
    this.windowRows().filter((entry): entry is Extract<RenderRow, { kind: 'row' }> => entry.kind === 'row')
  );

  /** The cell the keyboard last stood on, by `rowKey` and column key. */
  private readonly activeCell = signal<{ readonly row: unknown; readonly key: string } | null>(null);

  /**
   * The grid's one tab stop: the active cell while it is on screen, else the
   * first data cell. `null` in a tree, where the row holds the tab stop.
   */
  private readonly tabStopCell = computed<{ readonly id: string; readonly key: string } | null>(() => {
    if (!this.editGrid() || this.treeMode()) return null;
    const rows = this.dataRows();
    const columns = this.cellColumns();
    const active = this.activeCell();
    if (active && columns.some(c => c.key === active.key)) {
      const hit = rows.find(entry => this.rowKeyOf(entry.row) === active.row);
      if (hit) return { id: hit.id, key: active.key };
    }
    return rows.length && columns.length ? { id: rows[0].id, key: columns[0].key } : null;
  });

  protected cellEditable(row: Record<string, unknown>, col: CellColumn<T>): boolean {
    return !!col.editTemplate && (this.editable()?.(row as T, col.key) ?? true);
  }

  /**
   * A data cell's `tabindex` in an editable table. In a tree the tab-stop
   * row's editable cells are tab stops, so Tab walks from the row into them.
   */
  protected cellTabindex(entry: Extract<RenderRow, { kind: 'row' }>, col: CellColumn<T>): 0 | -1 {
    if (this.treeMode()) return entry.id === this.tabStopRowId() && this.cellEditable(entry.row, col) ? 0 : -1;
    const stop = this.tabStopCell();
    return stop?.id === entry.id && stop.key === col.key ? 0 : -1;
  }

  /** The data cell an event came from, with its row and column. */
  private cellAt(
    target: EventTarget | null
  ): { td: HTMLTableCellElement; row: Record<string, unknown>; col: CellColumn<T> } | null {
    const td = target instanceof Element ? target.closest<HTMLTableCellElement>('.wr-table__td') : null;
    // A table nested in a cell answers for its own cells.
    if (td?.closest('.wr-table') !== this.hostEl.nativeElement) return null;
    const index = this.rowEls().findIndex(el => el.nativeElement === td.parentElement);
    const entry = this.dataRows()[index];
    const col = this.cellColumns()[td.cellIndex - this.leadingCols()];
    return entry && col ? { td, row: entry.row, col } : null;
  }

  protected onCellFocusin(event: FocusEvent): void {
    if (!this.editGrid()) return;
    const cell = this.cellAt(event.target);
    if (cell) this.activeCell.set({ row: this.rowKeyOf(cell.row), key: cell.col.key });
  }

  protected onCellDblclick(event: MouseEvent): void {
    if (!this.editGrid()) return;
    const cell = this.cellAt(event.target);
    if (cell) this.startEdit(cell.row, cell.col, cell.td);
  }

  protected onCellKeydown(event: KeyboardEvent): void {
    if (!this.editGrid() || event.defaultPrevented || wrIsComposing(event)) return;
    const edit = this.editing();
    if (edit) {
      if (edit.td.contains(event.target as Node)) this.onEditorKeydown(event, edit);
      return;
    }
    // Only a key pressed on the cell itself: one pressed in a control a cell
    // template drew belongs to that control.
    const cell = (event.target as Element).classList.contains('wr-table__td') ? this.cellAt(event.target) : null;
    if (!cell || event.altKey || event.metaKey) return;
    const key = this.inlineKey(event.key);
    const plain = !event.ctrlKey && !event.shiftKey;
    if (plain && (key === WR_KEYS.ENTER || key === 'F2')) {
      if (!this.startEdit(cell.row, cell.col, cell.td)) return;
    } else if (key !== WR_KEYS.SPACE && wrIsPrintableKey(event)) {
      if (!this.startEdit(cell.row, cell.col, cell.td, event.key)) return;
    } else if (event.shiftKey || !this.moveCellFocus(cell.td, key, event.ctrlKey)) {
      return;
    }
    event.preventDefault();
  }

  /** Arrow, Home and End on a focused cell. Ctrl is the first or last row's chord. */
  private moveCellFocus(td: HTMLTableCellElement, key: string, ctrl: boolean): boolean {
    if (ctrl && key !== WR_KEYS.HOME && key !== WR_KEYS.END) return false;
    const rows = this.rowEls().map(el => el.nativeElement);
    const tr = td.parentElement as HTMLTableRowElement;
    const row = rows.indexOf(tr);
    const first = this.leadingCols();
    const last = tr.cells.length - 1;
    let target: HTMLElement | undefined;
    switch (key) {
      case WR_KEYS.ARROW_RIGHT:
        target = tr.cells[Math.min(td.cellIndex + 1, last)];
        break;
      case WR_KEYS.ARROW_LEFT:
        target = tr.cells[Math.max(td.cellIndex - 1, first)];
        break;
      case WR_KEYS.ARROW_DOWN:
        target = rows[row + 1]?.cells[td.cellIndex];
        break;
      case WR_KEYS.ARROW_UP:
        target = rows[row - 1]?.cells[td.cellIndex];
        break;
      case WR_KEYS.HOME:
        target = (ctrl ? rows[0] : tr).cells[first];
        break;
      case WR_KEYS.END:
        target = (ctrl ? rows[rows.length - 1] : tr).cells[last];
        break;
      default:
        return false;
    }
    target?.focus({ focusVisible: true });
    return true;
  }

  private onEditorKeydown(event: KeyboardEvent, edit: CellEdit): void {
    if (event.altKey || event.metaKey || event.ctrlKey) return;
    const target = event.target as HTMLElement;
    // Escape and Enter go to the editor's open popup first (a select's panel).
    const popup = event.key !== WR_KEYS.TAB && !!target.closest('[aria-expanded="true"]');
    if (popup) return;
    if (event.key === WR_KEYS.ESCAPE) {
      this.endEdit(false, true);
    } else if (event.key === WR_KEYS.ENTER) {
      // Enter is a line break in a multi-line editor.
      if (event.shiftKey || target.tagName === 'TEXTAREA' || target.isContentEditable) return;
      this.endEdit(true, true);
    } else if (event.key === WR_KEYS.TAB) {
      this.endEdit(true, true);
      this.editableSibling(edit, event.shiftKey ? -1 : 1)?.focus({ focusVisible: true });
    } else {
      return;
    }
    event.preventDefault();
    // An Escape that ended the edit must not also close the dialog around the table.
    event.stopPropagation();
  }

  /** The next or previous editable cell of the edited row. */
  private editableSibling(edit: CellEdit, step: 1 | -1): HTMLElement | undefined {
    const columns = this.cellColumns();
    const tr = edit.td.parentElement as HTMLTableRowElement;
    let index = columns.findIndex(c => c.key === edit.key) + step;
    while (columns[index] && !this.cellEditable(edit.row(), columns[index])) index += step;
    return columns[index] ? tr.cells[index + this.leadingCols()] : undefined;
  }

  /**
   * Put a cell's editor in its place and move focus into it. `typed` is the
   * character that started the edit: it replaces the content of a text field.
   */
  private startEdit(row: Record<string, unknown>, col: CellColumn<T>, td: HTMLElement, typed?: string): boolean {
    if (!this.cellEditable(row, col)) return false;
    const current = untracked(this.editing);
    if (current?.row() === row && current.key === col.key) return true;
    this.endEdit(true, false);
    this.holdWidthsForEdit();
    const previous = row[col.key];
    const pending = signal(previous);
    const record = signal(row);
    const live = (): boolean => untracked(this.editing) === edit;
    const edit: CellEdit = {
      row: record,
      track: this.dataRows().find(entry => entry.row === row)?.track,
      key: col.key,
      td,
      previous,
      pending,
      context: {
        get $implicit(): unknown {
          return pending();
        },
        get row(): Record<string, unknown> {
          return record();
        },
        column: col.column as WrTableEditCellContext['column'],
        set: value => pending.set(value),
        commit: value => {
          if (!live()) return;
          pending.set(value);
          this.endEdit(true, true, false);
        },
        cancel: () => {
          if (live()) this.endEdit(false, true);
        },
      },
    };
    this.editing.set(edit);
    afterNextRender(
      () => {
        if (!live()) return;
        const field = td.querySelector<HTMLElement>(EDITOR_FOCUSABLE);
        field?.focus();
        if (typed === undefined) return;
        if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) {
          field.value = typed;
          field.dispatchEvent(new Event('input', { bubbles: true }));
        }
      },
      { injector: this.injector }
    );
    return true;
  }

  /**
   * End the edit in flight. `commit` emits `cellEdit` when the pending value
   * differs from the cell's. `focus` hands focus back to the cell: always, or
   * (`'inside'`) only when the editor held it. Either way a field that held
   * focus is blurred first when `flush` is set, for a control that publishes
   * its value on blur.
   */
  private endEdit(commit: boolean, focus: boolean | 'inside', flush = commit): void {
    const edit = untracked(this.editing);
    if (!edit) return;
    const active = edit.td.ownerDocument.activeElement;
    const held = active instanceof HTMLElement && active !== edit.td && edit.td.contains(active);
    if (flush && held) active.blur();
    // The blur may have ended it from the template.
    if (untracked(this.editing) !== edit) return;
    this.editing.set(null);
    this.releaseEditHold();
    if (focus === 'inside' ? held && edit.td.isConnected : focus) edit.td.focus();
    const value = untracked(edit.pending);
    if (commit && !Object.is(value, edit.previous)) {
      this.cellEdit.emit({ row: untracked(edit.row) as T, key: edit.key, value, previous: edit.previous });
    }
  }

  /** Leading control columns — selection + expand. */
  protected readonly leadingCols = computed<number>(() => (this.rowSelection() ? 1 : 0) + (this.expandable() ? 1 : 0));

  /** Total rendered columns (data + leading), for detail-row / empty colspans. */
  protected readonly totalCols = computed<number>(() => this.displayColumns().length + this.leadingCols());

  protected expandTemplate(): TemplateRef<WrTableExpandContext> | undefined {
    return this.expandTpl()?.template;
  }

  private readonly expandedSet = computed(() => new Set(this.expanded()));

  protected isExpanded(row: Record<string, unknown>): boolean {
    return this.expandedSet().has(this.rowKeyOf(row));
  }

  protected toggleExpand(row: Record<string, unknown>): void {
    const key = this.rowKeyOf(row);
    const set = this.expanded();
    this.expanded.set(set.includes(key) ? set.filter(k => k !== key) : [...set, key]);
  }

  private readonly expandContexts = new WeakMap<Record<string, unknown>, WrTableExpandContext>();

  protected expandContext(row: Record<string, unknown>): WrTableExpandContext {
    let context = this.expandContexts.get(row);
    if (!context) {
      context = { $implicit: row, row };
      this.expandContexts.set(row, context);
    }
    return context;
  }

  // --- Summary row ----------------------------------------------------------

  /** Whether any column defines a `summary` (so the footer row shows). */
  protected readonly hasSummary = computed<boolean>(() =>
    this.displayColumns().some(c => c.column.summary !== undefined)
  );

  /** Per-column footer values, computed over `items` (the current page in server mode). */
  private readonly summaries = computed<ReadonlyMap<string, unknown>>(() => {
    // Every node in tree mode, not just the roots — a headcount that ignored
    // children would be wrong in the obvious way.
    const rows = this.datasetRows();
    const map = new Map<string, unknown>();
    for (const [key, col] of Object.entries(this.columns())) {
      if (col.summary !== undefined) map.set(key, this.computeSummary(col.summary, rows, key, WR_TABLE_TOTAL_SCOPE));
    }
    return map;
  });

  protected summaryFor(key: string): unknown {
    return this.summaries().get(key) ?? '';
  }

  // --- Row grouping ---------------------------------------------------------

  private readonly groupTpl = contentChild(WrTableGroupHeader);

  protected groupTemplate(): TemplateRef<WrTableGroupContext> | undefined {
    return this.groupTpl()?.template;
  }

  /**
   * Rows on the current page bucketed by `groupBy`, in first-appearance order.
   * Depends only on `visibleItems()` + `groupBy` (not on collapse / summary), so
   * a collapse toggle never re-buckets. The ungrouped path returns one synthetic
   * bucket holding the same array instance `visibleItems()` returned.
   */
  private readonly groupBuckets = computed<readonly { value: unknown; rows: readonly Record<string, unknown>[] }[]>(
    () => {
      const rows = this.visibleItems() ?? [];
      const by = this.groupBy();
      if (by === null) return [{ value: WR_TABLE_UNGROUPED, rows }];
      const buckets = Map.groupBy(rows, row => (typeof by === 'function' ? by(row) : row[by]));
      return Array.from(buckets, ([value, groupRows]) => ({ value, rows: groupRows }));
    }
  );

  /**
   * The flat `<tbody>` render list. Ungrouped it is exactly today's rows in
   * order (the rendered elements are unchanged; only the `@for` track identity
   * moves to a stable id). Returns `[]` for nullish rows, and reads nothing about
   * `loading()` — suppressing the "no data" row under the spinner is the
   * template's job, not this one's.
   */
  protected readonly renderRows = computed<readonly RenderRow[]>(() => {
    const rows = this.visibleItems();
    if (!rows) return [];
    const buckets = this.groupBuckets();

    if (this.groupBy() === null) {
      const roots = buckets[0].rows;
      if (this.treeMode()) return this.trackByRecord(this.flattenForest(roots));
      return this.trackByRecord(roots.map((row, i) => flatRow(row, `r${i}`, i + 1, roots.length)));
    }

    const collapsed = new Set(this.collapsedGroups());
    const summaryCols =
      this.groupSummary() && this.hasSummary()
        ? Object.entries(this.columns()).filter(([, c]) => c.summary !== undefined)
        : [];

    const out: RenderRow[] = [];
    buckets.forEach((bucket, gi) => {
      const isCollapsed = collapsed.has(bucket.value);
      const label = this.groupLabelOf(bucket.value);
      const group: WrTableGroupContext = {
        $implicit: bucket.value,
        value: bucket.value,
        label,
        rows: bucket.rows,
        count: bucket.rows.length,
        collapsed: isCollapsed,
        index: gi,
        toggle: () => this.toggleGroupCollapse(bucket.value),
      };
      out.push({ kind: 'group', id: `g${gi}`, track: `g${gi}`, group });
      if (isCollapsed) return;
      bucket.rows.forEach((row, ri) => out.push(flatRow(row, `g${gi}r${ri}`, ri + 1, bucket.rows.length)));
      if (summaryCols.length) {
        const summaries = new Map<string, unknown>();
        const context: WrTableSummaryContext = { scope: 'group', group };
        for (const [key, col] of summaryCols) {
          summaries.set(key, this.computeSummary(col.summary!, bucket.rows, key, context));
        }
        out.push({ kind: 'group-foot', id: `g${gi}f`, track: `g${gi}f`, summaries });
      }
    });
    return this.trackByRecord(out);
  });

  /** Objects no row key can equal, one pair per group value: its header's and its footer's. */
  private readonly groupTracks = new Map<unknown, readonly [object, object]>();

  /**
   * Under `rowKey` a row keeps its DOM, with the focus, the open popup and the
   * state inside it, wherever its record goes. Without one it stays in place.
   */
  private trackByRecord(entries: readonly RenderRow[]): readonly RenderRow[] {
    if (this.rowKey() === null) return entries;
    const taken = new Set<unknown>();
    let group: readonly [object, object] = [{}, {}];
    return entries.map(entry => {
      if (entry.kind === 'group-foot') return { ...entry, track: group[1] };
      if (entry.kind === 'group') {
        group = this.groupTracks.get(entry.group.value) ?? [{}, {}];
        this.groupTracks.set(entry.group.value, group);
        return { ...entry, track: group[0] };
      }
      // A key already taken falls back to the object, and a repeated object to the place.
      let track: unknown = this.rowKeyOf(entry.row) ?? entry.row;
      if (taken.has(track)) track = taken.has(entry.row) ? Symbol.for(`wr-table ${entry.id}`) : entry.row;
      taken.add(track);
      return { ...entry, track };
    });
  }

  /** Default band label — the primitive as text, `'—'` for empty, JSON for objects. */
  private groupLabelOf(value: unknown): string {
    if (value == null || value === '') return '—';
    if (typeof value === 'string') return value;
    if (typeof value === 'number' || typeof value === 'bigint' || typeof value === 'boolean') return String(value);
    // Objects / symbols / functions aren't the documented contract (groupBy
    // should return a primitive, like rowKey); format gracefully anyway.
    try {
      return JSON.stringify(value) ?? '—';
    } catch {
      return '—';
    }
  }

  protected toggleGroupCollapse(value: unknown): void {
    const set = this.collapsedGroups();
    this.collapsedGroups.set(set.includes(value) ? set.filter(v => v !== value) : [...set, value]);
  }

  /** Collapse every group on the current page. No-op when `groupBy` is unset. */
  collapseAllGroups(): void {
    if (this.groupBy() === null) return;
    this.collapsedGroups.set(this.groupBuckets().map(b => b.value));
  }

  /** Expand every group. */
  expandAllGroups(): void {
    this.collapsedGroups.set([]);
  }

  // --- Group selection (memoized Set; reuses the row-selection primitive) ----

  /** Memoized selection as a Set — O(1) membership for row + group + select-all checks. */
  private readonly selectionSet = computed<ReadonlySet<unknown>>(() => new Set(this.selection()));

  protected groupChecked(rows: readonly Record<string, unknown>[]): boolean {
    if (rows.length === 0) return false;
    const sel = this.selectionSet();
    return rows.every(r => sel.has(this.rowKeyOf(r)));
  }

  protected groupIndeterminate(rows: readonly Record<string, unknown>[]): boolean {
    const sel = this.selectionSet();
    return rows.some(r => sel.has(this.rowKeyOf(r))) && !this.groupChecked(rows);
  }

  protected toggleGroupSelection(rows: readonly Record<string, unknown>[], checked: boolean): void {
    this.applySelection(
      rows.map(r => this.rowKeyOf(r)),
      checked
    );
  }

  // --- CSV export -----------------------------------------------------------

  /**
   * Build the table as an RFC-4180 CSV string — a header row from the column
   * titles, then one row per item in the current column order. A cell is what
   * the plain cell shows: the column's `empty` for a missing value, its
   * `format` over the value, else the raw value. A `[wrTableCell]` template is
   * not run, so a column drawn by one exports its `format` or its data. An
   * `actions` column has no data and is left out.
   *
   * Covers the current `items`, so in server-side mode (`total` set) it
   * exports the current page, while client-side pagination exports every page.
   *
   * Returns the string; use `exportCsv()` when you want it downloaded as a file.
   *
   * @example
   * ```ts
   * const csv = this.table().toCsv({ delimiter: ';' });
   * ```
   */
  toCsv(options: WrTableCsvOptions = {}): string {
    const delimiter = options.delimiter ?? ',';
    const escapeFormulas = options.escapeFormulas ?? true;
    const cols = this.displayColumns().filter(col => !col.column.actions);
    const rows = options.selectedOnly ? this.selectedRows() : this.datasetRows();
    const text = (value: unknown): string => {
      if (value == null) return '';
      if (typeof value === 'string') return value;
      if (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint') return String(value);
      if (value instanceof Date) return Number.isNaN(value.getTime()) ? '' : value.toISOString();
      try {
        return JSON.stringify(value) ?? '';
      } catch {
        // Circular structures and nested bigints throw — never fail the export over one cell.
        return '';
      }
    };
    // Spreadsheets evaluate a cell starting with these, so a string that can
    // hold row data is neutralized into text. A number or an `empty` placeholder
    // of `-` is left alone.
    const field = (s: string, data: boolean): string => {
      if (data && escapeFormulas && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
      return s.includes(delimiter) || /["\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const lines = [cols.map(col => field(col.column.title, true)).join(delimiter)];
    for (const row of rows) {
      lines.push(
        cols
          .map(col => {
            const value = row[col.key];
            if (noValue(value)) return field(col.column.empty ?? '', false);
            const { format } = col.column;
            if (!format) return field(text(value), typeof value === 'string' && !CSV_FIGURE.test(value));
            // `format` can read anything on the row, whatever type the value is.
            const shown = format(value, row as T);
            return field(shown, !CSV_FIGURE.test(shown));
          })
          .join(delimiter)
      );
    }
    return lines.join('\r\n');
  }

  /** Download the table as a CSV file. No-op on the server. */
  exportCsv(options: WrTableCsvOptions = {}): void {
    if (!isPlatformBrowser(this.platformId)) return;
    // Lead with a BOM so Excel reads the file as UTF-8.
    const blob = new Blob([`\uFEFF${this.toCsv(options)}`], { type: 'text/csv;charset=utf-8;' });
    wrDownloadBlob(blob, options.filename ?? 'table.csv');
  }

  /**
   * Every row of the dataset. Flat that is `items`; in tree mode it is the whole
   * forest depth-first, so selection, CSV and the grand summary count children
   * instead of silently reporting roots only.
   */
  private datasetRows(): readonly Record<string, unknown>[] {
    return this.treeMode() ? this.allTreeRows() : (this.rows() ?? []);
  }

  private selectedRows(): readonly Record<string, unknown>[] {
    // The whole selection, rows a search hides included: the bar counts them too.
    const keys = new Set(this.selection());
    const all = this.treeMode() ? this.allTreeRows(false) : (this.source() ?? []);
    return all.filter(row => keys.has(this.rowKeyOf(row)));
  }

  private computeSummary(
    kind: WrTableSummary,
    rows: readonly Record<string, unknown>[],
    key: string,
    context: WrTableSummaryContext
  ): unknown {
    // The context is the only thing that tells a subtotal from the grand total:
    // with one group on screen both are handed the same rows.
    if (typeof kind === 'function') return kind(rows, context);
    // Drop empty/nullish cells first — `Number('')`/`Number(null)` are 0 and
    // would otherwise skew the aggregate.
    const values = rows.map(row => row[key]).filter(v => v != null && v !== '');
    if (kind === 'count') return values.length;
    // A column of decimal strings is summed as digits, never as doubles:
    // `'0.1' + '0.2'` is `'0.3'`. One string in the column is enough, so a
    // number mixed in is read exactly too; an all-number column keeps the
    // engine's arithmetic and its output.
    if (values.some(v => typeof v === 'string')) return decimalSummary(kind, values);
    const nums = values.map(Number).filter(Number.isFinite);
    if (nums.length === 0) return '';
    const sum = nums.reduce((a, b) => a + b, 0);
    switch (kind) {
      case 'sum':
        return sum;
      case 'avg':
        return Math.round((sum / nums.length) * 100) / 100;
      // Reduced rather than spread: a summary aggregates the WHOLE dataset (or a
      // whole group bucket), not the page, and `Math.min(...nums)` throws
      // `RangeError: Maximum call stack size exceeded` past ~125k arguments — out
      // of a `computed()` during change detection, which stops the table
      // rendering. `nums` is non-empty and finite by here, so a seedless reduce is
      // safe, and it agrees with `Math.min`/`Math.max` on everything a summary
      // renders (they differ only on the sign of a zero tie).
      case 'min':
        return nums.reduce((a, b) => (b < a ? b : a));
      case 'max':
        return nums.reduce((a, b) => (b > a ? b : a));
      default:
        return '';
    }
  }

  protected directionFor(key: string): WrTableSortDirection {
    return this.sort().find(s => s.key === key)?.direction ?? null;
  }

  /** The keys that actually sort, in application order — an entry with no direction does not. */
  private readonly activeSortKeys = computed<readonly string[]>(() =>
    this.sort()
      .filter(s => s.direction)
      .map(s => s.key)
  );

  /**
   * `aria-sort` for a column header, per the WAI-ARIA table pattern. Only a
   * sortable column gets the attribute at all: on a plain column it would claim
   * the header is sortable when it is not.
   *
   * Only the PRIMARY key announces a direction. ARIA asks for `aria-sort` on one
   * header at a time, and a screen reader that hears "ascending" on two columns
   * has no way to learn which one orders the rows — the secondary key only
   * breaks ties inside the first. So every other sortable column, a secondary
   * key included, says `none`, and its place in the order is drawn instead (see
   * {@link sortOrderFor}).
   */
  protected ariaSortFor(key: string, sortable: boolean | undefined): 'ascending' | 'descending' | 'none' | null {
    if (!sortable) return null;
    if (this.activeSortKeys()[0] !== key) return 'none';
    const dir = this.directionFor(key);
    return dir === 'asc' ? 'ascending' : dir === 'desc' ? 'descending' : 'none';
  }

  /**
   * A sorted column's 1-based place in a MULTI-column sort, drawn beside its
   * indicator — `null` while one column or none sorts, where a lone "1" would
   * say nothing the arrow does not.
   */
  protected sortOrderFor(key: string): number | null {
    const keys = this.activeSortKeys();
    if (keys.length < 2) return null;
    const at = keys.indexOf(key);
    return at < 0 ? null : at + 1;
  }

  /**
   * A click anywhere in a sortable header cell sorts, as a click on its sort
   * button does. A control in the cell keeps its own click: the sort button
   * (which cycles by itself), the filter trigger, the resize handle.
   */
  protected onHeaderClick(event: MouseEvent, key: string, sortable: boolean | undefined): void {
    if (!sortable) return;
    const th = event.currentTarget as Element;
    const control = (event.target as Element).closest(HEADER_CLICK_IGNORE);
    if (control && control !== th && th.contains(control)) return;
    this.cycleSort(key);
  }

  protected cycleSort(key: string): void {
    const current = this.directionFor(key);
    const next: WrTableSortDirection = current === null ? 'asc' : current === 'asc' ? 'desc' : null;

    // A flip keeps the column's place in the order: the first entry is the
    // primary key, and reversing it is not a new sort. A new column joins at
    // the end; one cycled back to unsorted leaves.
    const list = this.sort().slice();
    const at = list.findIndex(s => s.key === key);
    if (next === null) list.splice(at, 1);
    else if (at === -1) list.push({ key, direction: next });
    else list[at] = { key, direction: next };
    this.sort.set(list);
    this.readerChanges.update(n => n + 1);
  }

  protected onFilter(key: string, items: readonly WrTableFilterItem[]): void {
    this.restoredFilters.delete(key);
    this.filterChange.emit({ key, items });
    this.readerChanges.update(n => n + 1);
  }

  protected onColumnFilter(key: string, value: unknown): void {
    const { [key]: previous, ...rest } = this.filterValues();
    const next = noFilterValue(value) ? null : value;
    if (Object.is(previous ?? null, next)) return;
    this.filterValues.set(next === null ? rest : { ...rest, [key]: next });
    this.filterChange.emit({ key, items: [], value: next });
    this.readerChanges.update(n => n + 1);
  }

  protected cellContext(item: Record<string, unknown>, col: CellColumn<T>): WrTableCellContext {
    let context = col.contexts.get(item);
    if (!context) {
      context = new CellContext(item, col.column as WrTableCellContext['column'], col.key);
      col.contexts.set(item, context);
    }
    return context;
  }

  /**
   * What a plain cell shows: the column's `empty` for a missing value, its
   * `format` over the value, else the value itself. A cell template takes
   * this path's place entirely (see table.html).
   */
  protected cellText(item: Record<string, unknown>, key: string, column: WrTableColumn<T>): unknown {
    const value = item[key];
    if (noValue(value)) return column.empty ?? '';
    return column.format ? column.format(value, item as T) : value;
  }
}
