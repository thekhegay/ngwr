/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { coerceBooleanProperty, coerceNumberProperty } from '@angular/cdk/coercion';
import { Component, ElementRef, LOCALE_ID, ViewEncapsulation, computed, inject, input, viewChild } from '@angular/core';

import {
  WrChartState,
  WrChartTable,
  type WrChartTableData,
  useChartNumbers,
  useChartState,
  wrChartNumberFormat,
} from 'ngwr/charts/core';
import { useI18nFormatter, wrReadI18nText } from 'ngwr/i18n';
import { useChartTooltip, wrCoerceChartTooltip } from 'ngwr/popover';
import { wrCheckStyles } from 'ngwr/utils';

/**
 * Tiny inline trend line. SVG path drawn from `[data]: number[]` — no
 * axes, no labels, just the shape. Optional area fill + tip dot.
 *
 * The line is the first colour of the chart palette (`--wr-chart-1`) unless `color`
 * says otherwise. The drawing is inset from its box by the tip dot's radius, so the dot
 * on a last point at the edge, or on the highest or lowest one, stays inside `width` by
 * `height` and no ancestor that clips at the box cuts it.
 *
 * @example
 * ```html
 * <wr-sparkline [data]="[12, 14, 9, 17, 21, 18, 23]" />
 * <wr-sparkline [data]="prices" [showArea]="true" color="var(--wr-color-success)" />
 * ```
 *
 * **What a screen reader gets.** Nothing by default: the drawing is `aria-hidden` until
 * `ariaLabel` names it, and then it is one `role="img"` with that name and no figure.
 * `dataTable` renders the values of a named sparkline as a table a reader can walk.
 * While loading, failed or empty, the name of a named sparkline says so.
 *
 * @see https://ngwr.dev/charts/sparkline
 */
@Component({
  selector: 'wr-sparkline',
  templateUrl: './sparkline.html',
  encapsulation: ViewEncapsulation.None,
  host: { class: 'wr-sparkline' },
  imports: [WrChartState, WrChartTable],
})
export class WrSparkline {
  constructor() {
    if (typeof ngDevMode === 'undefined' || ngDevMode) wrCheckStyles('charts/sparkline');
  }

  /**
   * The values, left to right. Evenly spaced — a sparkline carries no x axis, so
   * pass an already-ordered series rather than points with their own timestamps.
   */
  readonly data = input<readonly number[]>([]);

  /**
   * Accessible name. A sparkline usually sits beside the number it summarises, where
   * announcing it again is noise — so it is `aria-hidden` by default and becomes a
   * named `role="img"` only when a consumer says what it shows. It is also the caption of
   * the data table, which an unnamed sparkline does not render.
   */
  readonly ariaLabel = input<string | null>(null);

  /**
   * Stroke colour. The first colour of the chart palette, which is the brand colour
   * unless the theme says otherwise. @default 'var(--wr-chart-1)'
   */
  readonly color = input<string>('var(--wr-chart-1)');

  /**
   * Line thickness in CSS pixels — `vector-effect="non-scaling-stroke"` keeps it at
   * that width whatever the box is stretched to, so it is NOT in viewBox units.
   * @default 1.5
   */
  readonly strokeWidth = input(1.5, {
    transform: (v: unknown): number => Math.max(0.1, coerceNumberProperty(v, 1.5)),
  });

  /** Fill the area below the line, faintly (`--wr-sparkline-area-opacity`). @default false */
  readonly showArea = input(false, { transform: coerceBooleanProperty });

  /** Show a dot at the last data point. @default true */
  readonly showTip = input(true, { transform: coerceBooleanProperty });

  /** CSS width. @default '8rem' */
  readonly width = input<string>('8rem');

  /** CSS height. @default '2rem' */
  readonly height = input<string>('2rem');

