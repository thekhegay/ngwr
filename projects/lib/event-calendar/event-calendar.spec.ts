import { type Direction, Directionality } from '@angular/cdk/bidi';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { Subject } from 'rxjs';

import { provideWr } from 'ngwr';
import { WrDateAdapter, withDates } from 'ngwr/date';
import { provideWrI18n, provideWrI18nStaticLoader } from 'ngwr/i18n';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { WrEventCalendar } from './event-calendar';
import type { WrCalendarEvent, WrCalendarEventChange, WrCalendarSlot, WrCalendarView } from './types';

const AT = (day: number, hour = 9, minute = 0): Date => new Date(2026, 0, day, hour, minute);

const EVENTS: readonly WrCalendarEvent[] = [
  { id: 'standup', title: 'Standup', start: AT(14, 9), end: AT(14, 9, 30) },
  { id: 'review', title: 'Review', start: AT(14, 14), end: AT(14, 15) },
  { id: 'offsite', title: 'Offsite', start: AT(20, 10), end: AT(20, 12) },
];

@Component({
  imports: [WrEventCalendar],
  template: `
    <wr-event-calendar
      editable
      [events]="events()"
      [(view)]="view"
      [(date)]="date"
      (eventClick)="clicked.set($event)"
      (slotClick)="slot.set($event)"
      (eventChange)="changed.set($event)"
    />
  `,
})
class Host {
  readonly events = signal(EVENTS);
  readonly view = signal<WrCalendarView>('month');
  readonly date = signal(AT(14));
  readonly clicked = signal<WrCalendarEvent | null>(null);
  readonly slot = signal<WrCalendarSlot | null>(null);
  readonly changed = signal<WrCalendarEventChange | null>(null);
}

/**
 * Three views in one component, and two rules that hold across all of them.
 *
 * The first is structural: a chip always lives INSIDE the `role="gridcell"` it
 * starts in and reaches out with a `calc()` width. A floating events layer
 * would be simpler in the template and would leave `role="row"` owning
 * something other than cells, which the axe gate rejects — so "the chip's
 * closest ancestor is a gridcell" is a contract, not an implementation detail.
 *
 * The second is that `events` is an input the component NEVER mutates. A drag
 * or an `Alt` + arrow emits `eventChange` and the host applies it; an unhandled
 * output is a cancelled drag, and nothing on screen moves until the host says
 * so. Both are easy to "fix" into something that looks better and is wrong.
 */
@Component({
  imports: [WrEventCalendar],
  template: ` <wr-event-calendar view="day" [events]="events()" [date]="date" (eventChange)="changed.set($event)" /> `,
})
class ReadOnlyHost {
  readonly events = signal(EVENTS);
  readonly date = AT(14);
  readonly changed = signal<WrCalendarEventChange | null>(null);
}

/** Applies every change the way the docs tell a host to, in the output handler. */
@Component({
  imports: [WrEventCalendar],
  template: `
    <wr-event-calendar editable view="day" [events]="events()" [date]="date" (eventChange)="apply($event)" />
  `,
})
class ApplyingHost {
  readonly events = signal(EVENTS);
  readonly date = AT(14);

  apply(change: WrCalendarEventChange): void {
    this.events.update(list =>
      list.map(e => (e.id === change.event.id ? { ...e, start: change.start, end: change.end } : e))
    );
  }
}

