/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { Directionality } from '@angular/cdk/bidi';
import { coerceBooleanProperty } from '@angular/cdk/coercion';
import { NgTemplateOutlet } from '@angular/common';
import type { TemplateRef } from '@angular/core';
import {
  Component,
  DOCUMENT,
  DestroyRef,
  ElementRef,
  Injector,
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

import { WrButton, WrButtonGroup } from 'ngwr/button';
import { WrDateAdapter } from 'ngwr/date';
import { useI18nFormatter, useI18nText } from 'ngwr/i18n';
import { wrNumAttr, wrCheckStyles } from 'ngwr/utils';

import { WrCalendarEventTemplate } from './event-calendar-event-template';
import type {
  WrCalendarEvent,
  WrCalendarEventChange,
  WrCalendarEventContext,
  WrCalendarSlot,
  WrCalendarView,
} from './types';

/**
 * Stands in for the consumer input `useI18nText` expects — the header strings take no
 * label inputs of their own.
 */

const MINUTES_PER_DAY = 24 * 60;

/** Longest delay `setTimeout` accepts. */
const MAX_TIMEOUT = 2 ** 31 - 1;
const DAYS_PER_WEEK = 7;
const MONTH_ROWS = 6;

/**
 * A chip that spans whole days — every month-view event, and the all-day band
 * of the time views. It lives in the cell where its segment STARTS and reaches
 * right with a `calc()` width, so it stays inside one `role="gridcell"` however
 * far it spans.
 */
interface BandChip {
  readonly key: string;
  readonly event: WrCalendarEvent;
  /** Index of the day it starts on, within the row it was laid out against. */
  readonly column: number;
  readonly span: number;
  readonly lane: number;
  readonly continuesBefore: boolean;
  readonly continuesAfter: boolean;
}

/**
 * A chip positioned against the time grid. Same rule — it belongs to the cell
 * holding its start — but sized in percentages OF THAT CELL, which works only
 * because every slot row is the same height.
 */
interface TimeChip {
  readonly key: string;
  readonly event: WrCalendarEvent;
  /** Offset into the start cell, 0–100. */
  readonly top: number;
  /** Height as a multiple of the cell, ×100. */
  readonly height: number;
  /**
   * Lane offset from the column's inline START, 0–100 — not from its physical
   * left. Concurrent events are laid out in reading order, so under `dir="rtl"`
   * lane 0 belongs at the right; a physical `left` would read the cluster
   * back-to-front, which is the one thing in this component that was not logical.
   */
  readonly inlineStart: number;
  /** Lane width as a share of the column, 0–100. */
  readonly width: number;
  readonly continuesBefore: boolean;
  readonly continuesAfter: boolean;
}

interface DayCell {
  readonly date: Date;
  readonly key: string;
  readonly day: string;
  readonly label: string;
  readonly inMonth: boolean;
  readonly isToday: boolean;
  readonly bands: readonly BandChip[];
  readonly hidden: number;
}

interface MonthWeek {
  readonly key: string;
  readonly days: readonly DayCell[];
  /**
   * How many lanes the row's chips fill. The chips are absolutely positioned,
   * so this is the only way the row's height can know about them.
   */
  readonly lanes: number;
}

interface TimeCell {
  readonly date: Date;
  readonly label: string;
  readonly chips: readonly TimeChip[];
}

interface TimeRow {
  readonly key: string;
  readonly label: string;
  /** Minutes from midnight — also what the drag target reads off the cell. */
  readonly minutes: number;
  readonly major: boolean;
  readonly cells: readonly TimeCell[];
}

interface ColumnHeader {
  readonly key: string;
  readonly date: Date;
  readonly weekday: string;
  readonly day: string;
  readonly label: string;
  readonly isToday: boolean;
}

/** Live drag state. `null` whenever the pointer is not down on a chip. */
interface DragState {
  readonly event: WrCalendarEvent;
  readonly kind: 'move' | 'resize';
  readonly originDate: Date;
  readonly originMinutes: number;
  readonly pointerId: number;
}

/**
 * Month / week / day event calendar with drag to move and resize.
 *
 * `events` is an INPUT, never mutated: a drag emits `eventChange` describing
 * where the event would land and stops there. Apply it to your own state and
 * the calendar re-renders — so an unhandled output is a cancelled drag, an
 * optimistic update is one `set`, and a rejected server write needs no rollback
 * path inside the component.
 *
 * Every chip lives inside the `role="gridcell"` where it starts and reaches out
 * with `calc()` widths or percentage heights. That is what keeps the ARIA grid
 * valid — an events layer floating over the grid would leave rows owning
 * something other than cells — and it means no pixel measurement anywhere.
 *
 * **Keyboard.** The grid is one tab stop with a roving cursor: arrows move by
 * day (left / right) and by week or slot (up / down), `Home` / `End` jump to
 * the ends of the row, `Enter` on an empty cell emits `slotClick`, and `Enter`
 * on a cell holding events focuses the first chip (`Escape` returns). On a
 * focused chip, `Alt` + arrows move the event — the keyboard equivalent of the
 * drag, emitting the same `eventChange`.
 *
 * Date math and formatting go through {@link WrDateAdapter} — the native one
 * unless `provideWr(withDates(...))` registers another.
 *
 * @example
 * ```html
 * <wr-event-calendar
 *   editable
 *   [events]="events()"
 *   [(view)]="view"
 *   [(date)]="anchor"
 *   (eventChange)="apply($event)"
 *   (slotClick)="compose($event)"
 * />
 * ```
 *
 * @see https://ngwr.dev/reference/components/event-calendar
 */
@Component({
  selector: 'wr-event-calendar',
  templateUrl: './event-calendar.html',
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'wr-event-calendar',
    '[class]': 'classes()',
    // A drag has to end wherever the pointer is released, including outside the
    // chip it started on — so the host owns the release, not the chip.
    '(pointerup)': 'onPointerUp($event)',
    '(pointercancel)': 'drag.set(null)',
  },
  imports: [NgTemplateOutlet, WrButton, WrButtonGroup],
})
export class WrEventCalendar {
  constructor() {
    if (typeof ngDevMode === 'undefined' || ngDevMode) wrCheckStyles('event-calendar');
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      // The first render may have read today just before a midnight that has passed since.
      this.midnight.update(n => n + 1);
      let timer: ReturnType<typeof setTimeout> | undefined;
      // Read tracked: a display zone that changes moves the next midnight too.
      effect(
        () => {
          this.midnight();
          const now = this.adapter.today();
          // From today's start, not from now: a day added to a late hour can land in a DST gap.
          const start = this.adapter.createDate(
            this.adapter.getYear(now),
            this.adapter.getMonth(now),
            this.adapter.getDate(now)
          );
          const tomorrow = this.adapter.addDays(start, 1);
          const next = this.adapter.createDate(
            this.adapter.getYear(tomorrow),
            this.adapter.getMonth(tomorrow),
            this.adapter.getDate(tomorrow)
          );
          untracked(() => {
            clearTimeout(timer);
            const wait = Math.min(Math.max(next.getTime() - Date.now(), 1000), MAX_TIMEOUT);
            timer = setTimeout(() => this.midnight.update(n => n + 1), wait);
          });
        },
        { injector: this.injector }
      );
      destroyRef.onDestroy(() => clearTimeout(timer));
    });
  }

  /** Everything to render. Never mutated — see `eventChange`. */
  readonly events = input<readonly WrCalendarEvent[]>([]);

  /** Which span is shown. Two-way bindable. @default 'month' */
  readonly view = model<WrCalendarView>('month');

  /** Any date inside the shown span. Two-way bindable. */
  readonly date = model<Date>(new Date());

  /** Which buttons the view switcher offers. Empty hides it. */
  readonly views = input<readonly WrCalendarView[]>(['month', 'week', 'day']);

  /** Allow dragging chips to move and resize them. @default false */
  readonly editable = input(false, { transform: coerceBooleanProperty });

  /** Minutes per row in the time views — also the drag snap. @default 30 */
  readonly slotMinutes = input(30, { transform: wrNumAttr(30) });

  /** First hour the time views show. @default 0 */
  readonly dayStartHour = input(0, { transform: wrNumAttr(0) });

  /** First hour they do NOT show, exclusive. @default 24 */
  readonly dayEndHour = input(24, { transform: wrNumAttr(24) });

  /** Lanes a month cell shows before collapsing the rest into “+N more”. @default 3 */
  readonly maxLanes = input(3, { transform: wrNumAttr(3) });

  /** Hide the built-in header — supply your own navigation instead. @default false */
  readonly hideHeader = input(false, { transform: coerceBooleanProperty });

  /** A chip was activated. */
  readonly eventClick = output<WrCalendarEvent>();

  /** Empty space was activated — the slot the user pointed at. */
  readonly slotClick = output<WrCalendarSlot>();

  /** A drag or an `Alt` + arrow finished. Apply it yourself; nothing moves until you do. */
  readonly eventChange = output<WrCalendarEventChange>();

  private readonly adapter = inject<WrDateAdapter<Date>>(WrDateAdapter).zoned();
  private readonly document = inject(DOCUMENT);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  /** Bumped at each midnight, so a calendar left open does not keep marking yesterday. */
  private readonly midnight = signal(0);
  /** The adapter's today; a computed that reads it also runs again at each midnight. */
  private today(): Date {
    this.midnight();
    return this.adapter.today();
  }
  private readonly dir = inject(Directionality, { optional: true });
  private readonly chipTpl = contentChild(WrCalendarEventTemplate);

  /** Text of the button that jumps to today. Falls back to `eventCalendar.today`, then `'Today'`. */
  readonly todayLabel = input<string | null>(null);

  /** Accessible name of the back arrow. Falls back to `eventCalendar.previous`, then `'Previous'`. */
  readonly previousLabel = input<string | null>(null);

  /** Accessible name of the forward arrow. Falls back to `eventCalendar.next`, then `'Next'`. */
  readonly nextLabel = input<string | null>(null);

  /** Text of the all-day band, also read as the time of an all-day event. Falls back to `eventCalendar.allDay`, then `'All day'`. */
  readonly allDayLabel = input<string | null>(null);

  /** Accessible name of the time gutter column. Falls back to `eventCalendar.time`, then `'Time'`. */
  readonly timeLabel = input<string | null>(null);

  /** Text of the month option in the view switcher. Falls back to `eventCalendar.month`, then `'Month'`. */
  readonly monthLabel = input<string | null>(null);

  /** Text of the week option in the view switcher. Falls back to `eventCalendar.week`, then `'Week'`. */
  readonly weekLabel = input<string | null>(null);

  /** Text of the day option in the view switcher. Falls back to `eventCalendar.day`, then `'Day'`. */
  readonly dayLabel = input<string | null>(null);

  // Reactive: a calendar is as long-lived as the page it sits on, so a catalog that
  // finishes loading after construction — or a locale switch — has to reach these.
  // Resolved once, as they were, they froze the English defaults in place.
  protected readonly resolvedTodayLabel = useI18nText(this.todayLabel, 'eventCalendar.today', 'Today');
  protected readonly resolvedPreviousLabel = useI18nText(this.previousLabel, 'eventCalendar.previous', 'Previous');
  protected readonly resolvedNextLabel = useI18nText(this.nextLabel, 'eventCalendar.next', 'Next');
  protected readonly resolvedAllDayLabel = useI18nText(this.allDayLabel, 'eventCalendar.allDay', 'All day');
  protected readonly resolvedTimeLabel = useI18nText(this.timeLabel, 'eventCalendar.time', 'Time');
  protected readonly moreLabel = useI18nFormatter('eventCalendar.more', '+{{count}} more');
  // The five composed strings. Each was a template literal, which localises the
  // words inside it and freezes the word ORDER and the punctuation between them
  // — `wr-calendar` learned the same thing one component over and its
  // `calendar.header` / `.yearRange` / `.dayLabel` are the shape copied here.
  private readonly headerText = useI18nFormatter('eventCalendar.header', '{{month}} {{year}}');
  private readonly rangeText = useI18nFormatter('eventCalendar.range', '{{from}} – {{to}}');
  private readonly chipLabelText = useI18nFormatter('eventCalendar.chipLabel', '{{title}}, {{time}}');
  private readonly slotLabelText = useI18nFormatter('eventCalendar.slotLabel', '{{time}} — {{date}}');
  private readonly allDayCellText = useI18nFormatter('eventCalendar.allDayCellLabel', '{{label}} — {{date}}');
  protected readonly resolvedMonthLabel = useI18nText(this.monthLabel, 'eventCalendar.month', 'Month');
  protected readonly resolvedWeekLabel = useI18nText(this.weekLabel, 'eventCalendar.week', 'Week');
  protected readonly resolvedDayLabel = useI18nText(this.dayLabel, 'eventCalendar.day', 'Day');

  protected readonly viewLabels = computed<Record<WrCalendarView, string>>(() => ({
    month: this.resolvedMonthLabel(),
    week: this.resolvedWeekLabel(),
    day: this.resolvedDayLabel(),
  }));

  /** Accessible name of the grid; overridable for a page with several. */
  readonly ariaLabel = input<string | null>(null);
  protected readonly resolvedAriaLabel = useI18nText(this.ariaLabel, 'eventCalendar.label', 'Calendar');

  /**
   * `[day, minutes]` of the roving cursor — `minutes === -1` means a month cell
   * or the all-day band. Raw, so it survives a view switch; read
   * {@link cursorCell}, which clamps it to what the current view actually has.
   */
  private readonly cursor = signal<readonly [number, number]>([0, -1]);

  /**
   * The cursor as the current view can honour it. Exactly one cell may carry
   * `tabindex="0"`, so a stale coordinate — the 09:30 row after switching to
   * month, day 34 after switching to week — must fall back to a real cell
   * rather than leave the grid with no tab stop at all.
   */
  protected readonly cursorCell = computed<readonly [number, number]>(() => {
    const [day, minutes] = this.cursor();
    const columns = Math.max(1, this.days().length);
    const clamped = Math.min(columns - 1, Math.max(0, day));

    if (this.view() === 'month') return [clamped, -1];
    if (minutes === -1 && this.hasAllDay()) return [clamped, -1];

    const rows = this.rows();
    const known = rows.some(row => row.minutes === minutes);
    return [clamped, known ? minutes : (rows[0]?.minutes ?? 0)];
  });

  /** Non-null only while a pointer is down on a chip. @internal */
  protected readonly drag = signal<DragState | null>(null);

  protected readonly dragging = computed(() => this.drag()?.event.id ?? null);

  protected readonly chipTemplate = computed<TemplateRef<WrCalendarEventContext> | null>(
    () => this.chipTpl()?.template ?? null
  );

  protected readonly classes = computed(() => {
    const parts = [`wr-event-calendar--${this.view()}`];
    if (this.editable()) parts.push('wr-event-calendar--editable');
    if (this.drag()) parts.push('wr-event-calendar--dragging');
    return parts.join(' ');
  });

  // ---------------------------------------------------------------- ranges

  /** Inclusive-exclusive window the current view covers. */
  private readonly range = computed<readonly [Date, Date]>(() => {
    const anchor = this.startOfDay(this.date());
    switch (this.view()) {
      case 'day':
        return [anchor, this.adapter.addDays(anchor, 1)];
      case 'week': {
        const start = this.startOfWeek(anchor);
        return [start, this.adapter.addDays(start, DAYS_PER_WEEK)];
      }
      default: {
        const first = this.adapter.createDate(this.adapter.getYear(anchor), this.adapter.getMonth(anchor), 1);
        const start = this.startOfWeek(first);
        return [start, this.adapter.addDays(start, MONTH_ROWS * DAYS_PER_WEEK)];
      }
    }
  });

  /** Every day the view shows, left to right. */
  private readonly days = computed<readonly Date[]>(() => {
    const [start, end] = this.range();
    const count = Math.round((end.getTime() - start.getTime()) / (MINUTES_PER_DAY * 60_000));
    return Array.from({ length: count }, (_, i) => this.adapter.addDays(start, i));
  });

  /** Only what overlaps the window — everything downstream works off this. */
  private readonly visible = computed<readonly WrCalendarEvent[]>(() => {
    const [start, end] = this.range();
    return this.events()
      .filter(e => e.end.getTime() > start.getTime() && e.start.getTime() < end.getTime())
      .sort((a, b) => {
        const byStart = a.start.getTime() - b.start.getTime();
        // Ties go to the longer event, so a week-long band claims its lane
        // before the one-day events sitting alongside it.
        return byStart !== 0 ? byStart : b.end.getTime() - a.end.getTime();
      });
  });

  protected readonly title = computed(() => {
    const anchor = this.date();
    const months = this.adapter.getMonthNames('long');
    switch (this.view()) {
      case 'day':
        return this.adapter.format(anchor, 'longDate');
      case 'week': {
        const [start] = this.range();
        const last = this.adapter.addDays(start, DAYS_PER_WEEK - 1);
        return this.rangeText({
          from: this.adapter.format(start, 'mediumDate'),
          to: this.adapter.format(last, 'mediumDate'),
        });
      }
      default:
        return this.headerText({ month: months[this.adapter.getMonth(anchor)], year: this.adapter.getYear(anchor) });
    }
  });

  /**
   * What the header buttons last moved to, for the hidden status. Empty again as
   * soon as the title changes by any other route.
   */
  protected readonly navigated = linkedSignal({ source: this.title, computation: () => '' });

  private sayTitle(): void {
    const title = this.title();
    // A live region is silent about the text it already holds.
    this.navigated.set(this.navigated() === title ? `${title}\u00a0` : title);
  }

  /**
   * The adapter contract is "names ordered from `getFirstDayOfWeek()` onwards",
   * so the list is ALREADY rotated. Rotating it again here put every column one
   * day out for every locale whose week does not start on Sunday — invisible in
   * en-US, wrong everywhere else. `wr-calendar` consumes the same call directly.
   */
  protected readonly weekdayNames = computed(() => this.adapter.getDayOfWeekNames('short'));

  protected readonly switcher = computed(() => this.views().map(view => ({ view, label: this.viewLabels()[view] })));

  // ----------------------------------------------------------- month model

  protected readonly weeks = computed<readonly MonthWeek[]>(() => {
    const days = this.days();
    const events = this.visible();
    const weeks: MonthWeek[] = [];
    const month = this.adapter.getMonth(this.date());

    for (let w = 0; w * DAYS_PER_WEEK < days.length; w++) {
      const row = days.slice(w * DAYS_PER_WEEK, (w + 1) * DAYS_PER_WEEK);
      const { chips, hidden } = this.bandLayout(events, row, this.maxLanes());
      const bands = this.byColumn(chips, row.length);

      weeks.push({
        key: this.iso(row[0]),
        lanes: this.laneCount(chips),
        days: row.map((date, col) => ({
          date,
          key: this.iso(date),
          day: String(this.adapter.getDate(date)),
          label: this.adapter.format(date, 'longDate'),
          inMonth: this.adapter.getMonth(date) === month,
          isToday: this.adapter.isSameDay(date, this.today()),
          bands: bands[col],
          hidden: hidden[col],
        })),
      });
    }

    return weeks;
  });

  // ------------------------------------------------------------ time model

  protected readonly columns = computed<readonly ColumnHeader[]>(() => {
    const weekdays = this.adapter.getDayOfWeekNames('short');
    const first = this.adapter.getFirstDayOfWeek();
    return this.days().map(date => ({
      key: this.iso(date),
      date,
      // `weekdays` is indexed from the week's first day; `getDayOfWeek` is
      // absolute (0 = Sunday). Mixing the two spaces named Monday "Tue".
      weekday: weekdays[(this.adapter.getDayOfWeek(date) - first + DAYS_PER_WEEK) % DAYS_PER_WEEK],
      day: String(this.adapter.getDate(date)),
      label: this.adapter.format(date, 'longDate'),
      isToday: this.adapter.isSameDay(date, this.today()),
    }));
  });

  /** The all-day band above the time grid — same layout as a month week. */
  protected readonly allDayBands = computed<readonly BandChip[]>(() => {
    const days = this.days();
    const events = this.visible().filter(e => e.allDay === true || this.spansWholeDay(e));
    return this.bandLayout(events, days, Number.POSITIVE_INFINITY).chips;
  });

  protected readonly allDayCells = computed<readonly { date: Date; label: string; bands: readonly BandChip[] }[]>(
    () => {
      const days = this.days();
      const bands = this.byColumn(this.allDayBands(), days.length);
      return days.map((date, col) => ({
        date,
        label: this.allDayCellText({ label: this.resolvedAllDayLabel(), date: this.adapter.format(date, 'longDate') }),
        bands: bands[col],
      }));
    }
  );

  protected readonly hasAllDay = computed(() => this.allDayBands().length > 0);

  /** Lanes the all-day band fills — it has no `maxLanes` cap, so its row has to grow instead. */
  protected readonly allDayLanes = computed(() => this.laneCount(this.allDayBands()));

  protected readonly rows = computed<readonly TimeRow[]>(() => {
    const slot = Math.max(5, this.slotMinutes());
    const from = Math.max(0, Math.min(23, this.dayStartHour())) * 60;
    const to = Math.max(from + slot, Math.min(24, this.dayEndHour()) * 60);
    const days = this.days();
    const placed = this.timeLayout(days, slot).map(column => {
      const bySlot = new Map<number, TimeChip[]>();
      for (const { chip, slotMinutes } of column) {
        const chips = bySlot.get(slotMinutes);
        if (chips) chips.push(chip);
        else bySlot.set(slotMinutes, [chip]);
      }
      return bySlot;
    });
    const rows: TimeRow[] = [];

    // Each half of a cell's name is invariant along one axis: the day reads the
    // same down a column, the clock the same across a row. Formatting per CELL
    // asked the adapter for 336 of each on a default week (48 slots × 7 days)
    // where 48 clocks and 7 dates say the same thing, and
    // `WrNativeDateAdapter.format` builds a fresh `Intl.DateTimeFormat` per call.
    const dayLabels = days.map(date => this.adapter.format(date, 'longDate'));

    for (let minutes = from; minutes < to; minutes += slot) {
      const clock = this.clock(minutes);
      rows.push({
        key: String(minutes),
        minutes,
        major: minutes % 60 === 0,
        label: minutes % 60 === 0 ? clock : '',
        cells: days.map((date, col) => ({
          date,
          label: this.slotLabelText({ time: clock, date: dayLabels[col] }),
          chips: placed[col].get(minutes) ?? [],
        })),
      });
    }

    return rows;
  });

  // ------------------------------------------------------------------ nav

  protected step(direction: -1 | 1): void {
    const anchor = this.date();
    switch (this.view()) {
      case 'day':
        this.date.set(this.adapter.addDays(anchor, direction));
        break;
      case 'week':
        this.date.set(this.adapter.addDays(anchor, direction * DAYS_PER_WEEK));
        break;
      default:
        this.date.set(this.adapter.addMonths(anchor, direction));
    }
    this.sayTitle();
  }

  protected goToday(): void {
    this.date.set(this.adapter.today());
    this.sayTitle();
  }

  protected setView(view: WrCalendarView): void {
    this.view.set(view);
  }

  /** “+N more” opens that day — the overflow is only ever a month-view problem. */
  protected openDay(date: Date): void {
    this.date.set(date);
    this.view.set('day');
  }

  // -------------------------------------------------------------- pointer

  protected onChipPointerDown(event: PointerEvent, chipEvent: WrCalendarEvent, kind: 'move' | 'resize'): void {
    if (!this.canDrag(chipEvent) || event.button !== 0) return;

    // The cell is found by geometry, not through the chip: `cellUnder` skips
    // every chip in the hit-test stack, so neither this one nor a neighbour
    // overlapping it can stand in for the cell under the pointer.
    const cell = this.cellUnder(event.clientX, event.clientY);
    if (!cell) return;

    try {
      (event.target as HTMLElement).setPointerCapture?.(event.pointerId);
    } catch {
      // Capture is an optimisation — it keeps the release on this element even
      // when the pointer leaves it. A pointer that is already gone throws here,
      // and losing capture is not a reason to lose the drag.
    }
    event.preventDefault();
    event.stopPropagation();

    this.drag.set({
      event: chipEvent,
      kind,
      originDate: cell.date,
      originMinutes: cell.minutes,
      pointerId: event.pointerId,
    });
  }

  protected onPointerUp(event: PointerEvent): void {
    const state = this.drag();
    this.drag.set(null);
    if (state?.pointerId !== event.pointerId) return;

    const cell = this.cellUnder(event.clientX, event.clientY);
    if (!cell) return;

    const dayDelta = this.daysBetween(state.originDate, cell.date);
    const minuteDelta = cell.minutes < 0 || state.originMinutes < 0 ? 0 : cell.minutes - state.originMinutes;
    if (dayDelta === 0 && minuteDelta === 0) return;

    const { event: source, kind } = state;
    if (kind === 'resize') {
      const end = this.shift(source.end, dayDelta, minuteDelta);
      // A resize that would end at or before the start is a no-op, not an
      // inverted event.
      if (end.getTime() <= source.start.getTime()) return;
      this.eventChange.emit({ event: source, start: source.start, end, kind });
      return;
    }

    this.eventChange.emit({
      event: source,
      start: this.shift(source.start, dayDelta, minuteDelta),
      end: this.shift(source.end, dayDelta, minuteDelta),
      kind,
    });
  }

  protected onChipClick(event: WrCalendarEvent): void {
    this.eventClick.emit(event);
  }

  protected onCellClick(date: Date, minutes: number): void {
    this.slotClick.emit(this.slotAt(date, minutes));
  }

  // ------------------------------------------------------------- keyboard

  protected onChipKeyDown(event: KeyboardEvent, chipEvent: WrCalendarEvent): void {
    if (event.key === 'Escape') {
      this.focusCell(event);
      return;
    }

    if (!event.altKey || !this.canDrag(chipEvent)) return;

    const slot = Math.max(5, this.slotMinutes());
    const inTime = this.view() !== 'month';
    let days = 0;
    let minutes = 0;

    switch (this.inlineKey(event.key)) {
      case 'ArrowLeft':
        days = -1;
        break;
      case 'ArrowRight':
        days = 1;
        break;
      case 'ArrowUp':
        if (inTime) minutes = -slot;
        else days = -DAYS_PER_WEEK;
        break;
      case 'ArrowDown':
        if (inTime) minutes = slot;
        else days = DAYS_PER_WEEK;
        break;
      default:
        return;
    }

    event.preventDefault();

    // `Shift` turns the same gesture into a resize, moving the END alone. Without it
    // the keyboard could move an event and never re-length one — and the resize grab
    // area is `aria-hidden` and unfocusable precisely BECAUSE this exists, so its
    // absence left the operation on the mouse only.
    if (event.shiftKey) {
      const end = this.shift(chipEvent.end, days, minutes);
      // Same rule as the pointer path: a resize that would end at or before the
      // start is a no-op rather than an inverted event.
      if (end.getTime() <= chipEvent.start.getTime()) return;
      this.eventChange.emit({ event: chipEvent, start: chipEvent.start, end, kind: 'resize' });
      this.refocusChip(chipEvent.id);
      return;
    }

    this.eventChange.emit({
      event: chipEvent,
      start: this.shift(chipEvent.start, days, minutes),
      end: this.shift(chipEvent.end, days, minutes),
      kind: 'move',
    });
    this.refocusChip(chipEvent.id);
  }

  /**
   * Put focus back on the chip a keyboard move re-rendered.
   *
   * A host that applies the change re-renders the event in another cell, under
   * another track key, so the focused button is destroyed and focus falls to
   * `<body>` — every `Alt` + arrow then had to start again from the top of the
   * page. Only a LOST focus is taken back: a host that refused the change, or
   * moved focus somewhere on purpose, is left alone. `afterNextRender`, never a
   * microtask: zoneless change detection runs in a macrotask, so a microtask
   * would look before the new chip exists.
   */
  private refocusChip(id: WrCalendarEvent['id']): void {
    afterNextRender(
      () => {
        const active = this.document.activeElement;
        if (active && active !== this.document.body && active.isConnected) return;
        const chip = [...this.host.nativeElement.querySelectorAll<HTMLElement>('.wr-event-calendar__chip')].find(
          el => el.dataset['eventId'] === String(id)
        );
        chip?.focus();
      },
      { injector: this.injector }
    );
  }

  protected onGridKeyDown(event: KeyboardEvent): void {
    // Handled per cell, not on the grid: the element carrying the keyboard
    // should be the one that actually holds focus. Chips sit inside cells and
    // own their keys, so let anything originating in one bubble straight past.
    if (event.target !== event.currentTarget) return;

    // Alt, Ctrl and Meta with an arrow belong to the browser (history, word jumps).
    if (event.key.startsWith('Arrow') && (event.altKey || event.ctrlKey || event.metaKey)) return;

    const [day, minutes] = this.cursorCell();
    const columns = this.days().length;
    const rows = this.rows();
    const inTime = this.view() !== 'month';
    let next: readonly [number, number];

    switch (this.inlineKey(event.key)) {
      case 'ArrowLeft':
        next = [Math.max(0, day - 1), minutes];
        break;
      case 'ArrowRight':
        next = [Math.min(columns - 1, day + 1), minutes];
        break;
      case 'ArrowUp':
        // Hold position at the top row, the way ArrowDown does at the bottom. A
        // `Math.max(0, …)` clamp reads as the same thing and is not: from the
        // Wednesday of the first week it lands on 0, so the cursor jumps
        // SIDEWAYS to Sunday instead of staying put.
        next = inTime
          ? [day, this.stepRow(minutes, -1, rows)]
          : [day - DAYS_PER_WEEK >= 0 ? day - DAYS_PER_WEEK : day, minutes];
        break;
      case 'ArrowDown':
        next = inTime
          ? [day, this.stepRow(minutes, 1, rows)]
          : [day + DAYS_PER_WEEK < columns ? day + DAYS_PER_WEEK : day, minutes];
        break;
      case 'Home':
        next = [day - (day % DAYS_PER_WEEK), minutes];
        break;
      case 'End':
        next = [Math.min(columns - 1, day - (day % DAYS_PER_WEEK) + DAYS_PER_WEEK - 1), minutes];
        break;
      case 'Enter':
      case ' ': {
        event.preventDefault();
        const cell = event.target as HTMLElement;
        const chip = cell.querySelector<HTMLElement>('.wr-event-calendar__chip');
        if (chip) chip.focus({ focusVisible: true });
        else this.onCellClick(this.days()[day], minutes);
        return;
      }
      default:
        return;
    }

    event.preventDefault();
    this.cursor.set(next);
    this.focusCursor(event.currentTarget as HTMLElement);
  }

  /**
   * Keep the roving cursor on the cell that actually has focus.
   *
   * The cursor was only ever written by an arrow key, while focus moves for three
   * other reasons — a click, a Tab onto a chip, Escape out of one — so the next
   * arrow read a coordinate nobody was standing on and threw focus back to it,
   * usually the top-left of the grid.
   */
  protected onCellFocus(day: number, minutes: number): void {
    const [d, m] = this.cursor();
    if (d !== day || m !== minutes) this.cursor.set([day, minutes]);
  }

  protected isCursor(day: number, minutes: number): boolean {
    const [d, m] = this.cursorCell();
    return d === day && m === minutes;
  }

  // --------------------------------------------------------------- layout

  /**
   * Greedy lane packing for day-spanning chips. Sorted by start then by length,
   * each segment takes the first lane its columns are free in — the classic
   * interval-graph colouring, and the reason a long event keeps one lane across
   * the whole week instead of stair-stepping.
   *
   * `limit` caps the visible lanes; anything past it is reported per column so
   * the cell can say how much it is hiding.
   */
  private bandLayout(
    events: readonly WrCalendarEvent[],
    days: readonly Date[],
    limit: number
  ): { chips: readonly BandChip[]; hidden: readonly number[] } {
    const first = days[0];
    const last = this.adapter.addDays(days[days.length - 1], 1);
    const lanes: number[][] = [];
    const chips: BandChip[] = [];
    const hidden = days.map(() => 0);

    for (const event of events) {
      if (event.end.getTime() <= first.getTime() || event.start.getTime() >= last.getTime()) continue;

      const from = Math.max(0, this.daysBetween(first, this.startOfDay(event.start)));
      // An exclusive end landing exactly on midnight belongs to the previous
      // day — otherwise every all-day event paints one column too wide.
      const endDay = this.startOfDay(new Date(event.end.getTime() - 1));
      const to = Math.min(days.length - 1, this.daysBetween(first, endDay));
      if (to < from) continue;

      let lane = lanes.findIndex(taken => taken.every(col => col < from || col > to));
      if (lane === -1) {
        lane = lanes.length;
        lanes.push([]);
      }
      for (let col = from; col <= to; col++) lanes[lane].push(col);

      if (lane >= limit) {
        for (let col = from; col <= to; col++) hidden[col]++;
        continue;
      }

      chips.push({
        key: `${String(event.id)}:${from}`,
        event,
        column: from,
        span: to - from + 1,
        lane,
        continuesBefore: event.start.getTime() < first.getTime(),
        continuesAfter: event.end.getTime() > last.getTime(),
      });
    }

    return { chips, hidden };
  }

  /** The chips that start in each column, in the order they were laid out. */
  private byColumn(chips: readonly BandChip[], columns: number): readonly BandChip[][] {
    const out = Array.from({ length: columns }, (): BandChip[] => []);
    for (const chip of chips) out[chip.column].push(chip);
    return out;
  }

  private laneCount(chips: readonly BandChip[]): number {
    return chips.reduce((count, chip) => Math.max(count, chip.lane + 1), 0);
  }

  /**
   * Column layout inside one day: events that overlap in time share the width.
   * Clusters are built by a running high-water mark — a new cluster starts the
   * moment an event begins after everything before it has ended.
   */
  private timeLayout(days: readonly Date[], slot: number): readonly { chip: TimeChip; slotMinutes: number }[][] {
    const from = Math.max(0, Math.min(23, this.dayStartHour())) * 60;
    const to = Math.max(from + slot, Math.min(24, this.dayEndHour()) * 60);
    const timed = this.visible().filter(e => !e.allDay && !this.spansWholeDay(e));

    const windows = days.map(day => {
      const dayStart = this.startOfDay(day);
      return {
        dayStart,
        windowStart: this.atMinutes(dayStart, from).getTime(),
        windowEnd: this.atMinutes(dayStart, to).getTime(),
      };
    });
    // The events come sorted by start and the windows run in order, so the first day an
    // event can touch only moves forward: one pass fills every day, in the events' order.
    const perDay = windows.map((): WrCalendarEvent[] => []);
    let first = 0;
    for (const event of timed) {
      const end = event.end.getTime();
      while (first < windows.length && windows[first].windowEnd <= event.start.getTime()) first++;
      for (let d = first; d < windows.length && windows[d].windowStart < end; d++) perDay[d].push(event);
    }

    return windows.map(({ dayStart, windowStart, windowEnd }, d) => {
      const nextDay = this.adapter.addDays(dayStart, 1).getTime();
      const onDay = perDay[d]
        .map(event => ({
          event,
          from: Math.max(windowStart, event.start.getTime()),
          to: Math.min(windowEnd, event.end.getTime()),
        }))
        .sort((a, b) => {
          const byStart = a.from - b.from;
          return byStart !== 0 ? byStart : b.to - a.to;
        });

      const out: { chip: TimeChip; slotMinutes: number }[] = [];
      let cluster: typeof onDay = [];
      let highWater = -1;

      const flush = (): void => {
        for (const [index, item] of cluster.entries()) {
          const minutes = this.wallMinutes(new Date(item.from));
          const slotStart = from + Math.floor((minutes - from) / slot) * slot;
          const end = item.to >= nextDay ? MINUTES_PER_DAY : this.wallMinutes(new Date(item.to));
          const length = end - minutes;

          out.push({
            slotMinutes: slotStart,
            chip: {
              key: `${String(item.event.id)}:${minutes}`,
              event: item.event,
              top: ((minutes - slotStart) / slot) * 100,
              height: (length / slot) * 100,
              inlineStart: (index / cluster.length) * 100,
              width: (1 / cluster.length) * 100,
              continuesBefore: item.event.start.getTime() < windowStart,
              continuesAfter: item.event.end.getTime() > windowEnd,
            },
          });
        }
        cluster = [];
      };

      for (const item of onDay) {
        if (cluster.length > 0 && item.from >= highWater) flush();
        cluster.push(item);
        highWater = Math.max(highWater, item.to);
      }
      flush();

      return out;
    });
  }

  // --------------------------------------------------------------- chrome

  protected chipLabel(event: WrCalendarEvent): string {
    const time = event.allDay ? this.resolvedAllDayLabel() : this.adapter.format(event.start, 'time');
    return this.chipLabelText({ title: event.title, time });
  }

  protected chipTime(event: WrCalendarEvent): string {
    return event.allDay ? this.resolvedAllDayLabel() : this.adapter.format(event.start, 'time');
  }

  protected canDrag(event: WrCalendarEvent): boolean {
    return this.editable() && event.editable !== false;
  }

  // --------------------------------------------------------------- helpers

  private slotAt(date: Date, minutes: number): WrCalendarSlot {
    if (minutes < 0) {
      const start = this.startOfDay(date);
      return { start, end: this.adapter.addDays(start, 1), allDay: true };
    }
    const start = this.atMinutes(date, minutes);
    const end = this.atMinutes(date, minutes + Math.max(5, this.slotMinutes()));
    return { start, end, allDay: false };
  }

  /**
   * The `[data-cell-date]` under the pointer, or `null` outside the grid.
   *
   * Walks the whole hit-test stack rather than climbing from the topmost
   * element. A chip lives in the cell it STARTS in and reaches past it, so
   * `elementFromPoint(…).closest()` over any chip — a neighbour covering the
   * drop slot, a multi-day band covering the drop day — answered with that
   * chip's start cell, and the event landed there instead of under the
   * pointer. The stack lists the cell itself, below the chips; something that
   * is not part of this calendar coming first means the pointer is over
   * another layer, which is not a drop.
   */
  private cellUnder(x: number, y: number): { date: Date; minutes: number } | null {
    const host = this.host.nativeElement;
    for (const el of this.document.elementsFromPoint?.(x, y) ?? []) {
      if (!host.contains(el)) return null;
      if (!(el instanceof HTMLElement) || !el.matches('[data-cell-date]')) continue;
      // Epoch millis rather than a formatted date: `new Date('2026-08-08')` is
      // parsed as UTC and lands on the previous day west of Greenwich.
      const stamp = Number(el.dataset['cellDate']);
      if (!Number.isFinite(stamp)) return null;
      return { date: new Date(stamp), minutes: Number(el.dataset['cellMinutes'] ?? -1) };
    }
    return null;
  }

  /** Value of a cell's `data-cell-date`. @internal */
  protected stamp(date: Date): number {
    return this.startOfDay(date).getTime();
  }

  private focusCursor(from: HTMLElement): void {
    const [day, minutes] = this.cursorCell();
    from
      .closest('[role="grid"]')
      ?.querySelector<HTMLElement>(`[data-cell-index="${day}:${minutes}"]`)
      ?.focus({ focusVisible: true });
  }

  private focusCell(event: KeyboardEvent): void {
    event.preventDefault();
    (event.target as HTMLElement).closest<HTMLElement>('[data-cell-date]')?.focus({ focusVisible: true });
  }

  /**
   * Move one time row, treating the all-day band as the row above the first —
   * otherwise the band is mouse-only, which is the kind of gap that makes a
   * keyboard user give up on the whole grid.
   */
  private stepRow(minutes: number, direction: -1 | 1, rows: readonly TimeRow[]): number {
    if (minutes === -1) return direction === 1 ? (rows[0]?.minutes ?? -1) : -1;

    const index = rows.findIndex(row => row.minutes === minutes);
    if (index === -1) return rows[0]?.minutes ?? -1;
    if (index === 0 && direction === -1) return this.hasAllDay() ? -1 : minutes;

    return rows[Math.min(rows.length - 1, index + direction)].minutes;
  }

  private shift(date: Date, days: number, minutes: number): Date {
    const moved = this.adapter.addDays(date, days);
    if (minutes === 0) return moved;
    const placed = this.atMinutes(moved, this.wallMinutes(moved) + minutes);
    return new Date(placed.getTime() + this.adapter.getSeconds(moved) * 1000 + (moved.getTime() % 1000));
  }

  /** Wall-clock minutes since midnight of the day `date` is on. */
  private wallMinutes(date: Date): number {
    return this.adapter.getHours(date) * 60 + this.adapter.getMinutes(date);
  }

  /** The wall-clock time `minutes` after midnight of `date`'s day; past 1440 it rolls into the next days. */
  private atMinutes(date: Date, minutes: number): Date {
    const day = this.adapter.addDays(this.startOfDay(date), Math.floor(minutes / MINUTES_PER_DAY));
    const rest = ((minutes % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
    return this.adapter.setTime(day, Math.floor(rest / 60), rest % 60, 0);
  }

  private startOfDay(date: Date): Date {
    return this.adapter.setTime(date, 0, 0, 0);
  }

  private startOfWeek(date: Date): Date {
    const first = this.adapter.getFirstDayOfWeek();
    const offset = (this.adapter.getDayOfWeek(date) - first + DAYS_PER_WEEK) % DAYS_PER_WEEK;
    return this.startOfDay(this.adapter.addDays(date, -offset));
  }

  /** Whole days apart — computed on the day floor, so DST cannot round it off. */
  private daysBetween(from: Date, to: Date): number {
    const a = this.startOfDay(from);
    const b = this.startOfDay(to);
    return Math.round((b.getTime() - a.getTime()) / (MINUTES_PER_DAY * 60_000));
  }

  private spansWholeDay(event: WrCalendarEvent): boolean {
    return event.end.getTime() - event.start.getTime() >= MINUTES_PER_DAY * 60_000;
  }

  private clock(minutes: number): string {
    // A fixed mid-winter day: today may be a DST gap day, where 02:00 does not exist.
    const date = this.adapter.setTime(this.adapter.createDate(2024, 0, 15), Math.floor(minutes / 60), minutes % 60, 0);
    return this.adapter.format(date, 'time');
  }

  private iso(date: Date): string {
    return `${this.adapter.getYear(date)}-${this.adapter.getMonth(date) + 1}-${this.adapter.getDate(date)}`;
  }

  /**
   * The key as the grid SEES it.
   *
   * A day step follows visual order, so under `dir="rtl"` ArrowRight goes back a
   * day. Up/Down move by week or by row and never flip; Home/End are semantic.
   * Both key handlers route through here — the grid nav and the `Alt`+arrow drag,
   * which moves an event and would otherwise reschedule it the wrong way.
   */
  private inlineKey(key: string): string {
    if (this.dir?.value !== 'rtl') return key;
    if (key === 'ArrowRight') return 'ArrowLeft';
    if (key === 'ArrowLeft') return 'ArrowRight';
    return key;
  }
}
