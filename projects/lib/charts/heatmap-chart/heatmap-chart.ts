/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { coerceBooleanProperty, coerceNumberProperty } from '@angular/cdk/coercion';
import { NgTemplateOutlet, isPlatformBrowser } from '@angular/common';
import {
  Component,
  DestroyRef,
  type ElementRef,
  LOCALE_ID,
  PLATFORM_ID,
  ViewEncapsulation,
  afterNextRender,
  afterRenderEffect,
  computed,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';

import { WrChartScale, type WrChartLegendPosition } from 'ngwr/charts/chart-legend';
import {
  WrChartState,
  WrChartTable,
  type WrChartTableData,
  useChartNumbers,
  useChartSize,
  useChartState,
  wrChartNumberFormat,
  wrChartRound,
} from 'ngwr/charts/core';
import { useI18nText } from 'ngwr/i18n';
import { useChartTooltip, wrCoerceChartTooltip } from 'ngwr/popover';
import { wrClamp, wrCheckStyles, type WrChartLoadingMode } from 'ngwr/utils';

import type { WrHeatmapMatrix } from './types';

/** The scale's bounds: the lowest and the highest value a level is drawn for. */
interface Scale {
  readonly min: number;
  readonly max: number;
}

/**
 * Which column names are drawn: every `every`-th, from the first, up to `last`. The rest
 * are in the markup still, drawn nowhere.
 */
interface Thinning {
  readonly every: number;
  readonly last: number;
}

/** Every name drawn: what the chart starts with, and keeps on the server and in jsdom. */
const ALL_NAMES: Thinning = { every: 1, last: Number.POSITIVE_INFINITY };

/** One cell as the chart draws it. */
interface Cell {
  readonly row: number;
  readonly column: number;
  /** Its value, or `null` for an empty cell: no data, which is not zero. */
  readonly value: number | null;
  /**
   * Its level as a place on the scale, from 0 (the lowest level) to 1 (the colour itself),
   * rounded so the inline style stays short. `null` for an empty cell.
   */
  readonly level: number | null;
  /** Its level's paint, a step of the sequential scale or a mix of two. `null` for an empty cell. */
  readonly paint: string | null;
  /** The number printed in the cell with `showValues`, compact from a thousand; `''` when it prints none. */
  readonly text: string;
}

/**
 * The steps of the sequential scale a level is painted from, lowest first: the chart's own
 * hooks, which the stylesheet points at `--wr-chart-seq-1` to `-5`. Written out, so each
 * hook is read by name.
 */
const STEPS = [
  'var(--wr-heatmap-chart-step-1)',
  'var(--wr-heatmap-chart-step-2)',
  'var(--wr-heatmap-chart-step-3)',
  'var(--wr-heatmap-chart-step-4)',
  'var(--wr-heatmap-chart-step-5)',
] as const;

/**
 * The paint of a level at `place` on the scale, 0 to 1: the step of the sequential scale
 * it lands on, or between two steps a mix of them in the share it sits at. With the five
 * `levels` of the default each level IS a step, `--wr-chart-seq-1` to `-5` unless the
 * chart is given a colour of its own; with more levels than steps the ones between are
 * mixed, so ten levels are still ten paints.
 */
function paintAt(place: number): string {
  const at = wrClamp(place, 0, 1) * (STEPS.length - 1);
  const lower = Math.min(STEPS.length - 2, Math.floor(at + 1e-9));
  const share = wrChartRound((at - lower) * 100, 2);
  const from = STEPS[lower];
  const to = STEPS[lower + 1];
  if (share <= 0) return from;
  if (share >= 100) return to;
  return `color-mix(in srgb, ${to} ${share}%, ${from})`;
}

/** A value as the scale reads it: a finite number, or `null` for an empty cell. */
const valueOf = (raw: unknown): number | null => (typeof raw === 'number' && Number.isFinite(raw) ? raw : null);

/** A bound input: a finite number, or `null` for "from the data". */
const boundOf = (v: unknown): number | null => {
  if (v === null || v === undefined || v === '') return null;
  const value = coerceNumberProperty(v, Number.NaN);
  return Number.isFinite(value) ? value : null;
};

/** A level to four decimals, with `-0` folded to `0`, so the inline style stays short. */
const short = (value: number): number => wrChartRound(value, 4);

/**
 * Heatmap chart: a matrix of values, a row per category on one side and a column per
 * category on the other, each cell painted a level of one colour by its value. For where
 * two categories meet — weekday by hour, region by month, feature by release. For a year
 * of days, `<wr-calendar-heatmap>` lays them out as a calendar. HTML and CSS only — no
 * external dependency.
 *
 * @example
 * ```html
 * <wr-heatmap-chart
 *   [rows]="['Mon', 'Tue', 'Wed']"
 *   [columns]="['Morning', 'Afternoon', 'Evening']"
 *   [data]="[
 *     [12, 30, 8],
 *     [18, null, 11],
 *     [9, 41, 15]
 *   ]"
 *   showValues
 * />
 * ```
 *
 * **The scale.** It runs from `min` to `max`, each the data's own unless given, and is cut
 * into `levels` equal bands. A cell takes its band's level, painted from the chart
 * theme's sequential scale: `--wr-chart-seq-1`, a tint of the first palette colour, for
 * the lowest, up to `--wr-chart-seq-5`, the colour itself, for the highest. Five levels
 * are the five steps; more are mixed between two steps. `color` paints the same five
 * steps from a colour of the chart's own. Every cell carries a faint edge, so the lowest
 * level still reads as a cell on a dark surface. A value outside a given `min` or `max`
 * takes the end level; the tooltip and the data table still give its own figure. A scale
 * key (`legendPosition`: under the matrix, over it or beside it) keys the levels from
 * the scale's minimum to its maximum. A scale with no span — every value the same, an
 * all-zero matrix included — has one level, the lowest, and the key shows that one.
 *
 * **Empty, loading, error.** A matrix with no row or no column keeps a box and says
 * "No data"; `loading` and `error` put their own message over the row and column names
 * in place of the cells.
 *
 * **An empty cell is no data, never zero.** A `null`, a value that is not a finite number,
 * or one a shorter row does not reach is drawn hatched and outlined, not as the lowest
 * level, and the legend keys it while any cell is empty (`noDataLabel`).
 *
 * **Colour is the only thing that encodes a value here, by nature** — a heatmap is a
 * picture of where the values are high and low, and its levels are told apart by
 * lightness alone. So the value has a second channel in TEXT: `showValues` prints each
 * number in its cell, where it fits, and `dataTable` renders the whole matrix as a table a
 * screen reader walks. With neither, say what the chart shows in `ariaLabel`. A printed
 * value is black or white, whichever reads better on its own cell, the pick the theme's
 * `-contrast` tokens make.
 *
 * **What a screen reader gets.** The cells are one named `role="img"`; the row and column
 * names are real text beside it, and the legend is hidden, as an axis' ticks are on every
 * chart here. The numbers are in text only in the tooltip, which is pointer only, and in
 * the table `dataTable` renders. No part of the chart is a tab stop.
 *
 * **Names that do not fit.** Where the column names are wider than their columns — an hour
 * per column, on a phone — the chart draws every second, third or later name, the first
 * included, each starting at its own column, and leaves the rest out of sight: measured in
 * the browser after render and again whenever the chart is resized. The names left out
 * are still read by a screen reader, and the tooltip and the data table name every column.
 * A row name is cut with an ellipsis at `--wr-heatmap-chart-row-label-max-width`.
 *
 * The matrix follows `direction`, the way a table does: under RTL the row names are on
 * the right and the first column is the rightmost.
 *
 * @see https://ngwr.dev/charts/heatmap-chart
 */
@Component({
  selector: 'wr-heatmap-chart',
  templateUrl: './heatmap-chart.html',
  encapsulation: ViewEncapsulation.None,
  host: {
    // `wr-chart--legend`: the shared rule that keeps the scale key's room from the matrix.
    class: 'wr-heatmap-chart wr-chart--legend',
    '[class.wr-chart--legend-side]': 'legendShown() && legendSide()',
    // A colour of the chart's own for the highest level, which the stylesheet then steps
    // the lower ones from. Without one the levels are the chart theme's sequential scale.
    '[class.wr-heatmap-chart--tinted]': 'color() !== null',
    '[style.--wr-heatmap-chart-scale-color]': 'color()',
  },
  imports: [NgTemplateOutlet, WrChartScale, WrChartState, WrChartTable],
})
export class WrHeatmapChart {
  /**
   * The values, rows × columns: one array per row, in the order of `rows`, each with one
   * value per column, in the order of `columns`. A `null`, a value that is not a finite
   * number, or one past the end of a shorter row is an EMPTY cell — no data, drawn hatched
   * and outlined rather than as the lowest level.
   */
  readonly data = input<WrHeatmapMatrix>([]);

  /**
   * The rows' names, top to bottom, beside the matrix at inline start. The matrix is as
   * tall as the longer of this list and `data`; a row with no name here is named by its
   * position, from 1. A name wider than `--wr-heatmap-chart-row-label-max-width` (10rem)
   * is cut with an ellipsis, and the tooltip and the data table carry it whole.
   */
  readonly rows = input<readonly string[]>([]);

  /**
   * The columns' names, from inline start, above the matrix. The matrix is as wide as the
   * longer of this list and the longest row of `data`; a column with no name here is named
   * by its position, from 1. Where the names are wider than their columns, the chart draws
   * every second, third or later one and leaves the rest out of sight, still read by a
   * screen reader; the tooltip and the data table name every column. A single column too
   * narrow for its name cuts it with an ellipsis.
   */
  readonly columns = input<readonly string[]>([]);

  /**
   * The colour of the highest level: any CSS colour, `var(--wr-…)` included. Every lower
   * level is stepped from it toward the surface, as the chart theme steps its own scale.
   * `null` paints the levels with the theme's sequential scale, `--wr-chart-seq-1` to
   * `-5`, which an app retints for every chart at once. @default null
   */
  readonly color = input<string | null>(null);

  /**
   * The value of the lowest level. `null` takes the lowest value in `data`; a value given
   * holds the scale there, and a cell below it takes the lowest level. @default null
   */
  readonly min = input<number | null, unknown>(null, { transform: boundOf });

  /**
   * The value of the highest level. `null` takes the highest value in `data`; a value given
   * holds the scale there, and a cell above it takes the highest level. Bounds given in the
   * wrong order are swapped. A scale with no span — every value the same, or `min` equal
   * to `max` — has one level, the lowest: every value is drawn on it, an all-zero matrix
   * as a faint tint rather than as the peak, and the legend keys that one level.
   * @default null
   */
  readonly max = input<number | null, unknown>(null, { transform: boundOf });

  /**
   * How many levels the scale is cut into, each an equal share of it from `min` to `max`:
   * whole numbers from 2 to 10. Fewer levels are easier to tell apart; the value text and
   * the data table carry what the levels round. @default 5
   */
  readonly levels = input(5, {
    transform: (v: unknown): number => {
      const value = Math.round(coerceNumberProperty(v, 5));
      return Number.isFinite(value) ? wrClamp(value, 2, 10) : 5;
    },
  });

  /**
   * Print each value in its cell, compact from a thousand (`1.2K`). A value is printed
   * whole or not at all: one wider than its cell is left out rather than cut, and the
   * tooltip and the data table still carry it. Black or white, whichever reads better on
   * the cell — picked with CSS relative colour syntax; a browser without it (Firefox
   * before 128) prints the value on a small chip of the surface in the chart's text
   * colour instead, which reads on every level. An empty cell prints nothing.
   * @default false
   */
  readonly showValues = input(false, { transform: coerceBooleanProperty });

  /** Show the scale key, from `min` to `max`, with a key for an empty cell while there is one. @default true */
  readonly showLegend = input(true, { transform: coerceBooleanProperty });

  /**
   * Where the scale key sits: `bottom` or `top` of the matrix, `start` or `end` of it, or
   * `none` for no key at all. @default 'bottom'
   */
  readonly legendPosition = input<WrChartLegendPosition>('bottom');

  /**
   * A request for the chart's data is in flight: the cells give way to the loading
   * message, beside the row and column names the chart had. @default false
   */
  readonly loading = input(false, { transform: coerceBooleanProperty });

  /**
   * How `loading` shows. `'overlay'` puts the loading message in place of the marks.
   * `'auto'` keeps marks that are already drawn under a thin progress bar, for data
   * refetched on a timer, and shows the message only with nothing to draw. The host
   * carries `aria-busy` under the bar.
   * @default 'overlay'
   */
  readonly loadingMode = input<WrChartLoadingMode>('overlay');

  /**
   * The chart's data failed to load: the cells give way to the error message. `loading`
   * wins while both are set. @default false
   */
  readonly error = input(false, { transform: coerceBooleanProperty });

  /**
   * The message shown for a matrix with no row or no column. Falls back to `chart.empty`,
   * then `'No data'`. An empty CELL is `noDataLabel`'s.
   */
  readonly emptyLabel = input<string | null>(null);

  /** The message shown while `loading`. Falls back to `chart.loading`, then `'Loading…'`. */
  readonly loadingLabel = input<string | null>(null);

  /** The message shown on `error`. Falls back to `chart.error`, then `'Could not load'`. */
  readonly errorLabel = input<string | null>(null);

  /**
   * Show a tooltip for the cell under the pointer: its row's name, its column's name
   * and its value, or `noDataLabel` for an empty cell. Pointer only — the data table is
   * where the same numbers are for a keyboard or a screen reader.
   *
   * By default the pointer passes under the chip to the chart, so the next section
   * answers at once and the chip closes off the chart; `'hoverable'` lets the pointer
   * rest on the chip instead, as WCAG 1.4.13 asks of a hint. @default true
   */
  readonly tooltip = input<boolean | 'hoverable', unknown>(true, { transform: wrCoerceChartTooltip });

  /**
   * Writes every number the chart shows: the values in the cells, the legend, the tooltip
   * and the data table. `null` uses `Intl.NumberFormat` in `LOCALE_ID`, compact in the
   * cells from a thousand up.
   */
  readonly valueFormat = input<((value: number) => string) | null>(null);

  /**
   * Render the chart's figures as a table that only assistive technology reaches: a row
   * per row, headed by its name, and a column per column, every value written the way the
   * tooltip writes it, and an empty cell as `noDataLabel`.
   *
   * The cells are one named `role="img"`, which hides everything inside it, so without the
   * table the numbers are nowhere a screen reader can walk. It is rendered beside the
   * matrix, clipped to nothing: it takes no room, draws nothing and holds no tab stop.
   * @default false
   */
  readonly dataTable = input(false, { transform: coerceBooleanProperty });

  /**
   * Accessible name of the matrix. Its cells carry no text a screen reader reaches, so this
   * is where to say what the chart shows — or turn on `dataTable`. Falls back to
   * `heatmapChart.label`, which is also the data table's caption.
   */
  readonly ariaLabel = input<string | null>(null);

  /**
   * What an empty cell is called, in the tooltip, the legend's key and the data table —
   * "Closed", "Not measured". Falls back to `heatmapChart.noData`.
   */
  readonly noDataLabel = input<string | null>(null);

  protected readonly resolvedAriaLabel = useI18nText(this.ariaLabel, 'heatmapChart.label', 'Heatmap chart');

  protected readonly resolvedNoDataLabel = useI18nText(this.noDataLabel, 'heatmapChart.noData', 'No data');

  /** The cells' compact text and the full figures, in `LOCALE_ID` unless `valueFormat` is given. */
  private readonly numbers = useChartNumbers(this.valueFormat);

  /** A row or column with no name is named by its position, written in `LOCALE_ID`. */
  private readonly positions = wrChartNumberFormat(inject(LOCALE_ID));

  private readonly grid = viewChild<ElementRef<HTMLElement>>('grid');

  private readonly columnStrip = viewChild<ElementRef<HTMLElement>>('columnStrip');

  /**
   * The column names' strip's box, as last observed: what measures the names again on a
   * resize. On the observer every chart shares.
   */
  private readonly stripSize = useChartSize(this.columnStrip);

  private readonly columnName = viewChild<ElementRef<HTMLElement>>('columnName');

  /** The first name's box, which moves when a font is set later, by a theme for one. */
  private readonly nameSize = useChartSize(this.columnName);

  /**
   * Which column names are drawn. Every one until the browser has measured them, so the
   * server and the first paint carry every name, cut where it does not fit.
   */
  protected readonly thinning = signal<Thinning>(ALL_NAMES, {
    equal: (a, b) => a.every === b.every && a.last === b.last,
  });

  /** How many rows and columns the matrix has: the longer of the names and the data, each way. */
  protected readonly shape = computed(() => {
    const data = this.data();
    let columnCount = this.columns().length;
    for (const row of data) columnCount = Math.max(columnCount, row?.length ?? 0);
    return { rowCount: Math.max(this.rows().length, data.length), columnCount };
  });

  /** Every row's name, its position for a row the names do not reach. */
  protected readonly rowLabels = computed(() => {
    const names = this.rows();
    return Array.from({ length: this.shape().rowCount }, (_, r) => names[r] ?? this.positions.format(r + 1));
  });

  /** Every column's name, its position for a column the names do not reach. */
  protected readonly columnLabels = computed(() => {
    const names = this.columns();
    return Array.from({ length: this.shape().columnCount }, (_, c) => names[c] ?? this.positions.format(c + 1));
  });

  /** Every cell's value, row by row, `null` where it is empty. */
  private readonly values = computed(() => {
    const data = this.data();
    const { rowCount, columnCount } = this.shape();
    return Array.from({ length: rowCount }, (_, r) =>
      Array.from({ length: columnCount }, (__, c) => valueOf(data[r]?.[c]))
    );
  });

  /**
   * The scale: `min` and `max` where given, the data's own lowest and highest value where
   * not, in order. `null` while there is nothing to scale — no value, and a bound missing.
   */
  protected readonly scale = computed<Scale | null>(() => {
    let lo = this.min();
    let hi = this.max();
    if (lo === null || hi === null) {
      // A loop rather than `Math.min(...values)`: a spread passes every cell as an
      // argument, and a large enough matrix overflows the call stack.
      let low = Infinity;
      let high = -Infinity;
      for (const row of this.values()) {
        for (const v of row) {
          if (v === null) continue;
          if (v < low) low = v;
          if (v > high) high = v;
        }
      }
      if (low !== Infinity) {
        lo ??= low;
        hi ??= high;
      }
    }
    if (lo === null || hi === null) return null;
    return lo <= hi ? { min: lo, max: hi } : { min: hi, max: lo };
  });

  /**
   * Every cell, row by row: its value, its level, and the text it prints. The level is the
   * value's band — the scale cut into `levels` equal shares — as a place from 0 to 1; a
   * scale with no span has one level, the lowest, and puts every value on it.
   */
  protected readonly cells = computed<readonly Cell[]>(() => {
    const scale = this.scale();
    const levels = this.levels();
    const print = this.showValues();
    // One paint per level, shared by every cell on it: a string built `levels` times, not
    // once a cell.
    const paints = Array.from({ length: levels }, (_, k) => paintAt(k / (levels - 1)));
    return this.values().flatMap((row, r) =>
      row.map((value, c): Cell => {
        if (value === null || scale === null) {
          return { row: r, column: c, value, level: null, paint: null, text: '' };
        }
        const span = scale.max - scale.min;
        // The epsilon keeps a value ON a band's edge in the band above it: 0.3 × 10 is
        // 2.9999999999999996 in floating point.
        const band = Math.min(
          levels - 1,
          span === 0 ? 0 : Math.floor(wrClamp((value - scale.min) / span, 0, 1) * levels + 1e-9)
        );
        return {
          row: r,
          column: c,
          value,
          level: short(band / (levels - 1)),
          paint: paints[band],
          text: print ? this.numbers.label(value) : '',
        };
      })
    );
  });

  /** Whether any cell is empty, which is when the legend keys the hatching. */
  protected readonly hasEmpty = computed(() => this.cells().some(cell => cell.value === null));

  /**
   * The legend's scale: its two ends, compact from a thousand as the cells print a value,
   * and one swatch per level, each at its place on the scale. A scale with no span has one
   * level, so one swatch and one label, and `max` is `null`. `null` with nothing to scale,
   * when the legend keys an empty cell alone.
   */
  protected readonly legend = computed(() => {
    const scale = this.scale();
    if (scale === null) return null;
    if (scale.min === scale.max) return { min: this.numbers.label(scale.min), max: null, steps: [paintAt(0)] };
    const levels = this.levels();
    return {
      min: this.numbers.label(scale.min),
      max: this.numbers.label(scale.max),
      steps: Array.from({ length: levels }, (_, k) => paintAt(k / (levels - 1))),
    };
  });

  /**
   * Whether the chart draws its scale key: with `showLegend`, unless `legendPosition` is
   * `none`, and while there is a scale or an empty cell to key.
   */
  protected readonly legendShown = computed(
    () => this.showLegend() && this.legendPosition() !== 'none' && (this.legend() !== null || this.hasEmpty())
  );

  /** Whether the key comes before the matrix, in the DOM as on screen: above it, or at inline start. */
  protected readonly legendFirst = computed(() => {
    const position = this.legendPosition();
    return position === 'top' || position === 'start';
  });

  /** Whether the key sits beside the matrix rather than above or below it. */
  protected readonly legendSide = computed(() => {
    const position = this.legendPosition();
    return position === 'start' || position === 'end';
  });

  /** What the chart shows in place of its cells, or `null` while it draws them. */
  protected readonly state = useChartState({
    loading: this.loading,
    loadingMode: this.loadingMode,
    error: this.error,
    empty: computed(() => this.shape().rowCount === 0 || this.shape().columnCount === 0),
    emptyLabel: this.emptyLabel,
    loadingLabel: this.loadingLabel,
    errorLabel: this.errorLabel,
  });

  /**
   * The figures for `dataTable`: the matrix's name as the caption, a column per column and
   * a row per row, every value written as the tooltip writes it and an empty cell as
   * `noDataLabel`.
   */
  protected readonly tableData = computed<WrChartTableData>(() => {
    const empty = this.resolvedNoDataLabel();
    return {
      caption: this.resolvedAriaLabel(),
      columns: this.columnLabels(),
      groups: [
        {
          rows: this.values().map((row, r) => ({
            header: this.rowLabels()[r],
            cells: row.map(value => (value === null ? empty : this.numbers.value(value))),
          })),
        },
      ],
    };
  });

  /**
   * One tooltip for the whole matrix, pointing at the cell under the pointer: the row's
   * name as its heading, and a line with the column's name and the value — the order a
   * table is read in. A listener on the matrix rather than one per cell.
   */
  protected readonly tip = useChartTooltip(this.tooltip, index => {
    const cell = this.cells()[index];
    // The cells are the container's only children, drawn in `cells()` order.
    const anchor = cell ? this.grid()?.nativeElement.children.item(index) : null;
    if (!cell || !anchor) return null;
    return {
      datum: {
        label: this.rowLabels()[cell.row],
        value: '',
        rows: [
          {
            label: this.columnLabels()[cell.column],
            value: cell.value === null ? this.resolvedNoDataLabel() : this.numbers.value(cell.value),
          },
        ],
      },
      anchor,
    };
  });

  constructor() {
    if (typeof ngDevMode === 'undefined' || ngDevMode) wrCheckStyles('charts/heatmap-chart');
    const destroyRef = inject(DestroyRef);
    // The names are measured after render, in a browser: again when they change, and when
    // the observer below reports a new width. Never on the server, which keeps every name
    // — said here as well as by the render hooks, which a server-platform test still runs.
    if (!isPlatformBrowser(inject(PLATFORM_ID))) return;

    afterRenderEffect(() => {
      // The strip's width is what decides how many names fit. A hidden chart reports 0
      // and draws every name, and showing it again is a change of width, so it is
      // measured afresh even where its width is the one it was hidden at.
      this.stripSize();
      this.nameSize();
      this.columnLabels();
      this.thinning.set(this.measureColumnNames());
    });

    // The pointer, heard on the matrix by two listeners of the chart's own rather than the
    // template's: a template listener checks the whole chart again on every event, and a
    // move across a cell is hundreds of them. These run nothing unless the cell changes.
    afterNextRender(() => {
      const grid = this.grid()?.nativeElement;
      if (!grid) return;
      const move = (event: MouseEvent): void => this.onPointerMove(event);
      const leave = (event: MouseEvent): void => this.tip.leave(event);
      grid.addEventListener('mousemove', move);
      grid.addEventListener('mouseleave', leave);
      destroyRef.onDestroy(() => {
        grid.removeEventListener('mousemove', move);
        grid.removeEventListener('mouseleave', leave);
      });
    });

    // The ring round the cell the tooltip reads, set by hand on that one element. Bound as
    // a class on every cell, it was compared again for every cell on every hover change:
    // 2,500 compares a move on a 50 × 50 matrix.
    let ringed: Element | null = null;
    effect(() => {
      const active = this.tip.active();
      const next = active === null ? null : (this.grid()?.nativeElement.children.item(active) ?? null);
      if (next === ringed) return;
      ringed?.classList.remove('wr-heatmap-chart__cell--active');
      next?.classList.add('wr-heatmap-chart__cell--active');
      ringed = next;
    });
  }

  /**
   * Which column names fit: every name while each fits its own column, else every n-th,
   * the smallest n whose room holds the widest name and half an em beside it.
   *
   * A name is shrunk to its text by the stylesheet, so its `scrollWidth` is the whole text,
   * cut or not. The columns' pitch is read off the first two cells, which the grid sizes
   * whatever the names say. The last name drawn has only the columns left to the end,
   * which can be fewer than n: one that does not fit them is left out rather than spill
   * past the chart or be cut. Anything unmeasurable — one column, no cells, no layout —
   * draws every name.
   */
  private measureColumnNames(): Thinning {
    const strip = this.columnStrip()?.nativeElement;
    const cells = this.grid()?.nativeElement.children;
    const count = this.shape().columnCount;
    if (!strip || !cells || count < 2 || cells.length < 2) return ALL_NAMES;
    const first = cells[0].getBoundingClientRect();
    const pitch = Math.abs(cells[1].getBoundingClientRect().left - first.left);
    if (!(pitch > 0)) return ALL_NAMES;
    const gap = Math.max(0, pitch - first.width);
    const widths = Array.from(strip.children, name => name.scrollWidth);
    const space = Math.max(gap, (Number.parseFloat(getComputedStyle(strip).fontSize) || 0) / 2);
    const every = Math.max(1, Math.ceil((Math.max(0, ...widths) + space) / pitch));
    if (every === 1) return ALL_NAMES;
    let last = Math.floor((count - 1) / every) * every;
    if ((widths[last] ?? 0) > (count - last) * pitch - gap) last -= every;
    return { every, last };
  }

  /**
   * The cell under the pointer, heard on the matrix. A MOUSE event, as every chart's is: a
   * tap fires the compatibility `mousemove` and no `pointermove`. Over the gap between two
   * cells it is on none, and the tooltip starts to leave.
   */
  private onPointerMove(event: MouseEvent): void {
    if (!this.tooltip()) return;
    const cell = (event.target as Element | null)?.closest?.<HTMLElement>('.wr-heatmap-chart__cell');
    const row = Number(cell?.dataset['row']);
    const column = Number(cell?.dataset['column']);
    if (!cell || !Number.isInteger(row) || !Number.isInteger(column)) this.tip.leave(event);
    else this.tip.enter(row * this.shape().columnCount + column);
  }
}

export type { WrHeatmapMatrix } from './types';
