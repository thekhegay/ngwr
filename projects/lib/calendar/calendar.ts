/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { Directionality } from '@angular/cdk/bidi';
import { coerceBooleanProperty } from '@angular/cdk/coercion';
import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  ElementRef,
  Injector,
  type TemplateRef,
  ViewEncapsulation,
  afterNextRender,
  computed,
  contentChild,
  effect,
  inject,
  input,
  linkedSignal,
  model,
  output,
  signal,
  untracked,
} from '@angular/core';
import type { FormValueControl } from '@angular/forms/signals';

import { WrDateAdapter, type WrDatePeriod, wrPeriodEnd, wrPeriodStart } from 'ngwr/date';
import { useFormFieldAria } from 'ngwr/form';
import { useI18nFormatter, useI18nText } from 'ngwr/i18n';
import { wrCheckStyles } from 'ngwr/utils';

import { WrCalendarDay } from './calendar-day';
import type {
  WrCalendarDayContext,
  WrCalendarGranularity,
  WrCalendarMode,
  WrCalendarRange,
  WrCalendarValue,
} from './types';

const EMPTY_RANGE: WrCalendarRange = [null, null];

/** A `min` / `max` binding as the calendar reads it: a date, or no bound. */
function asBound(value: unknown): Date | undefined {
  return value instanceof Date ? value : undefined;
}

let calendarUid = 0;

const ROWS = 6;
const COLS = 7;

/**
 * Chips per row in the month and year views — the vertical arrows step by one
 * of these, so they have to agree with `grid-template-columns` in
 * `styles/_index.scss`. Two numbers because the two grids differ: twelve months
 * read as four rows of three, twelve years as three rows of four.
 */
const MONTH_COLS = 3;
const YEAR_COLS = 4;
/** Four quarters read as two rows of two, which leaves a chip room for a spelled-out label. */
const QUARTER_COLS = 2;

/** The views behind the header. `quarter` is reached only under `granularity="quarter"`. */
type WrCalendarViewMode = 'day' | 'month' | 'quarter' | 'year';

const CHIP_COLS: Readonly<Record<Exclude<WrCalendarViewMode, 'day'>, number>> = {
  month: MONTH_COLS,
  quarter: QUARTER_COLS,
  year: YEAR_COLS,
};

/**
 * Month-view calendar. Supports single-date selection (`mode="single"`) or
 * date-range selection (`mode="range"`). Reusable on its own; consumed by
 * `<wr-date-picker>` inside an overlay.
 *
 * Uses {@link WrDateAdapter} for all date math and formatting — the native
 * one unless `provideWr(withDates(...))` registers another.
 *
 * A signal-forms native control: it implements
 * `FormValueControl<WrCalendarValue>`, so `[formField]` binds straight to its
 * `value` model: a `Date | null` in `single` mode, a `[start, end]` tuple or
 * `null` in `range` mode. `[(date)]` and `[(range)]` stay the standalone
 * bindings, and each mirrors `value` in its own mode.
 *
 * @example
 * ```html
 * <wr-calendar [(date)]="picked" [min]="minDate" />
 *
 * <wr-calendar mode="range" [(range)]="[start, end]" />
 *
 * <!-- signal forms -->
 * <wr-calendar [formField]="form.due" />
 * ```
 *
 * @see https://ngwr.dev/reference/components/calendar
 */
@Component({
  selector: 'wr-calendar',
  templateUrl: './calendar.html',
  imports: [NgTemplateOutlet],
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'wr-calendar',
    '[class]': 'classes()',
    // No `role="grid"` here: the host also wraps the nav header, and a grid may
    // only own rows. The role sits on `.wr-calendar__body`, which is the day
    // matrix and nothing else.
    '(keydown)': 'onKeyDown($event)',
    '(focusout)': 'onFocusOut($event)',
  },
})
export class WrCalendar implements FormValueControl<WrCalendarValue> {
  /** Selection mode. @default 'single' */
  readonly mode = input<WrCalendarMode>('single');

  /**
   * What one pick names. `'week'` keeps the day grid, where hovering and
   * picking take the whole week; `'month'`, `'quarter'` and `'year'` open on
   * that view and pick there, with no day grid to drop to.
   *
   * A period is held as its first day. In `range` mode the end is the last day
   * of the end period, so the range stays an inclusive run of days. `min`,
   * `max` and `dateFilter` close a period only when they close every day in it.
   * A week starts on the adapter's first day of the week.
   *
   * @default 'day'
   */
  readonly granularity = input<WrCalendarGranularity>('day');

  /** Two-way bindable single value (used when `mode === 'single'`). */
  readonly date = model<Date | null>(null);

  /** Two-way bindable `[start, end]` (used when `mode === 'range'`). */
  readonly range = model<WrCalendarRange>([null, null]);

  /**
   * The selection as one value, whatever the mode: a `Date` in `single` mode, a
   * `[start, end]` tuple in `range` mode, `null` while nothing is picked. Bound
   * by `[formField]`, or two-way via `[(value)]`. Kept in step with `date` and
   * `range`: a write to either side reaches the other.
   */
  readonly value = model<WrCalendarValue>(null);

  /** Emitted when focus leaves the calendar, so a bound field can mark itself touched. */
  readonly touch = output<void>();

  // `FormUiControl` reserves `min` / `max`, keyed to the control's value type:
  // `[formField]` type-checks the field's value against them and writes the
  // schema's bound here. So they are typed by the value, take anything and keep
  // only a date, which leaves `null` working as "no bound". `wr-slider` does the same.
  /** Min selectable date (inclusive). Takes a `Date`; `null` or `undefined` is no bound. */
  readonly min = input<NonNullable<WrCalendarValue> | undefined, unknown>(undefined, { transform: asBound });

  /** Max selectable date (inclusive). Takes a `Date`; `null` or `undefined` is no bound. */
  readonly max = input<NonNullable<WrCalendarValue> | undefined, unknown>(undefined, { transform: asBound });

  /** Predicate — return `false` to disable specific dates (e.g. weekends only). */
  readonly dateFilter = input<((date: Date) => boolean) | null>(null);

  /**
   * Move real focus onto the roving cell as soon as the grid is on screen.
   *
   * Off by default: a standalone `<wr-calendar>` sitting in a page must not
   * steal focus on load. `wr-date-picker` turns it on for the popup it opens
   * from its trigger, where the user asked to be taken to the calendar.
   * @default false
   */
  readonly autoFocus = input(false, { transform: coerceBooleanProperty });

  /** Disable interaction entirely. @default false */
  readonly disabled = input(false, { transform: coerceBooleanProperty });

  /**
   * Read-only: the grid keeps its tab stop, the arrows still move the cursor and
   * the header still pages through months and years, but picking a day writes
   * nothing. Bound automatically from the field's readonly state when used with
   * `[formField]`. Mirrored as `aria-readonly` on the day grid.
   * @default false
   */
  readonly readonly = input(false, { transform: coerceBooleanProperty });

  protected readonly fieldAria = useFormFieldAria();