describe('WrEventCalendar', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const grid = (): HTMLElement => root().querySelector<HTMLElement>('[role="grid"]')!;
  const rows = (): HTMLElement[] => [...root().querySelectorAll<HTMLElement>('[role="row"]')];
  const cells = (): HTMLElement[] => [...root().querySelectorAll<HTMLElement>('[role="gridcell"]')];
  const chips = (): HTMLElement[] => [...root().querySelectorAll<HTMLElement>('.wr-event-calendar__chip')];
  const chipFor = (title: string): HTMLElement | undefined =>
    chips().find(c => (c.textContent ?? '').includes(title) || (c.getAttribute('aria-label') ?? '').includes(title));

  const setView = (view: WrCalendarView): void => {
    fixture.componentInstance.view.set(view);
    fixture.detectChanges();
  };

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideWr(withDates())] });
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  describe('dragging a chip', () => {
    /**
     * jsdom hit-tests nothing — `elementsFromPoint` is not even defined — so the
     * hit test is stubbed, and stubbed HONESTLY: each coordinate answers with
     * the stack a browser reports there, chips first and the cell under them
     * after, minus anything whose inline `pointer-events` is `none`. Both
     * spellings answer from the one table, so code that read the topmost element
     * and climbed would see exactly what a browser shows it.
     */
    const dragChip = (title: string, grabOver: Element[], dropOver: Element[]): void => {
      const chip = chipFor(title)!;
      const at = new Map<number, Element[]>([
        [10, grabOver],
        [20, dropOver],
      ]);
      const stack = (x: number): Element[] =>
        (at.get(x) ?? []).filter(el => (el as HTMLElement).style.pointerEvents !== 'none').concat(root());
      document.elementsFromPoint = (x: number): Element[] => stack(x);
      document.elementFromPoint = (x: number): Element | null => stack(x)[0] ?? null;

      const down = new Event('pointerdown', { bubbles: true, cancelable: true });
      Object.assign(down, { clientX: 10, clientY: 0, button: 0, isPrimary: true, pointerId: 1 });
      chip.dispatchEvent(down);
      fixture.detectChanges();

      const up = new Event('pointerup', { bubbles: true, cancelable: true });
      Object.assign(up, { clientX: 20, clientY: 0, button: 0, isPrimary: true, pointerId: 1 });
      chip.dispatchEvent(up);
      fixture.detectChanges();

      delete (document as Partial<Document>).elementsFromPoint;
      delete (document as Partial<Document>).elementFromPoint;
    };

    const slot = (day: number, minutes: number): HTMLElement =>
      root().querySelector<HTMLElement>(
        `[data-cell-date="${new Date(2026, 0, day).getTime()}"][data-cell-minutes="${minutes}"]`
      )!;

    it('measures the grab from the cell under the pointer, not the chip own cell', () => {
      // A chip reaches past the cell it starts in (a band spans days with a
      // `calc()` width). Reading the origin THROUGH the chip always returned its
      // starting cell, so the drop moved the event by the grab offset instead of
      // by the distance dragged.
      setView('week');
      const dayCells = cells().filter(c => c.getAttribute('data-cell-date'));
      const grab = dayCells[1];
      const drop = dayCells[2];

      dragChip('Standup', [chipFor('Standup')!, grab], [drop]);

      const change = fixture.componentInstance.changed();
      expect(change).not.toBeNull();
      const grabbedOn = Number(grab.getAttribute('data-cell-date'));
      const droppedOn = Number(drop.getAttribute('data-cell-date'));
      const moved = change!.start.getTime() - AT(14, 9).getTime();

      // One cell of travel, whatever the chip happened to start on.
      expect(moved).toBe(droppedOn - grabbedOn);
    });

    it('drops into the slot under the pointer when another chip covers it', () => {
      // A chip lives in the cell it STARTS in and reaches down over the slots
      // after it. Climbing from the topmost element found Review's own 14:00
      // cell, so a drop on 14:30 landed half an hour early.
      setView('day');
      dragChip('Standup', [chipFor('Standup')!, slot(14, 540)], [chipFor('Review')!, slot(14, 870)]);

      expect(fixture.componentInstance.changed()?.start).toEqual(AT(14, 14, 30));
    });

    it('drops onto the day under the pointer when a band covers it', () => {
      // The month-view twin: a multi-day band painted over the drop day.
      fixture.componentInstance.events.set([
        ...EVENTS,
        { id: 'trip', title: 'Trip', start: AT(11, 0), end: AT(17, 0), allDay: true },
      ]);
      fixture.detectChanges();
      const day = (d: number): HTMLElement =>
        root().querySelector<HTMLElement>(`[data-cell-date="${new Date(2026, 0, d).getTime()}"]`)!;

      dragChip('Standup', [chipFor('Standup')!, day(14)], [chipFor('Trip')!, day(15)]);

      expect(fixture.componentInstance.changed()?.start).toEqual(AT(15, 9));
    });

    it('is not a drop when something outside the calendar is on top', () => {
      const cover = document.createElement('div');
      document.body.append(cover);
      setView('day');
      dragChip('Standup', [chipFor('Standup')!, slot(14, 540)], [cover, slot(14, 870)]);
      cover.remove();

      expect(fixture.componentInstance.changed()).toBeNull();
    });
  });

  it('keeps the slot cells and rewrites their dates when the week steps', () => {
    setView('week');
    const before = cells().filter(c => c.getAttribute('data-cell-minutes') === '540');
    const dates = before.map(c => c.getAttribute('data-cell-date'));

    root().querySelector<HTMLElement>('.wr-event-calendar__step--next')!.click();
    fixture.detectChanges();

    const after = cells().filter(c => c.getAttribute('data-cell-minutes') === '540');
    expect(after).toHaveLength(7);
    expect(after.every((c, i) => c === before[i])).toBe(true);
    expect(after.map(c => c.getAttribute('data-cell-date'))).not.toEqual(dates);
  });

  describe('the roving cursor', () => {
    const cellAt = (index: number): HTMLElement => cells()[index];
    const arrow = (key: string, from: HTMLElement): void => {
      from.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
      fixture.detectChanges();
    };

    it('follows the cell that takes focus, so the next arrow starts from there', () => {
      // The cursor was written by arrow keys ONLY, while focus also moves on a
      // click, a Tab onto a chip and Escape out of one — so the first arrow after
      // any of those threw focus back to wherever the cursor had been left,
      // usually the top-left of the grid.
      const target = cellAt(10);
      target.focus();
      fixture.detectChanges();
      expect(document.activeElement).toBe(target);

      arrow('ArrowRight', target);

      expect(document.activeElement).toBe(cellAt(11));
    });

    it('leaves modifier + arrow to the browser', () => {
      const target = cellAt(10);
      target.focus();
      fixture.detectChanges();

      for (const init of [{ altKey: true }, { ctrlKey: true }, { metaKey: true }]) {
        const event = new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true, ...init });
        target.dispatchEvent(event);
        expect(event.defaultPrevented).toBe(false);
        expect(document.activeElement).toBe(target);
      }
    });

    it('asks for a visible ring on the cell an arrow moves to', () => {
      const target = cellAt(10);
      target.focus();
      fixture.detectChanges();
      const focus = vi.spyOn(cellAt(11), 'focus');

      arrow('ArrowRight', target);

      expect(focus).toHaveBeenCalledWith({ focusVisible: true });
      expect(document.activeElement).toBe(cellAt(11));
    });

    it('holds position on ArrowUp in the first week instead of sliding to Sunday', () => {
      // The top and bottom rows have to behave the same way, and a `Math.max(0, …)`
      // clamp only looks like it does: from the Wednesday of the first week it
      // resolves to index 0, which is the SUNDAY of that same row.
      const wednesday = cellAt(3);
      wednesday.focus();
      fixture.detectChanges();

      arrow('ArrowUp', wednesday);

      expect(document.activeElement).toBe(wednesday);
    });

    it('holds position on ArrowDown in the last week, which is the twin of the above', () => {
      const last = cellAt(38);
      last.focus();
      fixture.detectChanges();

      arrow('ArrowDown', last);

      expect(document.activeElement).toBe(last);
    });

    it('still steps a whole week up when there is a week above', () => {
      const target = cellAt(10);
      target.focus();
      fixture.detectChanges();

      arrow('ArrowUp', target);

      expect(document.activeElement).toBe(cellAt(3));
    });

    it('hands the single tab stop to the focused cell', () => {
      const target = cellAt(8);
      target.focus();
      fixture.detectChanges();

      const stops = cells().filter(c => c.getAttribute('tabindex') === '0');
      expect(stops).toEqual([target]);
    });
  });

  describe('the weekday headings', () => {
    // `getDayOfWeekNames()` is documented as "Names ordered from
    // `getFirstDayOfWeek()` onwards" — already rotated by every adapter. The month
    // header rotated it a SECOND time, and the week/day header indexed that
    // first-day-ordered array with an absolute Sunday-based weekday number. Both
    // are no-ops in en-US, where the week starts on Sunday, and both are one day
    // out everywhere else — so this suite runs under en-GB.
    let gb: ReturnType<typeof TestBed.createComponent<Host>>;

    const mountGb = (view: WrCalendarView): void => {
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({ providers: [provideWr(withDates({ locale: 'en-GB' }))] });
      gb = TestBed.createComponent(Host);
      gb.componentInstance.view.set(view);
      gb.detectChanges();
    };

    /** What the browser itself calls that day, in the same style the header uses. */
    const shortName = (date: Date): string => new Intl.DateTimeFormat('en-GB', { weekday: 'short' }).format(date);

    afterEach(() => gb?.destroy());

    it('names the month columns after the days they actually contain', () => {
      mountGb('month');
      const el = gb.nativeElement as HTMLElement;
      const headings = [...el.querySelectorAll('.wr-event-calendar__weekday')].map(n => n.textContent.trim());
      const firstCell = [...el.querySelectorAll<HTMLElement>('[role="gridcell"]')][0];
      // `data-cell-date` is `startOfDay(date).getTime()` — a timestamp, not an ISO string.
      const stamp = Number(firstCell.getAttribute('data-cell-date'));

      expect(headings.length).toBe(7);
      expect(headings[0]).toBe(shortName(new Date(stamp)));
    });

    it('names each week column after the date under it', () => {
      mountGb('week');
      const el = gb.nativeElement as HTMLElement;
      const columns = [...el.querySelectorAll('.wr-event-calendar__colhead')];
      const days = [...el.querySelectorAll<HTMLElement>('[role="gridcell"][data-cell-date]')];
      const stamps = [...new Set(days.map(d => Number(d.getAttribute('data-cell-date'))))].sort((a, b) => a - b);

      expect(columns.length).toBe(7);
      expect(stamps.length).toBe(7);
      columns.forEach((column, i) => {
        const weekday = column.querySelector('.wr-event-calendar__colhead-weekday')!.textContent.trim();
        expect(weekday, new Date(stamps[i]).toDateString()).toBe(shortName(new Date(stamps[i])));
      });
    });
  });

  describe('the grid structure, in every view', () => {
    const views: readonly WrCalendarView[] = ['month', 'week', 'day'];

    it('builds a grid of rows of cells, whichever view is on', () => {
      for (const view of views) {
        setView(view);

        expect(grid()).not.toBeNull();
        expect(rows().length).toBeGreaterThan(0);
        expect(cells().length).toBeGreaterThan(0);
      }
    });

    it('keeps every chip inside a gridcell, whichever view is on', () => {
      for (const view of views) {
        setView(view);
        const found = chips();
        if (found.length === 0) continue;

        // The rule the template comment spells out: a floating events layer
        // would leave `role="row"` owning something that is not a cell, and the
        // axe gate rejects exactly that.
        expect(found.every(c => c.closest('[role="gridcell"]') !== null)).toBe(true);
      }
    });

    it('lets a row own nothing but cells and column headers', () => {
      for (const view of views) {
        setView(view);

        for (const row of rows()) {
          const owned = [...row.children].map(c => c.getAttribute('role') ?? '-');
          // `rowheader` is the time gutter down the left of the week / day
          // grids — it labels its row, which is exactly what the role is for.
          expect(owned.every(r => r === 'gridcell' || r === 'columnheader' || r === 'rowheader' || r === '-')).toBe(
            true
          );
        }
      }
    });
  });

  describe('views', () => {
    it('shows a month of cells in month view', () => {
      setView('month');

      // Six weeks of seven days is the standard month grid.
      expect(cells().length).toBeGreaterThanOrEqual(28);
    });

    it('narrows to a single date column in day view', () => {
      const dateColumns = (): number => [...root().querySelectorAll('.wr-event-calendar__colhead')].length;

      setView('week');
      expect(dateColumns()).toBe(7);

      setView('day');
      expect(dateColumns()).toBe(1);

      // Counting CELLS would say the opposite: a day is a time grid of
      // half-hour slots, so it holds more of them than a month holds days.
      expect(cells().length).toBeGreaterThan(0);
    });

    it('shows only the events that fall in the visible range', () => {
      setView('day');

      // The 14th holds two; the offsite on the 20th is out of range.
      expect(chipFor('Standup')).toBeTruthy();
      expect(chipFor('Offsite')).toBeFalsy();
    });

    it('follows the date it is told to show', () => {
      setView('day');
      fixture.componentInstance.date.set(AT(20));
      fixture.detectChanges();

      expect(chipFor('Offsite')).toBeTruthy();
      expect(chipFor('Standup')).toBeFalsy();
    });
  });

  describe('outputs', () => {
    it('reports a clicked event rather than acting on it', () => {
      setView('day');
      chipFor('Standup')!.click();
      fixture.detectChanges();

      expect(fixture.componentInstance.clicked()?.id).toBe('standup');
    });

    it('reports a clicked empty slot with the date it was on', () => {
      setView('month');
      const empty = cells().find(c => c.querySelector('.wr-event-calendar__chip') === null)!;
      empty.click();
      fixture.detectChanges();

      const picked = fixture.componentInstance.slot();
      expect(picked?.start).toBeInstanceOf(Date);
      // Month view has no time of day, so the slot is the whole day.
      expect(picked?.allDay).toBe(true);
    });

    it('never mutates the events array it was given', () => {
      const before = fixture.componentInstance.events();
      setView('day');

      const chip = chipFor('Standup')!;
      chip.focus();
      chip.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowDown', altKey: true, bubbles: true, cancelable: true })
      );
      fixture.detectChanges();

      // `editable` is on, so this is the real move path rather than a refusal.
      // The input is still the host's data: an unhandled `eventChange` is a
      // cancelled drag, nothing moves until the host applies it, and the array
      // must come back IDENTICAL rather than merely equal.
      expect(fixture.componentInstance.events()).toBe(before);
      expect(before[0].start.getTime()).toBe(AT(14, 9).getTime());
    });

    it('emits the move as a before / after pair for the host to apply', () => {
      setView('day');

      const chip = chipFor('Standup')!;
      chip.focus();
      chip.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowDown', altKey: true, bubbles: true, cancelable: true })
      );
      fixture.detectChanges();

      const change = fixture.componentInstance.changed();
      expect(change?.event.id).toBe('standup');
      // Alt + arrow is the keyboard equivalent of the drag and emits the same
      // output, so a host that handles one handles both.
      expect(change?.start.getTime()).not.toBe(AT(14, 9).getTime());
    });

    it('keeps focus on the chip a host re-rendered, so the next Alt + arrow still moves it', async () => {
      // The applied change re-renders the event in another cell under another
      // track key, which destroys the focused button: focus fell to <body> and
      // the second press went nowhere.
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({ providers: [provideWr(withDates())] });
      const applying = TestBed.createComponent(ApplyingHost);
      applying.autoDetectChanges();
      await applying.whenStable();
      const el = applying.nativeElement as HTMLElement;
      const standup = (): HTMLElement =>
        [...el.querySelectorAll<HTMLElement>('.wr-event-calendar__chip')].find(c =>
          (c.getAttribute('aria-label') ?? '').startsWith('Standup')
        )!;
      const press = async (shiftKey = false): Promise<void> => {
        (document.activeElement as HTMLElement).dispatchEvent(
          new KeyboardEvent('keydown', { key: 'ArrowDown', altKey: true, shiftKey, bubbles: true, cancelable: true })
        );
        await applying.whenStable();
      };

      standup().focus();
      await press();
      expect(document.activeElement).toBe(standup());
      await press();
      expect(applying.componentInstance.events()[0].start).toEqual(AT(14, 10));

      // The resize keeps the start, so its chip stays put — and keeps focus too.
      await press(true);
      expect(document.activeElement).toBe(standup());
      expect(applying.componentInstance.events()[0].end).toEqual(AT(14, 11));
      applying.destroy();
    });

    it('refuses to move anything in a read-only calendar', () => {
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({ providers: [provideWr(withDates())] });
      const readOnly = TestBed.createComponent(ReadOnlyHost);
      readOnly.detectChanges();

      const chip = [
        ...(readOnly.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('.wr-event-calendar__chip'),
      ][0];
      chip.focus();
      chip.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowDown', altKey: true, bubbles: true, cancelable: true })
      );
      readOnly.detectChanges();

      // `editable` is off by default, and a calendar that is only being READ
      // must not hand its host a move to apply.
      expect(readOnly.componentInstance.changed()).toBeNull();
      readOnly.destroy();
    });

    it('leaves a bare arrow to the grid rather than moving the event', () => {
      setView('day');

      const chip = chipFor('Standup')!;
      chip.focus();
      chip.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
      fixture.detectChanges();

      // Without Alt the arrows navigate. Moving on a bare arrow would make the
      // grid impossible to walk without editing it.
      expect(fixture.componentInstance.changed()).toBeNull();
    });
  });

  it('names every chip for a screen reader', () => {
    setView('day');

    // The title text inside is `aria-hidden` so it is not read twice; the name
    // has to come from the button itself.
    expect(chips().every(c => (c.getAttribute('aria-label') ?? '').length > 0)).toBe(true);
  });

  /**
   * A name per cell, but not a FORMAT per cell. Both halves of a slot's name are
   * invariant along one axis — the clock reads the same across a row, the day the
   * same down a column — and `WrNativeDateAdapter.format` builds a fresh
   * `Intl.DateTimeFormat` on every call, so asking per cell cost 672 of them on a
   * default week (48 slots x 7 days x 2) where 55 say the same thing.
   */
  it('formats one clock per row and one date per column, not one of each per cell', () => {
    setView('week');
    // An empty week, so the only formats counted are the grid's own — a chip
    // formats its start and end times too.
    fixture.componentInstance.events.set([]);
    fixture.detectChanges();

    const format = vi.spyOn(TestBed.inject(WrDateAdapter), 'format');

    // Stepping a week rebuilds the whole time grid — `days()` returns a new
    // array, so every downstream computed re-runs.
    fixture.componentInstance.date.set(AT(21));
    fixture.detectChanges();

    const of = (key: string): number => format.mock.calls.filter(([, k]) => k === key).length;

    // 48 half-hour rows at the default `dayStartHour` / `dayEndHour`, seven days.
    expect(of('time')).toBe(48);
    expect(of('longDate')).toBeLessThanOrEqual(3 * 7);

    // And the grid still names every cell it drew.
    expect(cells().length).toBe(48 * 7);
    expect(cells().every(c => (c.querySelector('.wr-event-calendar__sr-only')?.textContent ?? '').length > 0)).toBe(
      true
    );
    format.mockRestore();
  });

  it('names a month cell by its content, so the events it shows are part of its name', () => {
    // A cell `aria-label` would REPLACE its content as the name, leaving out the
    // event titles a sighted user reads in it (WCAG 2.5.3, Label in Name).
    setView('month');
    const cell = root().querySelector<HTMLElement>('.wr-event-calendar__cell--day')!;

    expect(cell.hasAttribute('aria-label')).toBe(false);
    expect(cell.querySelector('.wr-event-calendar__sr-only')?.textContent?.trim().length).toBeGreaterThan(0);
  });

  it('carries the public BEM classes', () => {
    expect(root().querySelector('wr-event-calendar')!.className).toContain('wr-event-calendar');
  });

  it('marks an editable calendar, which is the hook the touch-action rule hangs on', () => {
    // `--editable` scopes both the `grab` cursor and `touch-action: none` to the
    // calendar that actually drags. Nothing else pinned the modifier, so the
    // stylesheet rule could have been left aimed at a class no longer emitted.
    expect(root().querySelector('wr-event-calendar')!.classList.contains('wr-event-calendar--editable')).toBe(true);
    expect(chips().length).toBeGreaterThan(0);
  });
});