  /**
   * Show a tooltip with the value of the point nearest the pointer, marking that point,
   * and named by `ariaLabel` when one is given. Pointer only.
   *
   * By default the pointer passes under the chip to the chart, so the next section
   * answers at once and the chip closes off the chart; `'hoverable'` lets the pointer
   * rest on the chip instead, as WCAG 1.4.13 asks of a hint. @default true
   */
  readonly tooltip = input<boolean | 'hoverable', unknown>(true, { transform: wrCoerceChartTooltip });

  /**
   * Writes the value in the tooltip and in the data table. `null` uses `Intl.NumberFormat`
   * in `LOCALE_ID`.
   */
  readonly valueFormat = input<((value: number) => string) | null>(null);

  /**
   * Render the sparkline's values as a table that only assistive technology reaches: a
   * row per point drawn, headed by its position in the series, counted from one, with its
   * value as the tooltip writes it. A value that is not a number is not drawn and has no
   * row.
   *
   * Only with `ariaLabel`, which is the table's caption: a sparkline with no name is
   * decoration, hidden from a screen reader as a whole, and renders no table. The drawing
   * is one named `role="img"`, which carries the name and no figure, so without the table
   * the values are nowhere a screen reader can walk. It is rendered beside the drawing,
   * clipped to nothing: it takes no room, draws nothing and holds no tab stop.
   *
   * The table is a real `<table>` inside the host, so under SSR keep a sparkline that
   * renders one out of a `<p>`: the HTML parser ends a paragraph at a table, and hydration
   * then meets a tree the server did not render. @default false
   */
  readonly dataTable = input(false, { transform: coerceBooleanProperty });

  /**
   * A request for the data is in flight: the line gives way to a spinner. A sparkline is
   * too small for the message, so a named one says it in its name, "Revenue: Loading…",
   * and an unnamed one stays hidden from a screen reader. @default false
   */
  readonly loading = input(false, { transform: coerceBooleanProperty });

  /**
   * The data failed to load: the line gives way to a dash in the error colour, and the
   * name of a named sparkline says so. `loading` wins over it. @default false
   */
  readonly error = input(false, { transform: coerceBooleanProperty });

  /**
   * What the name of a named sparkline says with nothing to draw, where a muted dash
   * stands for the line. Falls back to `chart.empty`, then `'No data'`.
   */
  readonly emptyLabel = input<string | null>(null);

  /** What the name says while `loading`. Falls back to `chart.loading`, then `'Loading…'`. */
  readonly loadingLabel = input<string | null>(null);

  /** What the name says on `error`. Falls back to `chart.error`, then `'Could not load'`. */
  readonly errorLabel = input<string | null>(null);

  /** The heading of the data table's one column. */
  private readonly valueName = wrReadI18nText('sparkline.value', 'Value');

  /** The value as the tooltip and the data table write it — in full, never compact, to `Intl`'s default precision. */
  private readonly numbers = useChartNumbers(this.valueFormat);

  /** A point's position in the series, in `LOCALE_ID`'s digits. */
  private readonly positions = wrChartNumberFormat(inject(LOCALE_ID));

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly svg = viewChild<ElementRef<SVGSVGElement>>('svg');
  private readonly marker = viewChild<ElementRef<HTMLElement>>('marker');

  // Drawn in a 100×40 viewBox — scales smoothly to any CSS size.
  private readonly vbW = 100;
  private readonly vbH = 40;
  private readonly padding = 2;

  /**
   * The data as drawn. Non-finite values are dropped rather than scaled: every
   * `min`/`max` comparison against a NaN is false, so it survived into the scale and
   * `toFixed(2)` wrote the literal text `NaN` into the path `d` — invalid geometry,
   * and the line vanishes. The tooltip reads this list too, so the value it shows is
   * the one under the point it marks.
   */
  private readonly values = computed(() => this.data().filter(v => Number.isFinite(v)));