  private readonly adapter = inject<WrDateAdapter<Date>>(WrDateAdapter);
  private readonly dir = inject(Directionality, { optional: true });
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  /**
   * Today as this adapter's day. With `withDates({ timeZone })` it is the day
   * the display zone is in, which near midnight is not the browser's.
   */
  private zoneToday(): Date {
    const zoned = this.adapter.zoned();
    const now = zoned.today();
    if (zoned === this.adapter) return now;
    return this.adapter.createDate(zoned.getYear(now), zoned.getMonth(now), zoned.getDate(now));
  }

  /**
   * Shows a Today button under the grid: it picks today, if `min`, `max` and
   * `dateFilter` allow it, and brings the day view to its month. Single mode and
   * day granularity only; a range or a period view has no such pick.
   *
   * @default false
   */
  readonly showToday = input(false, { transform: coerceBooleanProperty });

  /** Currently displayed month (any date inside it). */
  protected readonly viewDate = signal(this.zoneToday());

  /** Date currently focused by keyboard (single roving tabindex). */
  protected readonly focusedDate = signal(this.zoneToday());

  /** Hovered date during range-mode end-pick — drives the preview highlight. */
  protected readonly hoverDate = signal<Date | null>(null);

  /**
   * Set by the range picker while the range length is limited: no preview runs to a closed day.
   *
   * @internal
   */
  readonly previewOpenOnly = signal(false);

  private readonly ownDay = contentChild(WrCalendarDay);

  /**
   * The day template of a picker around this calendar, which cannot project it here.
   *
   * @internal
   */
  readonly forwardedDay = signal<TemplateRef<WrCalendarDayContext> | null>(null);

  protected readonly dayTemplate = computed(() => this.forwardedDay() ?? this.ownDay()?.template ?? null);

  /** Stem of the ids a templated cell names itself by. */
  protected readonly dayId = `wr-calendar-day-${++calendarUid}`;

  /** Which sub-view is currently shown. Cycles `day → month → year` on header click. */
  protected readonly viewMode = signal<WrCalendarViewMode>('day');

  /** The period a pick names, or `null` while a pick names a day. */
  private readonly period = computed<WrDatePeriod | null>(() => {
    const granularity = this.granularity();
    return granularity === 'day' ? null : granularity;
  });

  /** The view a pick is made on: the one the calendar opens on and returns to. */
  private readonly homeView = computed<WrCalendarViewMode>(() => {
    const granularity = this.granularity();
    return granularity === 'day' || granularity === 'week' ? 'day' : granularity;
  });

  /** Whether the chips on screen are what a click picks, rather than a step towards a finer view. */
  private readonly picksChips = computed(() => this.viewMode() !== 'day' && this.viewMode() === this.homeView());

  /** The week a single `granularity="week"` calendar holds, as its first and last day. */
  private readonly pickedWeek = computed<readonly [Date, Date] | null>(() => {
    if (this.period() !== 'week' || this.mode() !== 'single') return null;
    const picked = this.date();
    return picked ? this.weekOf(picked) : null;
  });

  /** The picked span, once it has both ends and they are different days. */
  private readonly span = computed<readonly [Date, Date] | null>(() => {
    const week = this.pickedWeek();
    if (week) return week;
    if (this.mode() !== 'range') return null;
    const [start, end] = this.range();
    return start && end && !this.adapter.isSameDay(start, end) ? [start, end] : null;
  });

  /** The week under the pointer, while `granularity="week"`. */
  private readonly hoverWeek = computed<readonly [Date, Date] | null>(() => {
    if (this.period() !== 'week') return null;
    const hover = this.hoverDate();
    return hover ? this.weekOf(hover) : null;
  });

  /**
   * Chip the month / year listbox has moved its ring to, as an index into
   * `monthsView()` / `yearsView()`. `null` means "nobody has pressed an arrow
   * yet", which resolves to the month or year on screen — see {@link activeChip}.
   *
   * Reset on every view change rather than remembered: coming back to the month
   * list should ring the month you are looking at, not the one an earlier visit
   * happened to leave the ring on.
   */
  private readonly rovedChip = signal<number | null>(null);

  /**
   * Accessible name of the day grid, for a calendar that stands alone: a
   * `role="grid"` has no name of its own. Inside a `<wr-form-field>` the field's
   * label names the grid instead.
   */
  readonly ariaLabel = input<string | null>(null);

  /** Accessible name of the back arrow on the day view. Falls back to `calendar.prevMonth`, then `'Previous month'`. */
  readonly prevMonthLabel = input<string | null>(null);

  /** Accessible name of the forward arrow on the day view. Falls back to `calendar.nextMonth`, then `'Next month'`. */
  readonly nextMonthLabel = input<string | null>(null);

  /** Accessible name of the month list. Falls back to `calendar.monthList`, then `'Months'`. */
  readonly monthListLabel = input<string | null>(null);

  /** Accessible name of the year list. Falls back to `calendar.yearList`, then `'Years'`. */
  readonly yearListLabel = input<string | null>(null);

  /** Accessible name of the quarter list. Falls back to `calendar.quarterList`, then `'Quarters'`. */
  readonly quarterListLabel = input<string | null>(null);

  /** Accessible name of the back arrow on the month view. Falls back to `calendar.prevYear`, then `'Previous year'`. */
  readonly prevYearLabel = input<string | null>(null);

  /** Accessible name of the forward arrow on the month view. Falls back to `calendar.nextYear`, then `'Next year'`. */
  readonly nextYearLabel = input<string | null>(null);

  /** Accessible name of the back arrow on the year view. Falls back to `calendar.prevYears`, then `'Previous 12 years'`. */
  readonly prevYearsLabel = input<string | null>(null);

  /** Accessible name of the forward arrow on the year view. Falls back to `calendar.nextYears`, then `'Next 12 years'`. */
  readonly nextYearsLabel = input<string | null>(null);

  /** Label of the Today button, `showToday`. Falls back to `calendar.today`. */
  readonly todayLabel = input<string | null>(null);

  protected readonly resolvedTodayLabel = useI18nText(this.todayLabel, 'calendar.today', 'Today');
  private readonly resolvedPrevMonthLabel = useI18nText(this.prevMonthLabel, 'calendar.prevMonth', 'Previous month');
  private readonly resolvedNextMonthLabel = useI18nText(this.nextMonthLabel, 'calendar.nextMonth', 'Next month');
  protected readonly resolvedMonthListLabel = useI18nText(this.monthListLabel, 'calendar.monthList', 'Months');
  protected readonly resolvedYearListLabel = useI18nText(this.yearListLabel, 'calendar.yearList', 'Years');
  protected readonly resolvedQuarterListLabel = useI18nText(this.quarterListLabel, 'calendar.quarterList', 'Quarters');
  private readonly resolvedPrevYearLabel = useI18nText(this.prevYearLabel, 'calendar.prevYear', 'Previous year');
  private readonly resolvedNextYearLabel = useI18nText(this.nextYearLabel, 'calendar.nextYear', 'Next year');
  private readonly resolvedPrevYearsLabel = useI18nText(this.prevYearsLabel, 'calendar.prevYears', 'Previous 12 years');
  private readonly resolvedNextYearsLabel = useI18nText(this.nextYearsLabel, 'calendar.nextYears', 'Next 12 years');