/**
 * The month grid mirrors under `dir="rtl"`, so the cell to the visual right of
 * the cursor is the EARLIER day. Its LTR twin is 'follows the cell that takes
 * focus' above, where ArrowRight from cell 10 lands on 11.
 */
describe('WrEventCalendar under dir="rtl"', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const cells = (): HTMLElement[] => [...root().querySelectorAll<HTMLElement>('[role="gridcell"]')];

  const arrow = (key: string, from: HTMLElement): void => {
    from.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    fixture.detectChanges();
  };

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideWr(withDates()),
        { provide: Directionality, useValue: { value: 'rtl', change: new Subject<Direction>() } },
      ],
    });
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('walks to the earlier day on the arrow pointing at the visual right', () => {
    const target = cells()[10];
    target.focus();
    fixture.detectChanges();

    arrow('ArrowRight', target);
    expect(document.activeElement).toBe(cells()[9]);
  });

  it('walks to the later day on the arrow pointing at the visual left', () => {
    const target = cells()[10];
    target.focus();
    fixture.detectChanges();

    arrow('ArrowLeft', target);
    expect(document.activeElement).toBe(cells()[11]);
  });

  it('leaves the week step on the block axis', () => {
    const target = cells()[10];
    target.focus();
    fixture.detectChanges();

    // Down is a week later in both directions — seven cells on, not seven back.
    arrow('ArrowDown', target);
    expect(document.activeElement).toBe(cells()[17]);
  });

  it('hangs the arrow mirror on the two icon-only steppers, and nowhere near "Today"', () => {
    // `__nav` is a plain flex row that mirrors, while the chevrons are inline SVG
    // baked to a physical direction — so "previous" ends up at the right edge
    // still pointing left, away from the period it goes to. The stylesheet turns
    // them with `scaleX(-1)` scoped to `.wr-event-calendar__step`. jsdom has no
    // cascade, so this test CANNOT fail on that rule; what it pins is the hook
    // the rule needs — two steppers, each an svg and no text — and that the
    // scope excludes `__today`, which sits between them and carries a word.
    const steps = [...root().querySelectorAll<HTMLElement>('.wr-event-calendar__step')];

    expect(steps).toHaveLength(2);
    expect(steps.every(b => b.textContent.trim() === '')).toBe(true);
    // The rule's own selector, and everything it reaches.
    expect(root().querySelectorAll('.wr-event-calendar__step .wr-icon__svg')).toHaveLength(2);

    const today = root().querySelector<HTMLElement>('.wr-event-calendar__today')!;
    expect(today.classList.contains('wr-event-calendar__step')).toBe(false);
    expect(today.textContent.trim().length).toBeGreaterThan(0);
  });
});