  /** What the sparkline shows in place of its line, or `null` while it draws it. */
  protected readonly state = useChartState({
    loading: this.loading,
    error: this.error,
    empty: computed(() => this.values().length === 0),
    emptyLabel: this.emptyLabel,
    loadingLabel: this.loadingLabel,
    errorLabel: this.errorLabel,
  });

  private readonly stateName = useI18nFormatter('sparkline.state', '{{label}}: {{state}}');

  /** The drawing's name: `ariaLabel`, with the state after it while there is one. `null` for an unnamed sparkline. */
  protected readonly name = computed(() => {
    const label = this.ariaLabel();
    const shown = this.state();
    return label && shown ? this.stateName({ label, state: shown.label }) : label;
  });

  /**
   * The figures for `dataTable`, or `null` while there is no table to render: `dataTable`
   * is off, the sparkline has no name to caption it with, or it is loading or failed. A row per
   * point drawn, headed by its position, and its value as the one column.
   */
  protected readonly tableData = computed<WrChartTableData | null>(() => {
    const caption = this.ariaLabel();
    const shown = this.state();
    if (!this.dataTable() || !caption || (shown && shown.kind !== 'empty')) return null;
    return {
      caption,
      columns: [this.valueName()],
      groups: [
        {
          rows: this.values().map((value, index) => ({
            header: this.positions.format(index + 1),
            cells: [this.numbers.value(value)],
          })),
        },
      ],
    };
  });

  /** Mapped `{ x, y }` points for the path. None under a state, which draws no line and answers no pointer. */
  protected readonly points = computed(() => {
    const data = this.values();
    if (data.length === 0 || this.state()) return [] as readonly { x: number; y: number }[];
    if (data.length === 1) return [{ x: this.vbW / 2, y: this.vbH / 2 }];

    let min = data[0];
    let max = data[0];
    for (const v of data) {
      if (v < min) min = v;
      if (v > max) max = v;
    }
    const pad = this.padding;
    const w = this.vbW - pad * 2;
    const h = this.vbH - pad * 2;
    // A series with no spread has no shape, and dividing by the old `|| 1` fallback
    // pinned every point to `pad + h` — the bottom edge — so a steady series at 500
    // read as rock bottom. Centred instead, which is what a lone datum already does.
    if (max === min) {
      return data.map((_, i) => ({ x: pad + (i / (data.length - 1)) * w, y: this.vbH / 2 }));
    }
    const span = max - min;
    return data.map((v, i) => ({
      x: pad + (i / (data.length - 1)) * w,
      y: pad + h - ((v - min) / span) * h,
    }));
  });

  /**
   * The line through every point. A lone point repeats itself: a subpath of one `M` is
   * never stroked, so a one-value sparkline with `showTip` off drew nothing at all, and
   * the round cap paints the repeat as a dot of the line's width.
   */
  protected readonly linePath = computed(() => {
    const points = this.points();
    const path = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join(' ');
    return points.length === 1 ? `${path} L ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}` : path;
  });