  /** What the ← button does from here — a month, a year, or a 12-year page. */
  protected readonly prevLabel = computed(() => {
    switch (this.viewMode()) {
      case 'year':
        return this.resolvedPrevYearsLabel();
      case 'month':
      case 'quarter':
        return this.resolvedPrevYearLabel();
      default:
        return this.resolvedPrevMonthLabel();
    }
  });

  /** What the → button does from here. */
  protected readonly nextLabel = computed(() => {
    switch (this.viewMode()) {
      case 'year':
        return this.resolvedNextYearsLabel();
      case 'month':
      case 'quarter':
        return this.resolvedNextYearLabel();
      default:
        return this.resolvedNextMonthLabel();
    }
  });

  protected readonly today = computed(() => this.zoneToday());

  protected readonly weekdayNames = computed(() => this.adapter.getDayOfWeekNames('short'));

  protected readonly monthsView = computed(() => this.adapter.getMonthNames('short'));

  /** 12-year window centered on the floor-aligned decade containing `viewDate`. */
  protected readonly yearsView = computed<readonly number[]>(() => {
    const y = this.adapter.getYear(this.viewDate());
    const start = Math.floor(y / 12) * 12;
    return Array.from({ length: 12 }, (_, i) => start + i);
  });

  /**
   * The header above the grid.
   *
   * Both templated strings used to be assembled here: `${month} ${year}` and
   * `${first} – ${last}`. That is English word order with an English separator
   * baked into TypeScript, and no catalog could move either — ja-JP writes
   * 2026年3月, which is not a translation of any word in `March 2026` but a
   * different arrangement of the same two values. So the arrangement is the
   * translatable unit, and `calendar.header` / `calendar.yearRange` are it.
   */
  protected readonly headerLabel = computed(() => {
    const v = this.viewDate();
    switch (this.viewMode()) {
      case 'day': {
        const monthNames = this.adapter.getMonthNames('long');
        return this.headerText({
          month: monthNames[this.adapter.getMonth(v)],
          year: this.adapter.getYear(v),
        });
      }
      case 'month':
      case 'quarter':
        return `${this.adapter.getYear(v)}`;
      case 'year': {
        const years = this.yearsView();
        return this.yearRangeText({ from: years[0], to: years[years.length - 1] });
      }
    }
  });

  /**
   * What the header buttons last moved to, for the hidden status. Empty again as
   * soon as the title changes by any other route.
   */
  protected readonly navigated = linkedSignal({ source: this.headerLabel, computation: () => '' });

  private sayTitle(): void {
    const title = this.headerLabel();
    // A live region is silent about the text it already holds.
    this.navigated.set(this.navigated() === title ? `${title}\u00a0` : title);
  }

  private readonly headerText = useI18nFormatter('calendar.header', '{{month}} {{year}}');
  private readonly yearRangeText = useI18nFormatter('calendar.yearRange', '{{from}} – {{to}}');
  private readonly dayLabelText = useI18nFormatter('calendar.dayLabel', '{{weekday}}, {{date}}');
  private readonly quarterText = useI18nFormatter('calendar.quarter', 'Q{{quarter}}');

  /** The four quarters of the year on screen, by number. */
  protected readonly quartersView: readonly number[] = [1, 2, 3, 4];

  /** A quarter chip's text: the arrangement is the catalog's, as the header's is. */
  protected quarterLabel(quarter: number): string {
    return this.quarterText({ quarter });
  }

  /**
   * Long weekday names for the cell names.
   *
   * `getDayOfWeekNames` returns them in COLUMN order — index 0 is
   * `getFirstDayOfWeek()`, not Sunday — which is what the header strip wants and
   * what a `getDayOfWeek()` result (0 = Sunday) must be rotated into. Indexing
   * it directly reads Monday's name for a Sunday in every locale that starts its
   * week on Monday, which is most of them.
   */
  private readonly longWeekdays = computed(() => this.adapter.getDayOfWeekNames('long'));

  /**
   * A day cell's accessible name — "Sunday, March 15, 2026".
   *
   * The cell had none. Its only content is the day NUMBER, and `role="gridcell"`
   * does not inherit a name from the grid's header or from the column header
   * above it, so every date in the month announced as a bare number: the month,
   * the year and the weekday were all on screen and none of them reachable.
   *
   * `{{date}}` is the adapter's `longDate`, so its field order, its separators
   * and its digits are `Intl`'s — the catalog decides only where the weekday
   * goes. Building it from `getMonthNames('long')` instead would have hard-coded
   * the nominative month, which Russian and Finnish inflect inside a date.
   */
  protected dayLabel(date: Date): string {
    return this.dayLabels().get(date.getTime()) ?? this.formatDayLabel(date);
  }

  /** The labels of the visible weeks, so a hover that moves the range preview formats none. */
  private readonly dayLabels = computed(() => {
    const labels = new Map<number, string>();
    for (const week of this.weeks()) for (const day of week) labels.set(day.getTime(), this.formatDayLabel(day));
    return labels;
  });

  private formatDayLabel(date: Date): string {
    return this.dayLabelText({
      weekday: this.longWeekdays()[(this.adapter.getDayOfWeek(date) - this.adapter.getFirstDayOfWeek() + 7) % 7],
      date: this.adapter.format(date, 'longDate'),
    });
  }

  /** One object per cell, kept until the cell's state moves: the outlet compares by identity. */
  protected readonly dayContexts = computed(() => {
    const contexts = new Map<number, WrCalendarDayContext>();
    if (!this.dayTemplate()) return contexts;
    for (const week of this.weeks()) {
      for (const day of week) {
        contexts.set(day.getTime(), {
          $implicit: day,
          date: day,
          selected: this.isAriaSelected(day),
          disabled: this.isDisabled(day),
          today: this.isToday(day),
        });
      }
    }
    return contexts;
  });

  protected dayContext(day: Date): WrCalendarDayContext {
    return this.dayContexts().get(day.getTime())!;
  }

  protected dayCellId(day: Date): string {
    return `${this.dayId}-${day.getTime()}`;
  }

  protected dayContentId(day: Date): string {
    return `${this.dayCellId(day)}-content`;
  }

  /** The cell itself, for its `aria-label`, then what the template drew. */
  protected labelledByParts(day: Date): string {
    return `${this.dayCellId(day)} ${this.dayContentId(day)}`;
  }

  /** 6×7 day grid covering the current month plus spillover. */
  protected readonly weeks = computed<readonly (readonly Date[])[]>(() => {
    const view = this.viewDate();
    const year = this.adapter.getYear(view);
    const month = this.adapter.getMonth(view);
    const firstOfMonth = this.adapter.createDate(year, month, 1);
    const firstWeekday = this.adapter.getDayOfWeek(firstOfMonth);
    const firstDayOfWeek = this.adapter.getFirstDayOfWeek();
    const lead = (firstWeekday - firstDayOfWeek + 7) % 7;
    const gridStart = this.adapter.addDays(firstOfMonth, -lead);

    const out: Date[][] = [];
    for (let w = 0; w < ROWS; w++) {
      const row: Date[] = [];
      for (let d = 0; d < COLS; d++) {
        row.push(this.adapter.addDays(gridStart, w * COLS + d));
      }
      out.push(row);
    }
    return out;
  });