const OVERLAP: readonly WrCalendarEvent[] = [
  { id: 'pairing', title: 'Pairing', start: AT(14, 10), end: AT(14, 11) },
  { id: 'release', title: 'Release window', start: AT(14, 10, 30), end: AT(14, 12) },
];

@Component({
  imports: [WrEventCalendar],
  template: ` <wr-event-calendar view="day" [events]="events" [date]="date" /> `,
})
class OverlapHost {
  protected readonly events = OVERLAP;
  protected readonly date = AT(14);
}

/**
 * Concurrent events split their column into lanes, and the lane index is the
 * reading order the cluster was built in — so the offset it drives has to be
 * logical too. Everything else in the component already is (the month band chips
 * and the `__more` link both sit on `inset-inline-start`); this one binding was
 * physical, so under `dir="rtl"` lane 0 landed at the column's trailing side and
 * the whole cluster read back-to-front.
 *
 * The template writes the lane as custom properties rather than as the inline
 * `inset-inline-start` / `width` it used to, because the stylesheet takes a small
 * inset off both — a chip that filled its lane to the pixel covered the column
 * line and touched the chip in the next lane. So the offset is pinned in two
 * halves: the numbers here, and the logical property that consumes them in the
 * stylesheet spec below.
 *
 * jsdom has no layout, so the lane's PIXELS are the browser's answer. What a
 * unit test can pin is which property carries the offset.
 */