  protected readonly areaPath = computed(() => {
    const pts = this.points();
    if (pts.length < 2) return '';
    const baseY = this.vbH - this.padding;
    const start = `M ${pts[0].x.toFixed(2)} ${baseY}`;
    const line = pts.map(p => `L ${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join(' ');
    const close = `L ${pts[pts.length - 1].x.toFixed(2)} ${baseY} Z`;
    return `${start} ${line} ${close}`;
  });

  /** A zero-length line at the last point, which a round cap paints as the tip dot. */
  protected readonly tipPath = computed(() => {
    const last = this.points().at(-1);
    return last ? `M ${last.x.toFixed(2)} ${last.y.toFixed(2)} h 0` : null;
  });

  protected readonly viewBox = `0 0 ${this.vbW} ${this.vbH}`;

  /**
   * How far the drawing sits in from the edge of its box, in px: the radius of the tip
   * dot, three times the line's width across, or half the line's width with no dot. It is
   * the SVG's padding, so the viewport the points are scaled into is that much smaller on
   * every side and nothing drawn at an edge reaches past `width` by `height`. The dot of
   * a last point used to hang over the box, where a table cell or a card cut it off.
   */
  protected readonly inset = computed(() => (this.showTip() ? this.strokeWidth() * 1.5 : this.strokeWidth() / 2));

  /** The box the viewBox is stretched over: the SVG's box, less its padding. */
  private drawing(box: DOMRect): { left: number; top: number; width: number; height: number } {
    const inset = this.inset();
    return {
      left: box.left + inset,
      top: box.top + inset,
      width: Math.max(0, box.width - 2 * inset),
      height: Math.max(0, box.height - 2 * inset),
    };
  }

  /**
   * One tooltip, pointing at the hovered point: above its marker, below it when there
   * is no room. The marker is the anchor element itself, drawn for the point the
   * tooltip reads — it renders before this runs, since both follow `tip.active()`.
   *
   * The chip sits INSIDE the drawing, over the stretch of line above the marker, so the
   * helper is also told which point any spot over the drawing reads: a pointer scrubbing
   * along the top of a sparkline would otherwise land on the chip and stop there.
   */
  protected readonly tip = useChartTooltip(
    this.tooltip,
    index => {
      const value = this.values()[index];
      const marker = this.marker()?.nativeElement;
      if (value === undefined || !marker) return null;
      return {
        datum: { label: this.ariaLabel() ?? undefined, value: this.numbers.value(value), color: this.color() },
        anchor: marker,
      };
    },
    (x, y) => {
      const svg = this.svg()?.nativeElement;
      if (!svg) return null;
      const box = svg.getBoundingClientRect();
      if (x < box.left || x > box.right || y < box.top || y > box.bottom) return null;
      return this.indexAt(x, box);
    }
  );

  /**
   * The marker's place in pixels from the host's padding edge, measured off the
   * DRAWING's box. An element rather than a `<circle>`: the drawing stretches to
   * any box with `preserveAspectRatio="none"`, which would squash a circle into an
   * ellipse.
   *
   * Not percentages of the host, which is what it was: the host is only the
   * drawing's size until something stretches it — `width: 100%` on the element,
   * `display: block`, a column flex parent — while the drawing keeps its `width`.
   * Measured in Chromium, WebKit and Firefox on a 327px host round the default
   * 128px drawing, the marker for a point at 115px landed at 292px, out in empty
   * space with the chip above it. Read when a point is hovered, so the boxes are
   * laid out; `tip.active()` is never set on the server.
   */
  protected readonly markerAt = computed(() => {
    const index = this.tip.active();
    const point = index === null ? undefined : this.points()[index];
    const svg = this.svg()?.nativeElement;
    if (!point || !svg) return null;
    const host = this.host.nativeElement;
    const outer = host.getBoundingClientRect();
    const box = this.drawing(svg.getBoundingClientRect());
    return {
      x: box.left - outer.left - host.clientLeft + (point.x / this.vbW) * box.width,
      y: box.top - outer.top - host.clientTop + (point.y / this.vbH) * box.height,
    };
  });

  protected onPointerMove(event: MouseEvent): void {
    const index = this.indexAt(event.clientX, (event.currentTarget as Element).getBoundingClientRect());
    if (index !== null) this.tip.enter(index);
  }

  /**
   * The point nearest the pointer, along x only — the points are evenly spaced, so
   * that is a rounding rather than a search. A box with no width (nothing laid out
   * yet) answers nothing rather than a NaN index.
   */
  private indexAt(clientX: number, box: DOMRect): number | null {
    const count = this.points().length;
    const drawing = this.drawing(box);
    if (count === 0 || drawing.width <= 0) return null;
    if (count === 1) return 0;
    const x = ((clientX - drawing.left) / drawing.width) * this.vbW;
    const step = (this.vbW - this.padding * 2) / (count - 1);
    return Math.min(count - 1, Math.max(0, Math.round((x - this.padding) / step)));
  }
}