  /**
   * The chip carrying the listbox's only `tabindex="0"` — where the ring is, and
   * where Tab lands.
   *
   * A listbox owns its arrows, and these two did not: twelve months were twelve
   * tab stops, so the role promised an interaction model the component never
   * implemented. One tab stop plus arrow keys is the roving-tabindex half of the
   * pattern the day grid already uses.
   *
   * Routed through {@link nearestEnabledChip} on BOTH paths — the seed and every
   * arrow — for the reason the grid learned first: `.focus()` on a
   * `<button disabled>` is a no-op, so parking the sole tab stop on a month a
   * `[min]` has closed off leaves the whole view unreachable by keyboard.
   * `-1` on the day view, where there are no chips at all.
   */
  protected readonly activeChip = computed(() => {
    if (this.viewMode() === 'day') return -1;
    return this.nearestEnabledChip(this.rovedChip() ?? this.currentChip());
  });

  protected readonly classes = computed(() => {
    const parts = [`wr-calendar--${this.mode()}`];
    const period = this.period();
    if (period) parts.push(`wr-calendar--${period}`);
    if (this.disabled()) parts.push('wr-calendar--disabled');
    if (this.readonly()) parts.push('wr-calendar--readonly');
    return parts.join(' ');
  });

  /** What the sync effect last saw on each side, so it can tell which one was written. */
  private seenValue: WrCalendarValue = null;
  private seenOwn: Date | WrCalendarRange | null | undefined;

  constructor() {
    if (typeof ngDevMode === 'undefined' || ngDevMode) wrCheckStyles('calendar');

    // `value` and the mode's own model (`date` or `range`) are one selection
    // under two names. Whichever was written since the last run is copied onto
    // the other; when both were, `value` wins, since it is what a form owns.
    // Declared first, so the effect below already reads the settled `date` / `range`.
    // The default tuple, by identity: how a range nobody has bound is told apart.
    const unboundRange = this.range();
    effect(() => {
      const isRange = this.mode() === 'range';
      const value = this.value();
      const own = isRange ? this.range() : this.date();
      untracked(() => {
        if (this.seenOwn === undefined) this.seenOwn = isRange ? unboundRange : null;

        if (value !== this.seenValue) {
          this.seenValue = value;
          if (isRange) {
            const next = this.asRange(value);
            const [start, end] = own as WrCalendarRange;
            // Same two ends: the tuple the consumer bound stays the one it reads.
            if (next[0] !== start || next[1] !== end) this.range.set(next);
            this.seenOwn = this.range();
          } else {
            const next = value instanceof Date ? value : null;
            this.date.set(next);
            this.seenOwn = next;
          }
        } else if (own !== this.seenOwn) {
          this.seenOwn = own;
          this.mirrorToValue(own);
        }
      });
    });

    // A calendar opens on the view its picks are made on, and goes back to it
    // when the granularity moves.
    effect(() => {
      const home = this.homeView();
      untracked(() => this.setViewMode(home));
    });

    // Initial focus: selected date if any, else today. Also snap viewDate to
    // that month.
    //
    // Stepped onto an ENABLED day, because the roving tabindex puts the grid's
    // only `tabindex="0"` on this cell: seed it on a disabled one — which is
    // exactly what a `min` in the future does to "today" — and the sole tab
    // stop is an unfocusable button, leaving the grid unreachable by keyboard.
    afterNextRender(() => {
      const initial = this.nearestEnabled(this.date() ?? this.range()[0] ?? this.zoneToday());
      this.focusedDate.set(initial);
      this.viewDate.set(initial);

      // A second, NESTED hook: the lines above only SET the signals, which
      // schedules another change-detection pass — the `--focused` class and the
      // `tabindex` are not in the DOM until that one has run.
      if (this.autoFocus()) {
        afterNextRender(() => (this.viewMode() === 'day' ? this.focusActiveCell() : this.focusActiveChip()), {
          injector: this.injector,
        });
      }
    });

    // Keep viewDate in sync when date / range changes externally to a
    // different month. The viewDate read must stay untracked — otherwise
    // the effect re-runs on every internal navigation (month stepping,
    // year picking) and snaps the view back to the selected month.
    effect(() => {
      const candidate = this.mode() === 'single' ? this.date() : this.range()[0];
      if (!candidate) return;
      untracked(() => {
        if (!this.isInViewMonth(candidate)) {
          this.viewDate.set(candidate);
          // Only the tab stop moves, never real focus: nobody asked to be taken
          // here. A cursor still in the grid is one a click just placed, on the
          // end of a range whose start is what this effect follows.
          if (!this.isRendered(this.focusedDate())) {
            this.focusedDate.set(this.nearestEnabled(candidate));
          }
        }
      });
    });
  }

  // Navigation

  /** Header `‹` button — steps by month / year / decade based on the active view. */
  protected prev(): void {
    this.viewDate.set(this.stepViewDate(-1));
    this.carryCursorIntoView();
    this.sayTitle();
  }

  /** Header `›` button — steps by month / year / decade based on the active view. */
  protected next(): void {
    this.viewDate.set(this.stepViewDate(1));
    this.carryCursorIntoView();
    this.sayTitle();
  }

  /**
   * Keeps the roving cursor inside the month the grid is showing.
   *
   * The day grid marks its one tab stop by comparing each cell against
   * `focusedDate` — `[attr.tabindex]="isFocused(day) ? 0 : -1"` — and `weeks()`
   * renders a fixed 42-day window around `viewDate`. Stepping the header moved
   * the window and left the cursor behind, so after two clicks no rendered cell
   * matched and all 42 buttons were `tabindex="-1"`: the grid dropped out of
   * the tab order entirely and could not be reached by keyboard again without
   * navigating back. `onMonthSelect` already did this for its own path and says
   * why at the line; this is the same move for the header arrows.
   *
   * The day-of-month is kept where the new month is long enough for it, so
   * paging through March from the 31st does not silently walk the cursor back
   * to the 1st, and the landing is routed through `nearestEnabled` like every
   * other cursor write.
   */
  private carryCursorIntoView(): void {
    if (this.viewMode() !== 'day') return;

    const view = this.viewDate();
    const focused = this.focusedDate();
    if (this.adapter.isSameMonth(focused, view)) return;

    const day = Math.min(this.adapter.getDate(focused), this.adapter.getDaysInMonth(view));
    const landing = this.adapter.createDate(this.adapter.getYear(view), this.adapter.getMonth(view), day);
    this.focusedDate.set(this.nearestEnabled(landing));
  }

  /**
   * Whether the month on screen already shows the selection. A week that
   * straddles two months is on show in both, so picking it from the later one
   * does not page the grid back to where its first day is.
   */
  private isInViewMonth(selected: Date): boolean {
    const view = this.viewDate();
    if (this.adapter.isSameMonth(selected, view)) return true;
    return this.period() === 'week' && this.adapter.isSameMonth(this.weekOf(selected)[1], view);
  }