describe('WrEventCalendar lanes a cluster along the inline axis', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<OverlapHost>>;

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideWr(withDates())] });
    fixture = TestBed.createComponent(OverlapHost);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('offsets each lane from the inline start, never from the physical left', () => {
    const chips = [
      ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('.wr-event-calendar__chip--time'),
    ];

    // Two overlapping events, so the column is halved and lane 1 starts at 50%.
    expect(chips).toHaveLength(2);
    expect(chips.map(c => c.style.getPropertyValue('--wr-event-calendar-inline-start'))).toEqual(['0%', '50%']);
    expect(chips.map(c => c.style.getPropertyValue('--wr-event-calendar-inline-size'))).toEqual(['50%', '50%']);
    // Pairing runs 10:00–11:00 and Release 10:30–12:00 on 30-minute slots.
    expect(chips.map(c => c.style.getPropertyValue('--wr-event-calendar-block-size'))).toEqual(['200%', '300%']);
    expect(chips.every(c => c.style.getPropertyValue('left') === '')).toBe(true);
    expect(chips.every(c => c.style.getPropertyValue('width') === '')).toBe(true);
  });
});

const STACKED: readonly WrCalendarEvent[] = [
  { id: 'offsite', title: 'Offsite', start: AT(12, 0), end: AT(17, 0), allDay: true },
  { id: 'launch', title: 'Launch', start: AT(14, 0), end: AT(15, 0), allDay: true },
  { id: 'freeze', title: 'Code freeze', start: AT(14, 0), end: AT(16, 0), allDay: true },
  { id: 'standup', title: 'Standup', start: AT(20, 9), end: AT(20, 9, 30) },
];

@Component({
  imports: [WrEventCalendar],
  template: ` <wr-event-calendar [view]="view()" [events]="events" [date]="date" [maxLanes]="maxLanes()" /> `,
})
class StackedHost {
  readonly view = signal<WrCalendarView>('month');
  readonly maxLanes = signal(3);
  protected readonly events = STACKED;
  protected readonly date = AT(14);
}

/**
 * Every chip is absolutely positioned, so nothing in flow tells a row how tall
 * its chips are: a month cell floored at 5.5rem let a third lane hang into the
 * next week, and the all-day band — which has no lane cap at all — let a second
 * all-day event spill over the first hour of the grid. The row now carries the
 * number of lanes it fills and the stylesheet floors the cell on it.
 *
 * jsdom cannot measure the height that produces; what it can pin is the number
 * the template hands the stylesheet, on the row that owns the cells.
 */