  /** The first and last day of the week `date` is in. */
  private weekOf(date: Date): readonly [Date, Date] {
    return [wrPeriodStart(this.adapter, date, 'week'), wrPeriodEnd(this.adapter, date, 'week')];
  }

  /** Whether `date` is one of the 42 days the grid is showing. */
  private isRendered(date: Date): boolean {
    const weeks = this.weeks();
    return (
      this.adapter.compareDate(date, weeks[0][0]) >= 0 && this.adapter.compareDate(date, weeks[ROWS - 1][COLS - 1]) <= 0
    );
  }

  /** Header label click — zooms out (`day → month → year`). No-op at year view. */
  protected onLabelClick(): void {
    if (this.disabled()) return;
    if (this.viewMode() === 'day') {
      this.setViewMode('month');
    } else if (this.viewMode() !== 'year') {
      this.setViewMode('year');
      // The label is disabled on the year page, and disabling the button that
      // holds focus drops it to `<body>`. The page that opened takes it instead.
      afterNextRender(() => this.focusActiveChip(), { injector: this.injector });
    }
  }

  /**
   * Picking a month drops to the day grid — and takes real focus with it.
   *
   * The `@switch (viewMode())` in the template destroys the chip that holds DOM
   * focus, so without the two lines below `document.activeElement` became
   * `<body>`: the ring appeared on the new view and focus did not, the arrow
   * keys went dead (the keydown handler is a HOST binding, so nothing reaches
   * the component from `<body>`), and the next Tab restarted from the top of the
   * document — out of the calendar entirely. It is the same trap the two
   * keyboard paths in this file already fix, and for the same reason
   * `afterNextRender` rather than `queueMicrotask`: under zoneless CD the
   * microtask runs before the new view is in the DOM.
   *
   * `focusedDate` has to move too, and that half is easy to miss. The grid marks
   * its focusable cell by comparing against `focusedDate`, not `viewDate`, so
   * choosing a DIFFERENT month rendered a grid with no `--focused` cell and no
   * `tabindex="0"` at all — unreachable by keyboard from either direction. The
   * day is preserved when the month already holds it and otherwise falls to the
   * first, which is where `viewDate` lands anyway.
   */
  protected onMonthSelect(monthIdx: number): void {
    if (this.isMonthDisabled(monthIdx)) return;
    const v = this.viewDate();
    const year = this.adapter.getYear(v);
    if (this.picksChips()) {
      this.pickChip(monthIdx, this.adapter.createDate(year, monthIdx, 1));
      return;
    }
    this.viewDate.set(this.adapter.createDate(year, monthIdx, 1));

    const focused = this.focusedDate();
    const alreadyThere = this.adapter.getYear(focused) === year && this.adapter.getMonth(focused) === monthIdx;
    if (!alreadyThere) this.focusedDate.set(this.adapter.createDate(year, monthIdx, 1));

    this.setViewMode('day');
    afterNextRender(() => this.focusActiveCell(), { injector: this.injector });
  }

  /**
   * From the year view to the month view, with the same focus restoration; the landing view is chips.
   * Under `granularity="quarter"` the landing view is the quarters, and under
   * `granularity="year"` the year is the pick.
   */
  protected onYearSelect(year: number): void {
    if (this.isYearDisabled(year)) return;
    if (this.picksChips()) {
      this.pickChip(this.yearsView().indexOf(year), this.adapter.createDate(year, 0, 1));
      return;
    }
    const v = this.viewDate();
    this.viewDate.set(this.adapter.createDate(year, this.adapter.getMonth(v), 1));
    this.setViewMode(this.homeView() === 'quarter' ? 'quarter' : 'month');
    afterNextRender(() => this.focusActiveChip(), { injector: this.injector });
  }

  /** A quarter chip, which only `granularity="quarter"` renders: always a pick. */
  protected onQuarterSelect(index: number): void {
    if (this.isQuarterDisabled(index)) return;
    this.pickChip(index, this.chipStart(index));
  }

  /**
   * A chip that IS the pick. The view stays, so the chip keeps real focus, and
   * the ring is moved onto it: a click is a navigation too.
   */
  private pickChip(index: number, start: Date): void {
    if (this.readonly()) return;
    this.rovedChip.set(index);
    this.pick(start);
  }

  /**
   * Switch views and drop the chip ring with them.
   *
   * Every view change is the only thing that changes what the chips MEAN, so it
   * is the one place the ring has to forget where it was — otherwise a year
   * picked at index 7 rings the eighth MONTH on the way back down.
   */
  private setViewMode(view: WrCalendarViewMode): void {
    this.rovedChip.set(null);
    this.viewMode.set(view);
  }

  private stepViewDate(direction: -1 | 1): Date {
    const v = this.viewDate();
    switch (this.viewMode()) {
      case 'day':
        return this.adapter.addMonths(v, direction);
      case 'month':
      case 'quarter':
        return this.adapter.addYears(v, direction);
      case 'year':
        return this.adapter.addYears(v, direction * 12);
    }
  }

  // Cell state predicates (used by template)

  /** Through the adapter, not `Date#getDate`: a zoned adapter's day is not the browser's. */
  protected dayOfMonth(date: Date): number {
    return this.adapter.getDate(date);
  }

  protected readonly todayVisible = computed(
    () => this.showToday() && this.mode() === 'single' && this.granularity() === 'day'
  );

  // A method, not a computed: the day is read at each check, so a calendar left open
  // past midnight acts on the real today. `isToday()` keeps the cached highlight.
  protected todayDisabled(): boolean {
    return this.readonly() || this.isDisabled(this.zoneToday());
  }

  protected goToday(): void {
    if (this.todayDisabled()) return;
    const today = this.zoneToday();
    this.onCellClick(today);
    this.viewDate.set(today);
    this.setViewMode('day');
    this.sayTitle();
  }

  protected isToday(date: Date): boolean {
    return this.adapter.isSameDay(date, this.today());
  }

  protected isOutOfMonth(date: Date): boolean {
    return !this.adapter.isSameMonth(date, this.viewDate());
  }

  protected isSelected(date: Date): boolean {
    // A picked week reads as a band: its two ends filled, the days between tinted.
    const week = this.pickedWeek();
    if (week) return this.adapter.isSameDay(date, week[0]) || this.adapter.isSameDay(date, week[1]);
    if (this.mode() === 'single') {
      const v = this.date();
      return v ? this.adapter.isSameDay(date, v) : false;
    }
    const [start, end] = this.range();
    if (start && this.adapter.isSameDay(date, start)) return true;
    if (end && this.adapter.isSameDay(date, end)) return true;
    return false;
  }

  /**
   * What `aria-selected` says. Every day of a picked week is selected, though
   * only its two ends are drawn filled.
   */
  protected isAriaSelected(date: Date): boolean {
    return this.isSelected(date) || (!!this.pickedWeek() && this.isInRange(date));
  }

  protected isInRange(date: Date): boolean {
    const week = this.pickedWeek();
    if (week) return this.adapter.compareDate(date, week[0]) > 0 && this.adapter.compareDate(date, week[1]) < 0;
    if (this.mode() !== 'range') return false;
    const [start, end] = this.range();
    if (!start || !end) return false;
    return this.adapter.compareDate(date, start) > 0 && this.adapter.compareDate(date, end) < 0;
  }

  protected isRangeStart(date: Date): boolean {
    const span = this.span();
    return !!span && this.adapter.isSameDay(date, span[0]);
  }

  protected isRangeEnd(date: Date): boolean {
    const span = this.span();
    return !!span && this.adapter.isSameDay(date, span[1]);
  }

  protected isInRangePreview(date: Date): boolean {
    const hoverWeek = this.hoverWeek();
    if (this.mode() !== 'range') {
      // The week a click would pick, whole, unless it is the one already picked.
      if (!hoverWeek || this.isAriaSelected(date)) return false;
      return this.adapter.compareDate(date, hoverWeek[0]) >= 0 && this.adapter.compareDate(date, hoverWeek[1]) <= 0;
    }
    const [start, end] = this.range();
    const hover = this.hoverDate();
    if (!start || end || !hover) return false;
    const before = this.adapter.compareDate(start, hover) <= 0;
    if (hoverWeek) {
      // The hovered week is part of what a click would take, up to its far end.
      return before
        ? this.adapter.compareDate(date, start) > 0 && this.adapter.compareDate(date, hoverWeek[1]) <= 0
        : this.adapter.compareDate(date, hoverWeek[0]) >= 0 && this.adapter.compareDate(date, start) < 0;
    }
    const lo = before ? start : hover;
    const hi = before ? hover : start;
    return this.adapter.compareDate(date, lo) > 0 && this.adapter.compareDate(date, hi) < 0;
  }

  protected isFocused(date: Date): boolean {
    return this.adapter.isSameDay(date, this.focusedDate());
  }

  protected isDisabled(date: Date): boolean {
    if (this.disabled()) return true;
    const min = asBound(this.min());
    if (min && this.adapter.compareDate(date, min) < 0) return true;
    const max = asBound(this.max());
    if (max && this.adapter.compareDate(date, max) > 0) return true;
    const filter = this.dateFilter();
    if (filter && !filter(date)) return true;
    return false;
  }

  // Month / quarter / year view predicates

  /**
   * The first day of the period the chip at `index` names, in the view on
   * screen: a month or a quarter of the year in the header, or a year of the
   * twelve on the page.
   */
  private chipStart(index: number): Date {
    const year = this.adapter.getYear(this.viewDate());
    switch (this.viewMode()) {
      case 'quarter':
        return this.adapter.createDate(year, index * 3, 1);
      case 'year':
        return this.adapter.createDate(this.yearsView()[index] ?? year, 0, 1);
      default:
        return this.adapter.createDate(year, index, 1);
    }
  }

  /** Whether `date` falls in the period the chip at `index` names. */
  private isInChip(date: Date, index: number): boolean {
    const chip = this.chipStart(index);
    if (this.adapter.getYear(date) !== this.adapter.getYear(chip)) return false;
    switch (this.viewMode()) {
      case 'quarter':
        return Math.floor(this.adapter.getMonth(date) / 3) === index;
      case 'year':
        return true;
      default:
        return this.adapter.getMonth(date) === index;
    }
  }

  /** The chip the view itself points at: see {@link currentChip}. */
  protected isChipCurrent(index: number): boolean {
    return this.currentChip() === index;
  }

  /**
   * Whether the chip holds the selection. On the way to a finer view it marks
   * where the selection is; where the chip is the pick, both ends of a range
   * count.
   */
  protected isChipSelected(index: number): boolean {
    if (this.mode() === 'single') {
      const v = this.date();
      return !!v && this.isInChip(v, index);
    }
    const [start, end] = this.range();
    if (start && this.isInChip(start, index)) return true;
    return this.picksChips() && !!end && this.isInChip(end, index);
  }

  /** A chip strictly between the two ends of a picked range of periods. */
  protected isChipInRange(index: number): boolean {
    if (this.mode() !== 'range' || !this.picksChips()) return false;
    const [start, end] = this.range();
    if (!start || !end || this.isChipSelected(index)) return false;
    const chip = this.chipStart(index);
    return this.adapter.compareDate(chip, start) > 0 && this.adapter.compareDate(chip, end) < 0;
  }

  /** A chip the range would take if the hovered one were clicked. */
  protected isChipRangePreview(index: number): boolean {
    if (this.mode() !== 'range' || !this.picksChips()) return false;
    const [start, end] = this.range();
    const hover = this.hoverDate();
    if (!start || end || !hover || this.isChipSelected(index)) return false;
    const before = this.adapter.compareDate(start, hover) <= 0;
    const chip = this.chipStart(index);
    return (
      this.adapter.compareDate(chip, before ? start : hover) >= 0 &&
      this.adapter.compareDate(chip, before ? hover : start) <= 0
    );
  }

  protected onChipEnter(index: number): void {
    if (this.mode() === 'range' && this.picksChips() && !this.readonly()) {
      this.hoverDate.set(this.previewOpenOnly() && this.isChipDisabled(index) ? null : this.chipStart(index));
    }
  }

  /**
   * Whether `min`, `max` or, where the span is what a click picks, `dateFilter`
   * closes every day from `start` to `end`. A filter is asked only about a
   * period that can be picked: on the way to the day grid a month stays open,
   * as it always has, and its days say which of them are closed.
   */
  private isSpanClosed(start: Date, end: Date): boolean {
    if (this.disabled()) return true;
    const min = asBound(this.min());
    if (min && this.adapter.compareDate(end, min) < 0) return true;
    const max = asBound(this.max());
    if (max && this.adapter.compareDate(start, max) > 0) return true;
    const filter = this.dateFilter();
    if (!filter || !this.picksChips()) return false;
    for (let day = start; this.adapter.compareDate(day, end) <= 0; day = this.adapter.addDays(day, 1)) {
      if (filter(day)) return false;
    }
    return true;
  }

  protected isMonthDisabled(monthIdx: number): boolean {
    const year = this.adapter.getYear(this.viewDate());
    const monthStart = this.adapter.createDate(year, monthIdx, 1);
    return this.isSpanClosed(monthStart, wrPeriodEnd(this.adapter, monthStart, 'month'));
  }

  protected isQuarterDisabled(index: number): boolean {
    const year = this.adapter.getYear(this.viewDate());
    const quarterStart = this.adapter.createDate(year, index * 3, 1);
    return this.isSpanClosed(quarterStart, wrPeriodEnd(this.adapter, quarterStart, 'quarter'));
  }

  protected isYearDisabled(year: number): boolean {
    return this.isSpanClosed(this.adapter.createDate(year, 0, 1), this.adapter.createDate(year, 11, 31));
  }

  // Interaction

  protected onCellClick(date: Date): void {
    // The one way a pick reaches the models, so the one place `readonly` guards.
    if (this.readonly() || this.isDisabled(date)) return;
    this.pick(date);
    this.focusedDate.set(date);
    if (!this.adapter.isSameMonth(date, this.viewDate())) {
      this.viewDate.set(date);
    }
  }