describe('WrEventCalendar sizes a row for the lanes its chips fill', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<StackedHost>>;
  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const lanes = (row: Element): string => (row as HTMLElement).style.getPropertyValue('--wr-event-calendar-lanes');

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideWr(withDates())] });
    fixture = TestBed.createComponent(StackedHost);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('hands each month week the lanes it fills, and an empty week none', () => {
    // Header row first, then six weeks; 11–17 January holds all three bands.
    const weeks = [...root().querySelectorAll('.wr-event-calendar__grid--month > [role="row"]')].slice(1);
    const busy = weeks.find(row => row.querySelector('[aria-label*="Code freeze"]'))!;

    expect(weeks).toHaveLength(6);
    expect(lanes(busy)).toBe('3');
    expect(weeks.filter(row => row !== busy).map(lanes)).toEqual(['0', '0', '1', '0', '0']);
  });

  it('never counts a lane past maxLanes, which the "+N more" button stands in for', () => {
    fixture.componentInstance.maxLanes.set(2);
    fixture.detectChanges();

    const busy = root()
      .querySelector('.wr-event-calendar__grid--month [aria-label*="Code freeze"]')!
      .closest('[role="row"]')!;
    expect(lanes(busy)).toBe('2');
    expect(busy.querySelector('.wr-event-calendar__more')).not.toBeNull();
  });

  it('hands the all-day band every lane, since nothing caps it', () => {
    fixture.componentInstance.view.set('week');
    fixture.detectChanges();

    const band = root().querySelector('.wr-event-calendar__row--allday')!;
    expect(band.querySelectorAll('.wr-event-calendar__chip--band')).toHaveLength(3);
    expect(lanes(band)).toBe('3');
  });
});

/**
 * The five strings this component COMPOSES, rather than the words inside them.
 *
 * Each was a TypeScript template literal, so the month name and the date came
 * from `Intl` and the ORDER and the punctuation between them did not — a locale
 * could translate every word in the header and still be stuck reading
 * "March 2026" where it writes 2026年3月. `wr-calendar` had already learned this
 * one component over; these are the four that had not.
 *
 * Three of the five are ACCESSIBLE NAMES, which is why the assertions read
 * `aria-label` rather than text: they are what a screen reader announces for
 * every chip and every cell in the grid, so a frozen separator is heard on
 * every one of them and is visible in no screenshot.
 *
 * The catalog here deliberately reorders and re-punctuates rather than
 * translating: a test that swapped English words for Russian ones would pass
 * just as well against the old template literals, which already interpolated
 * translated words. Word ORDER is the thing that could not be reached before.
 */
describe('WrEventCalendar composes its strings from the catalog', () => {
  const CATALOG = {
    eventCalendar: {
      header: '{{year}}年{{month}}',
      range: '{{from}} ~ {{to}}',
      chipLabel: '{{time}} · {{title}}',
      slotLabel: '{{date}} @ {{time}}',
      allDayCellLabel: '{{date}} / {{label}}',
    },
  };

  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;
  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const title = (): string => root().querySelector('.wr-event-calendar__title')!.textContent.trim();

  const mount = async (view: WrCalendarView, events = EVENTS): Promise<void> => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideWr(withDates()),
        provideWrI18n({ defaultLocale: 'xx', availableLocales: ['xx'] }),
        provideWrI18nStaticLoader({ xx: CATALOG }),
      ],
    });
    fixture = TestBed.createComponent(Host);
    fixture.componentInstance.view.set(view);
    fixture.componentInstance.events.set(events);
    fixture.detectChanges();
    // The static loader resolves a microtask after construction, and the header
    // reads the catalog through `useI18nFormatter` — so a synchronous
    // `detectChanges` alone can render the English fallback and pass for the
    // wrong reason.
    await fixture.whenStable();
    fixture.detectChanges();
  };

  afterEach(() => fixture.destroy());

  it('puts the month view header in the order the catalog asks for', async () => {
    await mount('month');
    // Year first, then the month name, with no space — the exact thing a
    // `${month} ${year}` template literal cannot be talked into.
    expect(title()).toMatch(/^\d{4}年[A-Za-z]+$/);
  });

  it('punctuates the week view range the way the catalog does', async () => {
    await mount('week');
    expect(title()).toContain(' ~ ');
    expect(title()).not.toContain(' – ');
  });

  it("names a chip in the catalog's order, not title-then-time", async () => {
    await mount('week');
    const chip = [...root().querySelectorAll('.wr-event-calendar__chip')].find(c =>
      (c.getAttribute('aria-label') ?? '').includes('Standup')
    );
    expect(chip?.getAttribute('aria-label')).toMatch(/^\d.* · Standup$/);
  });

  it("names a time slot and an all-day band in the catalog's order", async () => {
    // The all-day row renders only when something is in it, so this view has to
    // be given an all-day event before the band exists to be named.
    await mount('week', [...EVENTS, { id: 'ooo', title: 'Offsite day', start: AT(14), end: AT(14), allDay: true }]);
    const labels = [...root().querySelectorAll('[role="gridcell"]')]
      .map(cell => cell.querySelector('.wr-event-calendar__sr-only')?.textContent ?? null)
      .filter(label => label !== null);

    // The date now leads both, where the component used to put the time and the
    // "All day" label first. `All day` itself stays English: the catalog above
    // overrides only the five composed templates, which is the point — the
    // WORDS were always reachable and the order was not.
    expect(
      labels.some(label => label.includes(' @ ')),
      'no slot used the catalog template'
    ).toBe(true);
    expect(
      labels.some(label => label.endsWith(' / All day')),
      'no all-day band used it'
    ).toBe(true);
  });
});

/** A few hundred single-day events from late December to mid February, in no order. */
const MANY: readonly WrCalendarEvent[] = (() => {
  let seed = 7;
  const next = (below: number): number => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed % below;
  };
  return Array.from({ length: 320 }, (_, i): WrCalendarEvent => {
    // Day -10 is December 21st and day 50 February 19th, both outside the January grid.
    const day = next(61) - 10;
    if (i % 9 === 0) return { id: i, title: `E${i}`, start: AT(day, 0), end: AT(day + 1, 0), allDay: true };
    const start = AT(day, 1 + next(20), next(12) * 5);
    return { id: i, title: `E${i}`, start, end: new Date(start.getTime() + (15 + next(8) * 15) * 60_000) };
  });
})();