  /**
   * Writes a pick to the models: the day itself, or under a `granularity` the
   * first day of the period it is in.
   */
  private pick(date: Date): void {
    if (this.mode() === 'single') {
      const period = this.period();
      const picked = period ? wrPeriodStart(this.adapter, date, period) : this.adapter.clone(date);
      this.date.set(picked);
      this.seenOwn = picked;
      this.mirrorToValue(picked);
    } else {
      this.applyRangeClick(date);
      this.seenOwn = this.range();
      this.mirrorToValue(this.seenOwn);
    }
  }

  protected onCellEnter(date: Date): void {
    // No preview while read-only: it draws the range a click would not make.
    if ((this.mode() === 'range' || this.period() === 'week') && !this.readonly()) {
      this.hoverDate.set(this.previewOpenOnly() && this.isDisabled(date) ? null : date);
    }
  }

  /**
   * Focus the calendar, which is what Signal Forms calls to focus this control.
   * Focus goes where Tab would put it: the day or the chip holding the roving
   * tab stop, since the host has none of its own.
   */
  focus(options?: FocusOptions): void {
    this.host.nativeElement
      .querySelector<HTMLElement>('.wr-calendar__day[tabindex="0"], .wr-calendar__chip[tabindex="0"]')
      ?.focus(options);
  }

  /**
   * Leaving the calendar marks a bound field touched. A `relatedTarget` inside
   * the host is focus moving between cells, chips and the header, which is not
   * leaving.
   */
  protected onFocusOut(event: FocusEvent): void {
    const next = event.relatedTarget;
    if (next instanceof Node && this.host.nativeElement.contains(next)) return;
    this.touch.emit();
  }

  /** Mirrors the mode's own model onto `value`. An empty range is `null`, as a form reads "nothing picked". */
  private mirrorToValue(own: Date | WrCalendarRange | null): void {
    const next = Array.isArray(own) && !own[0] && !own[1] ? null : own;
    this.seenValue = next;
    this.value.set(next);
  }

  /** `value` as the `range` model holds it. A lone `Date` is not a range and reads as empty. */
  private asRange(value: WrCalendarValue): WrCalendarRange {
    return Array.isArray(value) ? (value as WrCalendarRange) : EMPTY_RANGE;
  }

  protected onCellLeave(): void {
    this.hoverDate.set(null);
  }

  /**
   * Under a `granularity` each end is widened to its period: the start to the
   * period's first day and the end to its last, so the range is still an
   * inclusive run of days.
   */
  private applyRangeClick(date: Date): void {
    const period = this.period();
    const [start, end] = this.range();
    const from = period ? wrPeriodStart(this.adapter, date, period) : this.adapter.clone(date);
    if (!start || (start && end)) {
      this.range.set([from, null]);
      return;
    }
    if (this.adapter.compareDate(date, start) < 0) {
      this.range.set([from, period ? wrPeriodEnd(this.adapter, start, period) : start]);
    } else {
      this.range.set([start, period ? wrPeriodEnd(this.adapter, date, period) : this.adapter.clone(date)]);
    }
    this.hoverDate.set(null);
  }

  // Keyboard

  protected onKeyDown(event: KeyboardEvent): void {
    if (this.disabled()) return;

    // Alt, Ctrl and Meta with an arrow belong to the browser (history, word jumps),
    // and Ctrl or Meta with a paging key to its tab switching. Shift + PageUp and
    // PageDown stay: they are the year step.
    const chord = event.altKey || event.ctrlKey || event.metaKey;
    if (event.key.startsWith('Arrow') && chord) return;
    if ((event.ctrlKey || event.metaKey) && ['PageUp', 'PageDown', 'Home', 'End'].includes(event.key)) return;

    // The listener sits on the HOST, which also wraps the nav header — so
    // without this every key aimed at a `‹` button drove the day grid instead,
    // and the `preventDefault()` below cancelled the button's own activation:
    // Enter on `‹` picked a day the user never touched, ArrowDown on the header
    // yanked real focus into the grid. The host element itself is deliberately
    // let through: `WrCalendarHarness` sends its keys to `<wr-calendar>` rather
    // than to a cell, because the calendar moves focus in an `afterNextRender`
    // and jsdom often has focus nowhere at all.
    const target = event.target as Element | null;
    if (target !== this.host.nativeElement && target?.closest('.wr-calendar__header, .wr-calendar__today')) return;

    // The month and year views are listboxes, and the arrows belong to them
    // while they are up — there is no day grid on screen to drive. Their chips
    // are real `<button>`s, so Enter and Space fall through to the browser's own
    // activation and must not be swallowed here.
    if (this.viewMode() !== 'day') {
      this.onChipKeyDown(event);
      return;
    }

    const current = this.focusedDate();
    let next: Date | null = null;
    // Which way the key travels, so a landing on a closed-off day can keep
    // going instead of stopping on it. See `nearestEnabledToward`.
    let dir: 1 | -1 = 1;

    switch (this.inlineKey(event.key)) {
      case 'ArrowLeft':
        next = this.adapter.addDays(current, -1);
        dir = -1;
        break;
      case 'ArrowRight':
        next = this.adapter.addDays(current, 1);
        break;
      case 'ArrowUp':
        next = this.adapter.addDays(current, -7);
        dir = -1;
        break;
      case 'ArrowDown':
        next = this.adapter.addDays(current, 7);
        break;
      case 'Home': {
        const dow = this.adapter.getDayOfWeek(current);
        const first = this.adapter.getFirstDayOfWeek();
        next = this.adapter.addDays(current, -((dow - first + 7) % 7));
        dir = -1;
        break;
      }
      case 'End': {
        const dow = this.adapter.getDayOfWeek(current);
        const first = this.adapter.getFirstDayOfWeek();
        next = this.adapter.addDays(current, 6 - ((dow - first + 7) % 7));
        break;
      }
      case 'PageUp':
        next = event.shiftKey ? this.adapter.addYears(current, -1) : this.adapter.addMonths(current, -1);
        dir = -1;
        break;
      case 'PageDown':
        next = event.shiftKey ? this.adapter.addYears(current, 1) : this.adapter.addMonths(current, 1);
        break;
      case 'Enter':
      case ' ':
        event.preventDefault();
        this.onCellClick(current);
        return;
    }

    if (!next) return;
    event.preventDefault();

    // The seed is routed through `nearestEnabled` for a reason, and navigation
    // needs the same care: a cell renders `disabled` AND carries the grid's only
    // `tabindex="0"`, so parking the ring on a closed-off day leaves zero
    // tabbable cells — the user tabs out of the calendar and can never tab back
    // in. Real focus splits from the ring too, because `.focus()` on a disabled
    // button is a no-op. Reached by nothing more exotic than `[minDate]`.
    const landing = this.nearestEnabledToward(next, dir);
    if (!landing) return;
    next = landing;

    this.focusedDate.set(next);
    if (!this.adapter.isSameMonth(next, this.viewDate())) {
      this.viewDate.set(next);
    }
    // `afterNextRender`, NOT `queueMicrotask`. Under zoneless CD the scheduler
    // runs change detection in a macrotask, so a microtask fires FIRST — the
    // `--focused` class is still on the cell we just left, and this focuses
    // that one. The ring moved and real focus did not, permanently: a screen
    // reader kept announcing the previous day.
    afterNextRender(() => this.focusActiveCell(true), { injector: this.injector });
  }