@Component({
  imports: [WrEventCalendar],
  template: ` <wr-event-calendar maxLanes="100" [events]="events" [view]="view()" [date]="date" /> `,
})
class ManyHost {
  protected readonly events = MANY;
  protected readonly date = AT(14);
  readonly view = signal<WrCalendarView>('month');
}

/**
 * The layouts bucket their chips once per view rather than filtering per cell, so what
 * holds them is the whole output: every event in range, in the cell it starts in, in order.
 */
describe('WrEventCalendar with a few hundred events', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<ManyHost>>;

  /** What each cell holding chips shows, in DOM order: its accessible name and its chips' events. */
  const rendered = (): string[][] =>
    [...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('[role="gridcell"]')]
      .map(cell =>
        [...cell.querySelectorAll<HTMLElement>('.wr-event-calendar__chip')].map(
          chip => /E\d+/.exec(chip.getAttribute('aria-label') ?? chip.textContent)?.[0] ?? '?'
        )
      )
      .filter(titles => titles.length > 0);
  /** The component's own order: by start, the longer event first on a tie, then as given. */
  const inOrder = (events: readonly WrCalendarEvent[]): WrCalendarEvent[] =>
    [...events].sort((a, b) => a.start.getTime() - b.start.getTime() || b.end.getTime() - a.end.getTime());
  const between = (from: Date, to: Date): WrCalendarEvent[] =>
    inOrder(MANY.filter(e => e.end.getTime() > from.getTime() && e.start.getTime() < to.getTime()));
  const titles = (events: readonly WrCalendarEvent[]): string[] => events.map(e => e.title);

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideWr(withDates())] });
    fixture = TestBed.createComponent(ManyHost);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('draws every event of the month grid in the day it starts on, in order', () => {
    // January 2026 on a Sunday-first grid: December 28th to February 7th.
    const expected: string[][] = [];
    for (let day = -3; day <= 38; day++) {
      const onDay = between(AT(day, 0), AT(day + 1, 0));
      if (onDay.length > 0) expected.push(titles(onDay));
    }

    expect(expected.flat().length).toBeGreaterThan(150);
    expect(rendered()).toEqual(expected);
  });

  it('draws every event of a week in its all-day cell or in the slot it starts in, in order', () => {
    fixture.componentInstance.view.set('week');
    fixture.detectChanges();

    // The week of the 14th is the 11th to the 17th: the all-day row first, then a row per
    // half hour, each a cell per day.
    const week = between(AT(11, 0), AT(18, 0));
    const expected: string[][] = [];
    for (let day = 11; day <= 17; day++) {
      const allDay = week.filter(e => e.allDay && e.start.getTime() === AT(day, 0).getTime());
      if (allDay.length > 0) expected.push(titles(allDay));
    }
    for (let slot = 0; slot < 48; slot++) {
      for (let day = 11; day <= 17; day++) {
        const from = AT(day, 0).getTime() + slot * 30 * 60_000;
        const inSlot = week.filter(
          e => !e.allDay && e.start.getTime() >= from && e.start.getTime() < from + 30 * 60_000
        );
        if (inSlot.length > 0) expected.push(titles(inSlot));
      }
    }

    expect(expected.flat()).toHaveLength(week.length);
    expect(week.length).toBeGreaterThan(25);
    expect(week.length).toBeLessThan(MANY.length / 4);
    expect(rendered()).toEqual(expected);
  });
});

@Component({
  imports: [WrEventCalendar],
  template: `
    <wr-event-calendar
      editable
      view="day"
      [events]="events()"
      [date]="date()"
      [dayEndHour]="24"
      (slotClick)="slot.set($event)"
      (eventChange)="changed.set($event)"
    />
  `,
})
class DstHost {
  readonly events = signal<readonly WrCalendarEvent[]>([]);
  readonly date = signal(new Date(0));
  readonly slot = signal<WrCalendarSlot | null>(null);
  readonly changed = signal<WrCalendarEventChange | null>(null);
}

/**
 * Wall-clock placement on days whose length is not 24 hours. The calendar reads
 * the browser's zone (see `withDates({ timeZone })`), so the spec moves the
 * process zone to `Europe/Berlin` for its duration.
 */
describe('WrEventCalendar time grid on DST days', () => {
  const zone = process.env['TZ'];
  beforeAll(() => {
    process.env['TZ'] = 'Europe/Berlin';
  });
  afterAll(() => {
    if (zone === undefined) delete process.env['TZ'];
    else process.env['TZ'] = zone;
  });

  let fixture: ReturnType<typeof TestBed.createComponent<DstHost>>;
  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const rowOf = (el: Element): string => el.closest<HTMLElement>('[data-cell-minutes]')!.dataset['cellMinutes']!;
  const clock = (date: Date): string =>
    new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit' }).format(date);

  const mount = (events: readonly WrCalendarEvent[], date: Date): void => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideWr(withDates())] });
    fixture = TestBed.createComponent(DstHost);
    fixture.componentInstance.events.set(events);
    fixture.componentInstance.date.set(date);
    fixture.detectChanges();
  };

  afterEach(() => fixture.destroy());

  describe('on the spring-forward day', () => {
    const tenOclock = new Date(Date.UTC(2026, 2, 29, 8, 0));
    const event: WrCalendarEvent = {
      id: 'ten',
      title: 'Ten',
      start: tenOclock,
      end: new Date(Date.UTC(2026, 2, 29, 9, 0)),
    };

    it('draws a 10:00 event in the 10:00 row', () => {
      mount([event], tenOclock);

      expect(rowOf(root().querySelector('.wr-event-calendar__chip--time')!)).toBe('600');
    });

    it('creates the slot of the row that was clicked', () => {
      mount([], tenOclock);
      root().querySelector<HTMLElement>('[data-cell-minutes="600"]')!.click();

      const slot = fixture.componentInstance.slot()!;
      expect(clock(slot.start)).toBe('10:00');
      expect(clock(slot.end)).toBe('10:30');
    });

    it('moves an event by wall-clock rows with Alt and an arrow', () => {
      mount([event], tenOclock);
      const chip = root().querySelector<HTMLElement>('.wr-event-calendar__chip--time')!;
      chip.focus();
      chip.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowDown', altKey: true, bubbles: true, cancelable: true })
      );
      fixture.detectChanges();

      expect(clock(fixture.componentInstance.changed()!.start)).toBe('10:30');
    });
  });

  describe('row labels on a spring-forward today', () => {
    afterEach(() => vi.useRealTimers());

    it('labels the 02:00 row as 2, not as the hour the day skips to', () => {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date(Date.UTC(2026, 2, 29, 10, 0)));
      mount([], new Date(Date.UTC(2026, 2, 29, 10, 0)));

      const labels = [...root().querySelectorAll('[role="rowheader"].wr-event-calendar__gutter')].map(el =>
        el.textContent.trim()
      );
      expect(labels.filter(label => /^0?2:00 AM/.test(label))).toHaveLength(1);
      expect(labels.filter(label => /^0?3:00 AM/.test(label))).toHaveLength(1);
    });
  });

  describe('today across midnight', () => {
    afterEach(() => vi.useRealTimers());

    it('moves the today mark to the next day at midnight', () => {
      vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
      vi.setSystemTime(new Date(2026, 5, 10, 23, 59, 30));
      mount([], new Date(2026, 5, 10, 12, 0));
      const today = (): string => root().querySelector('.wr-event-calendar__colhead--today')?.textContent ?? '';
      const before = today();

      vi.advanceTimersByTime(60_000);
      fixture.detectChanges();

      expect(before).toContain('10');
      expect(today()).toBe('');
    });
  });

  describe('today', () => {
    afterEach(() => vi.useRealTimers());

    const current = (): Element[] => [...root().querySelectorAll('[aria-current="date"]')];

    it('is the current date as a column head', () => {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date(2026, 5, 10, 12, 0));
      mount([], new Date(2026, 5, 10, 12, 0));

      expect(current()).toEqual([root().querySelector('.wr-event-calendar__colhead--today')]);
    });

    it('is the current date as a month cell', () => {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date(2026, 5, 10, 12, 0));
      TestBed.resetTestingModule();
      const month = TestBed.createComponent(Host);
      month.componentInstance.date.set(new Date(2026, 5, 10, 12, 0));
      month.detectChanges();
      const el = month.nativeElement as HTMLElement;

      expect([...el.querySelectorAll('[aria-current="date"]')]).toEqual([
        el.querySelector('.wr-event-calendar__cell--today'),
      ]);
      month.destroy();
    });
  });

  describe('on the fall-back day', () => {
    // 25 hours long: the last hour is 23:00 to 24:00 Berlin time, which ends 24 hours and 60 minutes after midnight.
    const lateEvent: WrCalendarEvent = {
      id: 'late',
      title: 'Late',
      start: new Date(Date.UTC(2026, 9, 25, 22, 30)),
      end: new Date(Date.UTC(2026, 9, 25, 23, 0)),
    };

    it('shows an event in the last hour of the day', () => {
      mount([lateEvent], new Date(Date.UTC(2026, 9, 25, 12, 0)));

      const chip = root().querySelector('.wr-event-calendar__chip--time');
      expect(chip).not.toBeNull();
      expect(rowOf(chip!)).toBe('1410');
    });
  });
});

describe('WrEventCalendar with a display time zone', () => {
  const zone = process.env['TZ'];
  beforeAll(() => {
    process.env['TZ'] = 'America/New_York';
  });
  afterAll(() => {
    if (zone === undefined) delete process.env['TZ'];
    else process.env['TZ'] = zone;
  });

  let fixture: ReturnType<typeof TestBed.createComponent<DstHost>>;
  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const row = (minutes: number): HTMLElement => root().querySelector<HTMLElement>(`[data-cell-minutes="${minutes}"]`)!;

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideWr(withDates({ timeZone: 'Asia/Tokyo' }))] });
    fixture = TestBed.createComponent(DstHost);
    // 09:00 to 09:30 on 14 January 2026, Tokyo time.
    fixture.componentInstance.events.set([
      {
        id: 'tokyo',
        title: 'Tokyo',
        start: new Date(Date.UTC(2026, 0, 14, 0, 0)),
        end: new Date(Date.UTC(2026, 0, 14, 0, 30)),
      },
    ]);
    fixture.componentInstance.date.set(new Date(Date.UTC(2026, 0, 14, 3, 0)));
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('draws an event in its row on the display zone clock', () => {
    const chip = root().querySelector('.wr-event-calendar__chip--time')!;
    expect(chip.closest('[data-cell-minutes]')).toBe(row(540));
  });

  it('turns a click on a row into that time in the display zone', () => {
    row(600).click();
    fixture.detectChanges();

    const slot = fixture.componentInstance.slot()!;
    expect(slot.start.getTime()).toBe(Date.UTC(2026, 0, 14, 1, 0));
    expect(slot.end.getTime()).toBe(Date.UTC(2026, 0, 14, 1, 30));
  });
});

describe('WrEventCalendar with a display zone that changes at runtime', () => {
  afterEach(() => vi.useRealTimers());

  it('marks today in the new zone right away', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(Date.UTC(2026, 5, 10, 12, 0)));
    const zone = signal('UTC');
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideWr(withDates({ timeZone: () => zone() }))] });
    const fixture = TestBed.createComponent(DstHost);
    // 11 June in both zones.
    fixture.componentInstance.date.set(new Date(Date.UTC(2026, 5, 11, 3, 0)));
    fixture.detectChanges();
    const today = (): string =>
      (fixture.nativeElement as HTMLElement).querySelector('.wr-event-calendar__colhead--today')?.textContent ?? '';

    // 23:00 UTC on 10 June is already 08:00 on 11 June in Tokyo.
    vi.setSystemTime(new Date(Date.UTC(2026, 5, 10, 23, 0)));
    const before = today();
    zone.set('Asia/Tokyo');
    fixture.detectChanges();

    expect(before).toBe('');
    expect(today()).toContain('11');
    fixture.destroy();
  });
});