  /**
   * Arrow / Home / End inside the month or year listbox — the roving half of the
   * pattern their `role` has always claimed.
   *
   * Steps by one along the row and by a full row vertically, and the inline pair
   * mirrors under `dir="rtl"` for the same reason the grid's does: those two keys
   * name a side of the screen. The page does NOT wrap or spill into the next
   * one — a month list is twelve fixed cells, and the header's `‹` / `›` are what
   * change which twelve. Anything else (Enter, Space, Tab, Escape) is left to the
   * button and to whatever owns the calendar.
   */
  private onChipKeyDown(event: KeyboardEvent): void {
    const view = this.viewMode();
    if (view === 'day') return;
    const cols = CHIP_COLS[view];
    const count = this.chipCount();
    const current = this.activeChip();
    // Assigned on every branch that does not return, so it needs no placeholder.
    let next: number;
    // Which way to keep looking when the landing chip is closed off, exactly as
    // `nearestEnabledToward` does for days.
    let dir: 1 | -1 = 1;

    switch (this.inlineKey(event.key)) {
      case 'ArrowLeft':
        next = current - 1;
        dir = -1;
        break;
      case 'ArrowRight':
        next = current + 1;
        break;
      case 'ArrowUp':
        next = current - cols;
        dir = -1;
        break;
      case 'ArrowDown':
        next = current + cols;
        break;
      case 'Home':
        next = 0;
        break;
      case 'End':
        next = count - 1;
        dir = -1;
        break;
      default:
        return;
    }

    const landing = this.enabledChipToward(next, dir);
    if (landing === null) return;

    event.preventDefault();
    this.rovedChip.set(landing);
    // `afterNextRender`, not `queueMicrotask` — same trap as the grid: under
    // zoneless CD the microtask runs before the new `tabindex` is in the DOM, so
    // the focus call would land on the chip the ring just left.
    afterNextRender(() => this.focusActiveChip(true), { injector: this.injector });
  }

  /** How many chips the current view renders, read rather than assumed. */
  private chipCount(): number {
    switch (this.viewMode()) {
      case 'month':
        return this.monthsView().length;
      case 'quarter':
        return this.quartersView.length;
      default:
        return this.yearsView().length;
    }
  }

  /** Whether the chip at `index` refuses selection in the current view. */
  private isChipDisabled(index: number): boolean {
    if (this.viewMode() === 'month') return this.isMonthDisabled(index);
    if (this.viewMode() === 'quarter') return this.isQuarterDisabled(index);
    const year = this.yearsView()[index];
    return year === undefined || this.isYearDisabled(year);
  }

  /** The chip the view itself points at: the month, quarter or year currently on screen. */
  private currentChip(): number {
    if (this.viewMode() === 'month') return this.adapter.getMonth(this.viewDate());
    if (this.viewMode() === 'quarter') return Math.floor(this.adapter.getMonth(this.viewDate()) / 3);
    const index = this.yearsView().indexOf(this.adapter.getYear(this.viewDate()));
    return index === -1 ? 0 : index;
  }

  /**
   * The first selectable chip at or after `from`, else the first before it, else
   * `from` unchanged when the whole page is closed off — the chip version of
   * {@link nearestEnabled}, and it exists for the same reason: the ring carries
   * the only `tabindex="0"`, and a disabled button cannot hold it.
   */
  private nearestEnabledChip(from: number): number {
    const count = this.chipCount();
    const start = Math.min(Math.max(from, 0), count - 1);
    if (!this.isChipDisabled(start)) return start;

    for (const step of [1, -1] as const) {
      const found = this.enabledChipToward(start + step, step);
      if (found !== null) return found;
    }
    return start;
  }

  /**
   * The first selectable chip at `from` or beyond it in `step`'s direction, else
   * null when that whole direction is closed off — which is the answer for an
   * ArrowLeft on the first chip: stay put.
   */
  private enabledChipToward(from: number, step: 1 | -1): number | null {
    for (let i = from; i >= 0 && i < this.chipCount(); i += step) {
      if (!this.isChipDisabled(i)) return i;
    }
    return null;
  }

  private focusActiveChip(byKey = false): void {
    // By the tab stop, not by index: it is the same element the ring is on, and
    // asking for it this way cannot drift out of step with the template.
    this.host.nativeElement
      .querySelector<HTMLElement>('.wr-calendar__chip[tabindex="0"]')
      ?.focus(byKey ? { focusVisible: true } : undefined);
  }

  /**
   * The first selectable day at or after `candidate`, else the first before it,
   * else `candidate` unchanged when everything nearby is closed off. Bounded at
   * a year each way so a pathological `dateFilter` cannot spin.
   */
  private nearestEnabled(candidate: Date): Date {
    if (!this.isDisabled(candidate)) return candidate;

    for (const step of [1, -1] as const) {
      let probe = candidate;
      for (let i = 0; i < 366; i++) {
        probe = this.adapter.addDays(probe, step);
        if (!this.isDisabled(probe)) return probe;
      }
    }
    return candidate;
  }

  /**
   * The first selectable day at `candidate` or beyond it in `step`'s direction,
   * else null when that whole direction is closed off — which is the answer for
   * an ArrowLeft that would cross `min`: stay put.
   *
   * Direction matters. Reusing `nearestEnabled`, which probes forward first,
   * would send an ArrowLeft over a disabled weekend straight back to the day it
   * started from, so the ring could never cross the hole.
   */
  private nearestEnabledToward(candidate: Date, step: 1 | -1): Date | null {
    let probe = candidate;
    for (let i = 0; i < 366; i++) {
      if (!this.isDisabled(probe)) return probe;
      probe = this.adapter.addDays(probe, step);
    }
    return null;
  }

  private focusActiveCell(byKey = false): void {
    const el = this.host.nativeElement.querySelector('.wr-calendar__day--focused');
    (el as HTMLElement | null)?.focus(byKey ? { focusVisible: true } : undefined);
  }

  /** Used by the template's `track` expression. */
  protected trackByTime(_: number, date: Date): number {
    return date.getTime();
  }

  /**
   * The key as the GRID sees it.
   *
   * Arrow keys follow visual order, and a calendar grid mirrors under
   * `dir="rtl"`: the day to the visual right of today is yesterday. Only the
   * inline pair swaps — Up/Down step a week either way, and PageUp/PageDown and
   * Home/End are semantic rather than physical.
   */
  private inlineKey(key: string): string {
    if (this.dir?.value !== 'rtl') return key;
    if (key === 'ArrowRight') return 'ArrowLeft';
    if (key === 'ArrowLeft') return 'ArrowRight';
    return key;
  }
}
