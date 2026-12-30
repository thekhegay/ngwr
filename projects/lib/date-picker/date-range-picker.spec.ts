import { type Direction, Directionality } from '@angular/cdk/bidi';
import { OverlayRef } from '@angular/cdk/overlay';
import { Component, signal, viewChild } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { FormField, form } from '@angular/forms/signals';

import { provideWr } from 'ngwr';
import { withDates } from 'ngwr/date';
import { WrFormField } from 'ngwr/form';
import { provideWrI18n, provideWrI18nStaticLoader } from 'ngwr/i18n';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { WrDateRangePicker } from './date-range-picker';
import type { WrDatePickerSize, WrDateRange } from './types';

/**
 * The app's copy for the refusals the cases below read aloud. ngwr ships no error
 * texts, so a refusal is announced only in words the app's catalog supplies under
 * `validation.<kind>`; the sibling single-picker spec explains the wait it needs.
 */
const REFUSAL_COPY = [
  provideWrI18n({ defaultLocale: 'en', availableLocales: ['en'] }),
  provideWrI18nStaticLoader({
    en: { validation: { dateFormat: 'Expected format: {{example}}', minDate: 'Choose a later date.' } },
  }),
];

/**
 * Sibling of `date-picker.spec.ts`, and the same overlay caveat applies: the
 * panel mounts into the CDK container rather than the fixture, so panel content
 * is queried off `document`, and the container belongs to the TestBed's root
 * injector, so it never outlives this file.
 *
 * What is NOT shared is the reason this suite exists. The range picker carries
 * two text inputs over one calendar, and almost everything that can go wrong
 * here is about which of the two ends an interaction belongs to — which end
 * opened the popup, which end a typed date lands in, which end keeps its time
 * when the dates swap. A single-field suite cannot reach any of it.
 */
@Component({
  imports: [WrDateRangePicker],
  template: `
    <wr-date-range-picker
      startPlaceholder="From"
      endPlaceholder="To"
      [(value)]="period"
      [mode]="mode()"
      [format]="format()"
      [minDate]="minDate()"
      [maxDate]="maxDate()"
      [dateFilter]="dateFilter()"
      [timeFormat]="timeFormat()"
      [showSeconds]="showSeconds()"
      [size]="size()"
      [clearable]="clearable()"
      [disabled]="disabled()"
      [readonly]="readonly()"
      [autoFocus]="autoFocus()"
      (touch)="touched.set(touched() + 1)"
    />
  `,
})
class Host {
  readonly period = signal<WrDateRange | null>(null);
  readonly autoFocus = signal(false);
  readonly mode = signal<'date' | 'datetime'>('date');
  readonly format = signal<string | null>('dd.MM.yyyy');
  readonly minDate = signal<Date | null>(null);
  readonly maxDate = signal<Date | null>(null);
  readonly dateFilter = signal<((date: Date) => boolean) | null>(null);
  readonly timeFormat = signal<'auto' | '12h' | '24h'>('24h');
  readonly showSeconds = signal(false);
  readonly size = signal<WrDatePickerSize>('md');
  readonly clearable = signal(false);
  readonly disabled = signal(false);
  readonly readonly = signal(false);
  readonly touched = signal(0);
}

@Component({
  imports: [WrDateRangePicker, WrFormField],
  template: `<wr-form-field label="Trip dates"><wr-date-range-picker /></wr-form-field>`,
})
class FieldHost {}

describe('WrDateRangePicker', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const fields = (): HTMLInputElement[] => [...root().querySelectorAll<HTMLInputElement>('input.wr-input')];
  const startField = (): HTMLInputElement => fields()[0];
  const endField = (): HTMLInputElement => fields()[1];
  const trigger = (): HTMLButtonElement => root().querySelector<HTMLButtonElement>('.wr-date-picker__trigger')!;

  const calendar = (): HTMLElement | null => document.querySelector<HTMLElement>('.wr-calendar');
  const period = (): WrDateRange | null => fixture.componentInstance.period();

  /** Day cells of the displayed month only — the grid always spills into its neighbours. */
  const day = (date: number): HTMLButtonElement =>
    [...document.querySelectorAll<HTMLButtonElement>('.wr-calendar__day')]
      .filter(cell => !cell.classList.contains('wr-calendar__day--out-of-month'))
      .find(cell => cell.textContent?.trim() === String(date))!;

  const open = (): void => {
    trigger().click();
    fixture.detectChanges();
  };

  const type = (field: HTMLInputElement, text: string): void => {
    field.value = text;
    field.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
  };

  /** Blur with an explicit `relatedTarget`, which is what decides `touch`. */
  const blurTo = (field: HTMLInputElement, next: Element | null): void => {
    field.dispatchEvent(new FocusEvent('blur', { relatedTarget: next, bubbles: false }));
    fixture.detectChanges();
  };

  const iso = (d: Date | null | undefined): string | null =>
    d ? `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()} ${d.getHours()}:${d.getMinutes()}` : null;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideWr(withDates({ locale: 'en-US' }))] });
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('renders two named inputs and a trigger', () => {
    expect(fields()).toHaveLength(2);
    expect(startField().getAttribute('aria-label')).toBe('Range start');
    expect(endField().getAttribute('aria-label')).toBe('Range end');
    expect(trigger().getAttribute('aria-haspopup')).toBe('dialog');
  });

  it('carries the public BEM classes, including the mode modifier', () => {
    const host = root().querySelector('wr-date-range-picker')!;
    expect([...host.classList]).toEqual(expect.arrayContaining(['wr-date-range-picker', 'wr-date-range-picker--date']));
  });

  it('renders the bound range through the given format, one end per input', () => {
    fixture.componentInstance.period.set([new Date(2025, 0, 15), new Date(2025, 0, 20)]);
    fixture.detectChanges();

    expect([startField().value, endField().value]).toEqual(['15.01.2025', '20.01.2025']);
  });

  it('writes the clock its panels draw when no [format] is given, on both ends', () => {
    // It printed `shortDateTime` whatever `timeFormat` and `showSeconds` said, so
    // the seconds a user set were gone on the next retype of either end.
    fixture.componentInstance.format.set(null);
    fixture.componentInstance.mode.set('datetime');
    fixture.componentInstance.period.set([new Date(2026, 2, 15, 9, 5, 7), new Date(2026, 2, 20, 18, 45, 30)]);
    fixture.detectChanges();
    expect([startField().value, endField().value]).toEqual(['3/15/2026, 09:05', '3/20/2026, 18:45']);

    // Moved at runtime, so the texts re-render rather than wait for the next value.
    fixture.componentInstance.showSeconds.set(true);
    fixture.detectChanges();
    expect([startField().value, endField().value]).toEqual(['3/15/2026, 09:05:07', '3/20/2026, 18:45:30']);

    type(endField(), '3/20/2026, 18:45:31');
    expect(period()![1]!.getSeconds()).toBe(31);
  });

  it('leaves the other input empty while the range is half-picked', () => {
    fixture.componentInstance.period.set([new Date(2025, 0, 15), null]);
    fixture.detectChanges();

    expect([startField().value, endField().value]).toEqual(['15.01.2025', '']);
  });

  it('commits a typed date into the end it was typed in', () => {
    type(endField(), '20.01.2025');

    expect(iso(period()?.[1])).toBe('2025-1-20 0:0');
    expect(period()?.[0]).toBeNull();
  });

  it('refuses a typed date outside minDate / maxDate', () => {
    fixture.componentInstance.minDate.set(new Date(2025, 0, 10));
    fixture.detectChanges();
    type(startField(), '05.01.2025');

    expect(period()).toBeNull();
  });

  it('commits a refused end once a new bound accepts it', () => {
    fixture.componentInstance.minDate.set(new Date(2025, 0, 10));
    fixture.detectChanges();
    type(startField(), '05.01.2025');

    fixture.componentInstance.minDate.set(new Date(2025, 0, 1));
    fixture.detectChanges();

    expect(iso(period()?.[0])).toBe('2025-1-5 0:0');
    expect(startField().value).toBe('05.01.2025');
  });

  it('refuses a typed date the dateFilter rejects, matching what the grid disables', () => {
    fixture.componentInstance.dateFilter.set(d => d.getDate() !== 17);
    fixture.detectChanges();
    type(startField(), '17.01.2025');

    expect(period()).toBeNull();
  });

  it('does not reorder mid-keystroke — only on blur', () => {
    type(startField(), '20.01.2025');
    type(endField(), '15.01.2025');

    // Swapping here would move the text the user is still typing into the other
    // input, under their cursor.
    expect([iso(period()?.[0]), iso(period()?.[1])]).toEqual(['2025-1-20 0:0', '2025-1-15 0:0']);

    blurTo(endField(), null);
    expect([iso(period()?.[0]), iso(period()?.[1])]).toEqual(['2025-1-15 0:0', '2025-1-20 0:0']);
    expect([startField().value, endField().value]).toEqual(['15.01.2025', '20.01.2025']);
  });

  it('does not reorder on the hop from one end to the other', () => {
    fixture.componentInstance.period.set([new Date(2025, 0, 10), new Date(2025, 0, 20)]);
    fixture.detectChanges();

    type(startField(), '25.01.2025');
    blurTo(startField(), endField());

    // Sorting here swapped the fields under the user: the start they had just
    // typed jumped into the end field they were tabbing into, and the old end
    // date appeared under their cursor.
    expect([startField().value, endField().value]).toEqual(['25.01.2025', '20.01.2025']);

    blurTo(endField(), null);
    expect([startField().value, endField().value]).toEqual(['20.01.2025', '25.01.2025']);
  });

  it('emits touch when focus leaves the pair, not when it moves between the ends', () => {
    blurTo(startField(), endField());
    expect(fixture.componentInstance.touched()).toBe(0);

    blurTo(endField(), null);
    expect(fixture.componentInstance.touched()).toBe(1);
  });

  it('settles the range and emits touch when Tab leaves by way of the calendar button', () => {
    // Tab from the end field lands on the trigger, which is inside the host, so the
    // field's blur is not leaving — and the trigger had no blur of its own, so the
    // leave never happened: the ends stayed inverted and a bound field was never
    // touched, which is the only thing that shows a required range's error.
    type(startField(), '20.01.2025');
    type(endField(), '15.01.2025');
    blurTo(endField(), trigger());
    expect(fixture.componentInstance.touched()).toBe(0);

    trigger().dispatchEvent(new FocusEvent('blur', { relatedTarget: null }));
    fixture.detectChanges();

    expect(fixture.componentInstance.touched()).toBe(1);
    expect([startField().value, endField().value]).toEqual(['15.01.2025', '20.01.2025']);
    expect([iso(period()?.[0]), iso(period()?.[1])]).toEqual(['2025-1-15 0:0', '2025-1-20 0:0']);
  });

  it('does not count the hop from the calendar button back into a field as leaving', () => {
    type(startField(), '20.01.2025');
    type(endField(), '15.01.2025');
    blurTo(endField(), trigger());

    trigger().dispatchEvent(new FocusEvent('blur', { relatedTarget: endField() }));
    fixture.detectChanges();

    expect(fixture.componentInstance.touched()).toBe(0);
    expect([startField().value, endField().value]).toEqual(['20.01.2025', '15.01.2025']);
  });

  it('does not mark a bound field dirty just for tabbing through an untouched pair', () => {
    // `normalise()` allocates a fresh tuple every call and `model()` compares by
    // reference, so an unconditional write would emit on every blur.
    blurTo(startField(), null);
    blurTo(endField(), null);

    // Not just reference equality: writing `[null, null]` over the bound `null`
    // also flips a consumer's `@if (period())` from empty to truthy with neither
    // end picked.
    expect(period()).toBeNull();
    expect(fixture.componentInstance.period()).toBeFalsy();
  });

  it('picks a whole range from the grid and closes once both ends exist', () => {
    open();
    day(10).click();
    fixture.detectChanges();

    expect(calendar()).not.toBeNull();
    day(14).click();
    fixture.detectChanges();

    expect([period()?.[0]?.getDate(), period()?.[1]?.getDate()]).toEqual([10, 14]);
    expect(calendar()).toBeNull();
  });

  it('stays open in datetime mode, where the hours still have to be set', () => {
    fixture.componentInstance.mode.set('datetime');
    fixture.componentInstance.format.set('dd.MM.yyyy HH:mm');
    fixture.detectChanges();
    open();
    day(10).click();
    fixture.detectChanges();
    day(14).click();
    fixture.detectChanges();

    expect(calendar()).not.toBeNull();
  });

  describe('panel in datetime mode', () => {
    class StubObserver {
      static instances: StubObserver[] = [];
      constructor(public readonly callback: () => void) {
        StubObserver.instances.push(this);
      }
      observe = vi.fn();
      disconnect = vi.fn();
    }

    const openDateTime = (showSeconds = true): void => {
      fixture.componentInstance.mode.set('datetime');
      fixture.componentInstance.format.set(null);
      fixture.componentInstance.showSeconds.set(showSeconds);
      fixture.detectChanges();
      open();
    };

    afterEach(() => {
      StubObserver.instances = [];
      vi.unstubAllGlobals();
    });

    it('is one surface: the calendar and the time row share a single timed panel', () => {
      openDateTime();
      const panel = document.querySelector<HTMLElement>('.wr-date-range-panel')!;

      expect(panel.classList.contains('wr-date-range-panel--timed')).toBe(true);
      expect(panel.querySelectorAll(':scope > .wr-calendar')).toHaveLength(1);
      expect(panel.querySelectorAll(':scope > .wr-date-range-panel__times')).toHaveLength(1);
      expect(panel.querySelectorAll('.wr-time-picker')).toHaveLength(2);
    });

    it('leaves the date-only panel unmarked, so it keeps the calendar chrome', () => {
      open();
      const panel = document.querySelector<HTMLElement>('.wr-date-range-panel')!;

      expect(panel.classList.contains('wr-date-range-panel--timed')).toBe(false);
      expect(panel.querySelector('.wr-date-range-panel__times')).toBeNull();
    });

    it('repositions when the pane changes size, so a time row rendered late cannot grow over the field', () => {
      vi.stubGlobal('ResizeObserver', StubObserver);
      const reposition = vi.spyOn(OverlayRef.prototype, 'updatePosition');
      openDateTime();
      reposition.mockClear();

      for (const observer of StubObserver.instances) observer.callback();

      expect(reposition).toHaveBeenCalled();
      reposition.mockRestore();
    });

    it('flips above the field, without covering it, when the room below is short', () => {
      const FIELD = { top: 500, bottom: 530 };
      const PANEL_HEIGHT = 300;
      const rect = (top: number, height: number, width: number): DOMRect => ({
        top,
        bottom: top + height,
        left: 100,
        right: 100 + width,
        width,
        height,
        x: 100,
        y: top,
        toJSON: () => ({}),
      });
      const saved = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'getBoundingClientRect');
      const { innerHeight, innerWidth } = window;
      // The CDK's viewport rect reads the document element's client size.
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: 600 });
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1000 });
      const root = document.documentElement;
      Object.defineProperty(root, 'clientHeight', { configurable: true, value: 600 });
      Object.defineProperty(root, 'clientWidth', { configurable: true, value: 1000 });
      Object.defineProperty(HTMLElement.prototype, 'getBoundingClientRect', {
        configurable: true,
        writable: true,
        value(this: HTMLElement): DOMRect {
          if (this.tagName === 'WR-DATE-RANGE-PICKER') return rect(FIELD.top, FIELD.bottom - FIELD.top, 400);
          if (this.classList.contains('cdk-overlay-pane')) return rect(0, PANEL_HEIGHT, 392);
          return rect(0, 0, 0);
        },
      });
      try {
        openDateTime();
        const box = document.querySelector<HTMLElement>('.cdk-overlay-connected-position-bounding-box')!;
        // Anchored by its bottom edge: the pane ends above the field's top.
        const bottom = parseFloat(box.style.bottom);
        expect(box.style.top).toBe('auto');
        expect(600 - bottom).toBeLessThanOrEqual(FIELD.top);
      } finally {
        Object.defineProperty(window, 'innerHeight', { configurable: true, value: innerHeight });
        Object.defineProperty(window, 'innerWidth', { configurable: true, value: innerWidth });
        delete (root as unknown as Record<string, unknown>)['clientHeight'];
        delete (root as unknown as Record<string, unknown>)['clientWidth'];
        if (saved) Object.defineProperty(HTMLElement.prototype, 'getBoundingClientRect', saved);
        else delete (HTMLElement.prototype as Partial<HTMLElement>).getBoundingClientRect;
      }
    });
  });

  describe('per-end time editing in datetime mode', () => {
    const stepUp = (end: 0 | 1): HTMLButtonElement =>
      [...document.querySelectorAll<HTMLButtonElement>('.wr-time-picker__step[aria-label="Increment hours"]')][end];
    const hoursOf = (end: 0 | 1): number | undefined => period()?.[end]?.getHours();

    const openDateTime = (start: Date, end: Date): void => {
      fixture.componentInstance.mode.set('datetime');
      fixture.componentInstance.format.set('dd.MM.yyyy HH:mm');
      fixture.componentInstance.period.set([start, end]);
      fixture.detectChanges();
      open();
    };

    it('opens the steppers on the bound time, not on midnight', () => {
      openDateTime(new Date(2025, 0, 5, 16, 0), new Date(2025, 0, 5, 17, 30));
      const hours = [...document.querySelectorAll<HTMLInputElement>('.wr-time-picker__input[aria-label="Hours"]')];
      const minutes = [...document.querySelectorAll<HTMLInputElement>('.wr-time-picker__input[aria-label="Minutes"]')];

      // Bound through `[ngModel]`, the steppers showed 00:00 for both ends and
      // the first click committed midnight-plus-one over the real value — the
      // popup lied about the range and then destroyed it.
      expect([hours[0].value, minutes[0].value]).toEqual(['16', '00']);
      expect([hours[1].value, minutes[1].value]).toEqual(['17', '30']);
    });

    it('keeps a start-time edit on the START, even past the end', () => {
      openDateTime(new Date(2025, 0, 5, 16, 0), new Date(2025, 0, 5, 17, 0));

      stepUp(0).click();
      fixture.detectChanges();
      expect([hoursOf(0), hoursOf(1)]).toEqual([17, 17]);

      // The click that crosses the other end. Sorting here left the start stuck
      // at 17 and moved the END to 18 — the user pressed the start's + button
      // and watched the other end change, once per click, forever.
      stepUp(0).click();
      fixture.detectChanges();
      expect([hoursOf(0), hoursOf(1)]).toEqual([18, 17]);
    });

    it('settles the ordering once the popup closes', () => {
      openDateTime(new Date(2025, 0, 5, 16, 0), new Date(2025, 0, 5, 17, 0));
      stepUp(0).click();
      stepUp(0).click();
      fixture.detectChanges();
      expect([hoursOf(0), hoursOf(1)]).toEqual([18, 17]);

      trigger().click();
      fixture.detectChanges();

      // Inverted is allowed WHILE editing, not after. Closing is the end of the
      // interaction, and the only exit an outside click passes through.
      expect([hoursOf(0), hoursOf(1)]).toEqual([17, 18]);
      expect([startField().value, endField().value]).toEqual(['05.01.2025 17:00', '05.01.2025 18:00']);
    });

    it('still sorts a range drawn backwards on the calendar', () => {
      // The calendar path keeps sorting: clicking the 20th and then the 10th is
      // one gesture with no "end being edited", so there is nothing to protect.
      open();
      day(20).click();
      fixture.detectChanges();
      day(10).click();
      fixture.detectChanges();

      expect([period()?.[0]?.getDate(), period()?.[1]?.getDate()]).toEqual([10, 20]);
    });
  });

  describe('the popup as a named dialog', () => {
    it('presents the pane as a dialog the trigger points at', () => {
      open();
      const pane = document.querySelector('.wr-date-picker-overlay')!;

      // The trigger has always advertised `aria-haspopup="dialog"`. Until the
      // pane carried a role and a name, following that promise landed a screen
      // reader on an anonymous group.
      expect(pane.getAttribute('role')).toBe('dialog');
      expect(pane.getAttribute('aria-label')).toBe('Choose date range');
      expect(pane.getAttribute('aria-modal')).toBe('false');
      expect(trigger().getAttribute('aria-controls')).toBe(pane.id);
      expect(pane.id).toBeTruthy();
    });

    it('names the popup for the mode, and lets the host override it', () => {
      fixture.componentInstance.mode.set('datetime');
      fixture.detectChanges();
      open();
      expect(document.querySelector('.wr-date-picker-overlay')!.getAttribute('aria-label')).toBe(
        'Choose date and time range'
      );
    });

    it('drops aria-controls again once the popup is gone', () => {
      open();
      expect(trigger().getAttribute('aria-controls')).toBeTruthy();

      trigger().click();
      fixture.detectChanges();
      expect(trigger().getAttribute('aria-controls')).toBeNull();
      expect(trigger().getAttribute('aria-expanded')).toBe('false');
    });
  });

  describe('focus, moving into the popup and back out', () => {
    const ring = (): HTMLElement | null => document.querySelector<HTMLElement>('.wr-calendar__day--focused');

    const keyOn = (field: HTMLInputElement, init: KeyboardEventInit): KeyboardEvent => {
      const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });
      field.dispatchEvent(event);
      fixture.detectChanges();
      return event;
    };

    /** A press: `detail` 1, where Enter or Space on the button (and `.click()`) report 0. */
    const press = (): void => {
      trigger().dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
      fixture.detectChanges();
    };

    it('leaves focus on the trigger button when a pointer press opens the panel', async () => {
      trigger().focus();
      press();
      await fixture.whenStable();

      expect(calendar()).not.toBeNull();
      expect(document.activeElement).toBe(trigger());
    });

    it('moves into the panel a press opened on ArrowDown from the trigger button', async () => {
      trigger().focus();
      press();
      await fixture.whenStable();
      const event = new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true });
      trigger().dispatchEvent(event);

      expect(event.defaultPrevented).toBe(true);
      expect(document.activeElement).toBe(ring());
    });

    it('asks for a visible ring on the day an arrow moves to', async () => {
      trigger().focus();
      press();
      await fixture.whenStable();
      const focus = vi.spyOn(ring()!, 'focus');

      trigger().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));

      expect(focus).toHaveBeenCalledWith({ focusVisible: true });
      expect(document.activeElement).toBe(ring());
    });

    it('moves focus into the panel on a pointer press under autoFocus', async () => {
      fixture.componentInstance.autoFocus.set(true);
      fixture.detectChanges();
      trigger().focus();
      press();
      await fixture.whenStable();

      expect(document.activeElement).toBe(ring());
    });

    it('moves focus to the roving day cell when Enter or Space on the trigger button opens it', async () => {
      trigger().focus();
      open();
      await fixture.whenStable();

      // jsdom will happily focus a disabled button, so `activeElement` alone
      // would greenlight a seed that lands on an unselectable day.
      expect(document.activeElement).toBe(ring());
      expect((document.activeElement as HTMLButtonElement).disabled).toBe(false);
    });

    it('hands focus to the trigger and closes on Tab past the last stop, so Tab leaves from there', async () => {
      // jsdom lays nothing out — without a box every stop but the focused one is
      // dropped — and it has no Tab of its own, so this asserts the half the picker
      // owns: where focus stands when the browser's Tab runs.
      vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([{}] as unknown as DOMRectList);
      try {
        trigger().focus();
        open();
        await fixture.whenStable();
        const days = [...document.querySelectorAll<HTMLElement>('.wr-calendar__day[tabindex="0"]')];
        days[days.length - 1].focus();

        const event = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
        document.activeElement!.dispatchEvent(event);
        fixture.detectChanges();

        expect(event.defaultPrevented).toBe(false);
        expect(calendar()).toBeNull();
        expect(document.activeElement).toBe(trigger());
      } finally {
        vi.restoreAllMocks();
      }
    });

    it('leaves the caret alone when a field click opens it', async () => {
      endField().focus();
      endField().click();
      fixture.detectChanges();
      await fixture.whenStable();

      expect(calendar()).not.toBeNull();
      expect(document.activeElement).toBe(endField());
    });

    it('opens and takes focus on Alt+ArrowDown, from either end', async () => {
      for (const field of [startField, endField]) {
        field().focus();
        const event = keyOn(field(), { key: 'ArrowDown', altKey: true });
        await fixture.whenStable();

        expect({ open: calendar() !== null, prevented: event.defaultPrevented }).toEqual({
          open: true,
          prevented: true,
        });
        expect(document.activeElement).toBe(ring());

        trigger().click();
        fixture.detectChanges();
      }
    });

    it('leaves a bare ArrowDown to the field while the popup is closed', () => {
      for (const field of [startField, endField]) {
        field().focus();
        const event = keyOn(field(), { key: 'ArrowDown' });

        // Alt is what means "open the popup". Without it the arrow belongs to
        // the field, or every text cursor movement would raise a dialog and
        // take the caret with it.
        expect({ open: calendar() !== null, prevented: event.defaultPrevented }).toEqual({
          open: false,
          prevented: false,
        });
        expect(document.activeElement).toBe(field());
      }
    });

    it('walks focus in on a bare ArrowDown once the popup is open', async () => {
      startField().focus();
      startField().click();
      fixture.detectChanges();

      const event = keyOn(startField(), { key: 'ArrowDown' });
      await fixture.whenStable();

      expect(event.defaultPrevented).toBe(true);
      expect(document.activeElement).toBe(ring());
    });

    it('leaves typing alone while the popup is open', async () => {
      endField().focus();
      endField().click();
      fixture.detectChanges();
      await fixture.whenStable();

      // Without the vertical-arrow guard EVERY key routes into the panel: the
      // caret jumps to the grid on the first character and both fields become
      // untypeable the moment the popup is up.
      for (const key of ['1', 'Backspace', 'ArrowLeft', 'Home', '.']) {
        const event = keyOn(endField(), { key });
        await fixture.whenStable();

        expect({ key, prevented: event.defaultPrevented, focused: document.activeElement === endField() }).toEqual({
          key,
          prevented: false,
          focused: true,
        });
      }
    });

    it('leaves focus where the user put it when Escape comes from a field', () => {
      // Escape reaches this overlay from anywhere — the CDK dispatches it to
      // the topmost one. Forcing a restore would drag the caret out of the end
      // field, which the user is typing in, back to the start field that
      // happened to open the popup.
      startField().focus();
      startField().click();
      fixture.detectChanges();
      endField().focus();

      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
      fixture.detectChanges();

      expect(calendar()).toBeNull();
      expect(document.activeElement).toBe(endField());
    });

    it('hands focus back to the END field when the end field opened it', async () => {
      // The case the old code could not express: it restored to the start input
      // unconditionally, so dismissing from the end field threw the caret
      // across the control to the other end.
      endField().focus();
      endField().click();
      fixture.detectChanges();
      keyOn(endField(), { key: 'ArrowDown' });
      await fixture.whenStable();
      expect(document.activeElement).toBe(ring());

      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
      fixture.detectChanges();

      expect(calendar()).toBeNull();
      expect(document.activeElement).toBe(endField());
    });

    it('hands focus back to the trigger after the range completes', async () => {
      trigger().focus();
      open();
      await fixture.whenStable();

      day(10).click();
      fixture.detectChanges();
      day(14).click();
      fixture.detectChanges();

      expect(calendar()).toBeNull();
      expect(document.activeElement).toBe(trigger());
    });

    it('does not steal focus when an outside click closes the popup', () => {
      const elsewhere = document.createElement('button');
      document.body.appendChild(elsewhere);
      try {
        startField().focus();
        startField().click();
        fixture.detectChanges();

        elsewhere.focus();
        document.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
        elsewhere.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
        fixture.detectChanges();

        // Focus already moved on by itself; yanking it back would fight the
        // user for the control they just clicked.
        expect(document.activeElement).toBe(elsewhere);
      } finally {
        elsewhere.remove();
      }
    });

    it('lands on the day grid, not a time field, in datetime mode', async () => {
      fixture.componentInstance.mode.set('datetime');
      fixture.detectChanges();
      trigger().focus();
      open();
      await fixture.whenStable();

      expect(document.querySelector('.wr-time-picker')).not.toBeNull();
      expect(document.activeElement).toBe(ring());
    });
  });

  it('refuses to open while readonly — the calendar would rewrite both ends', () => {
    fixture.componentInstance.readonly.set(true);
    fixture.detectChanges();
    trigger().dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    fixture.detectChanges();
    startField().dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    fixture.detectChanges();

    // Stricter than the single picker on purpose — see the `readonly` doc.
    expect(calendar()).toBeNull();
    // And the trigger says so: left enabled it was a focusable button promising
    // `aria-haspopup="dialog"` for a dialog that never arrives.
    expect(trigger().disabled).toBe(true);
  });

  it('closes the open panel when readonly turns on, and refuses the write either way', () => {
    open();
    expect(calendar()).not.toBeNull();

    // The three guards this component carries all sit on the ways IN, and a
    // panel already up consults none of them: a `readonly()` schema rule
    // turning on mid-session (a save starting, another field flipping the row)
    // left the calendar standing and a day click committed the range.
    fixture.componentInstance.readonly.set(true);
    fixture.detectChanges();

    expect(calendar()).toBeNull();
    expect(period()).toBeNull();
  });

  it('leaves the caret on the field the panel was opened from', () => {
    // Opened from the START FIELD, which keeps its tab stop while read-only —
    // that is what read-only means — so the caret belongs back on it.
    startField().focus();
    startField().dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    fixture.detectChanges();
    expect(calendar()).not.toBeNull();

    fixture.componentInstance.readonly.set(true);
    fixture.detectChanges();

    expect(calendar()).toBeNull();
    expect(document.activeElement).toBe(startField());

    // The other opener is the calendar trigger, which `readonly` disables, and
    // `restoreFocus` falls back to this same field when the focus does not
    // land. That branch is NOT asserted here and the omission is deliberate:
    // jsdom's `focus()` ignores `disabled`, so a disabled button takes focus
    // there and the assertion would pass with the fallback deleted. A test that
    // answers the same either way is worse than none.
    expect(trigger().disabled).toBe(true);
  });

  it('does not reorder an inverted range on blur while readonly', () => {
    // The write guard on its own, reached without the calendar. Blur normalises
    // — that is what settles an end typed before its start — and normalising is
    // still a WRITE. A host that hands an inverted range to a read-only control
    // is saying "show this, do not touch it", and tabbing past the field used to
    // rewrite the model anyway.
    const inverted: WrDateRange = [new Date(2026, 8, 20), new Date(2026, 8, 4)];
    fixture.componentInstance.period.set(inverted);
    fixture.componentInstance.readonly.set(true);
    fixture.detectChanges();

    blurTo(startField(), null);

    expect(period()).toBe(inverted);
  });

  it('does not open while disabled', () => {
    fixture.componentInstance.disabled.set(true);
    fixture.detectChanges();
    trigger().dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    fixture.detectChanges();

    expect(calendar()).toBeNull();
  });

  describe('clear button', () => {
    const clear = (): HTMLElement | null => root().querySelector<HTMLElement>('.wr-date-picker__clear');
    const set = (range: WrDateRange | null): void => {
      fixture.componentInstance.period.set(range);
      fixture.detectChanges();
    };

    beforeEach(() => {
      fixture.componentInstance.clearable.set(true);
      set([new Date(2025, 0, 10), new Date(2025, 0, 20)]);
    });

    it('is off by default', () => {
      fixture.componentInstance.clearable.set(false);
      fixture.detectChanges();

      expect(clear()).toBeNull();
    });

    it('is a named button between the end field and the trigger, out of the tab order', () => {
      expect(clear()!.getAttribute('role')).toBe('button');
      expect(clear()!.getAttribute('aria-label')).toBe('Clear');
      expect(clear()!.getAttribute('tabindex')).toBe('-1');
      expect(endField().nextElementSibling).toBe(clear());
      expect(clear()!.nextElementSibling).toBe(trigger());
    });

    it('is hidden with no value, and shown for a half-picked range', () => {
      set(null);
      expect(clear()).toBeNull();

      set([null, null]);
      expect(clear()).toBeNull();

      set([new Date(2025, 0, 10), null]);
      expect(clear()).not.toBeNull();
    });

    it('is hidden while disabled or readonly', () => {
      fixture.componentInstance.disabled.set(true);
      fixture.detectChanges();
      expect(clear()).toBeNull();

      fixture.componentInstance.disabled.set(false);
      fixture.componentInstance.readonly.set(true);
      fixture.detectChanges();
      expect(clear()).toBeNull();
    });

    it('commits both ends as null on a click, emits touch and hands focus to the start field', () => {
      const touched = fixture.componentInstance.touched();
      clear()!.click();
      fixture.detectChanges();

      expect(period()).toEqual([null, null]);
      expect(startField().value).toBe('');
      expect(endField().value).toBe('');
      expect(document.activeElement).toBe(startField());
      expect(fixture.componentInstance.touched()).toBe(touched + 1);
      expect(clear()).toBeNull();
    });
  });

  it('keeps the md fields free of a size modifier', () => {
    for (const field of fields()) expect(field.className).not.toMatch(/wr-input--(sm|lg)/);
    expect(root().querySelector('wr-date-range-picker')!.className).not.toMatch(/wr-date-range-picker--(sm|md|lg)/);
  });

  it.each(['sm', 'lg'] as const)('forwards size %s to both fields and mirrors it on the host', size => {
    fixture.componentInstance.size.set(size);
    fixture.detectChanges();

    for (const field of fields()) expect(field.classList).toContain(`wr-input--${size}`);
    // The group carries no size of its own, so its radius, the separator and the trigger read the host.
    const host = root().querySelector('wr-date-range-picker')!;
    expect(host.classList).toContain(`wr-date-range-picker--${size}`);
    expect(host.querySelector('.wr-input-group')).not.toBeNull();
  });
});

/**
 * `<wr-form-field>` renders its `<label for>` before it can see what was
 * projected into it, so the id travels the other way: `wrInput` adopts the
 * field's `controlId`. This component renders TWO of them, and both adopted —
 * the same id twice in one document, which is invalid and leaves `label[for]`
 * resolving to whichever input happens to come first.
 *
 * The rule is the one `wr-slider` settled on for its two thumbs: one label
 * names one value, so the START input owns the id and the end input carries
 * none.
 */
describe('WrDateRangePicker inside a form field', () => {
  let fixture: ComponentFixture<FieldHost>;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideWr(withDates({ locale: 'en-US' }))] });
    fixture = TestBed.createComponent(FieldHost);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('gives the label exactly one target — the start input', () => {
    const root = fixture.nativeElement as HTMLElement;
    const label = root.querySelector<HTMLLabelElement>('label')!;
    const inputs = [...root.querySelectorAll<HTMLInputElement>('input.wr-input')];

    // Through the document rather than the attribute alone: an id that merely
    // exists somewhere is what the bug already looked like.
    expect(root.querySelectorAll(`#${CSS.escape(label.htmlFor)}`)).toHaveLength(1);
    expect(root.querySelector(`#${CSS.escape(label.htmlFor)}`)).toBe(inputs[0]);
    expect(inputs[1].getAttribute('id')).toBeNull();
  });
});

/**
 * A flip of the reading direction while the popover is OPEN.
 *
 * The CDK reads the direction once, as a string, when an overlay is created and
 * writes it as the host's `dir` on attach; `updatePosition()` never touches it
 * again. The same four fallbacks as `wr-date-picker`, two of them anchored on
 * `end` — and two calendars inside the panel, each reading `Directionality`
 * live, so a panel left behind navigates one way inside a box drawn the other.
 *
 * Both halves are asserted, because only one of them is visible in the markup:
 * the `dir` attribute is what every logical CSS rule inside the pane reads, and
 * the anchored edge is what says the CDK re-resolved the position rather than
 * merely relabelling the box.
 */
describe('WrDateRangePicker follows a direction flip while its panel is open', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

  const trigger = (): HTMLButtonElement =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.wr-date-picker__trigger')!;
  const pane = (): HTMLElement | null => document.querySelector<HTMLElement>('.wr-date-picker-overlay');
  /**
   * `panelClass` lands on the PANE; the `dir` attribute and the position styles
   * are written on the host wrapper around it, so that is what these read.
   */
  const overlayHost = (): HTMLElement => pane()!.parentElement!;
  /**
   * jsdom gives every element a 0×0 rect, so there are no coordinates to
   * compare — what survives is which viewport edge the CDK anchored the box to,
   * and that is decided by `start` resolving against the overlay's direction.
   */
  const anchoredEdge = (): [string, string] => [overlayHost().style.left, overlayHost().style.right];

  /** A signal write is state, not an event: it lands on the next change detection. */
  const flipTo = (direction: Direction): void => {
    TestBed.inject(Directionality).valueSignal.set(direction);
    TestBed.tick();
    fixture.detectChanges();
  };

  const open = (): void => {
    trigger().click();
    fixture.detectChanges();
  };

  const escape = (): void => {
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    fixture.detectChanges();
  };

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideWr(withDates({ locale: 'en-US' }))] });
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('rewrites the open panel’s `dir`', () => {
    open();
    expect(overlayHost().getAttribute('dir')).toBe('ltr');

    flipTo('rtl');

    expect(overlayHost().getAttribute('dir')).toBe('rtl');
  });

  it('re-anchors the panel against the direction just set', () => {
    open();
    expect(anchoredEdge()).toEqual(['0px', 'auto']);

    flipTo('rtl');

    // `setDirection()` rewrites the attribute and nothing else — without the
    // reposition that follows it, the panel keeps hanging off the edge the
    // direction it left resolved `start` to.
    expect(anchoredEdge()).toEqual(['auto', '0px']);
  });

  it('gives a panel reopened after a flip a follower of its own', () => {
    open();
    escape();
    expect(pane()).toBeNull();

    // The follower went down with the disposed ref; nothing here may write
    // through it. Reopening is always a NEW ref in this library, so the second
    // panel has to install its own.
    flipTo('rtl');
    open();
    expect(overlayHost().getAttribute('dir')).toBe('rtl');

    flipTo('ltr');

    expect(overlayHost().getAttribute('dir')).toBe('ltr');
  });
});

/**
 * The range picker's half of the refusal work — see `date-picker.spec.ts` for the
 * single picker and for why a refusal has to be SHOWN. What only a range can get
 * wrong is which end a refusal belongs to: the end input is hidden from a surrounding
 * field on purpose, so its state has to be its own, and committing one end must not
 * throw away the text the user is still correcting in the other.
 */
describe('WrDateRangePicker refusing typed text', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const host = (): HTMLElement => root().querySelector<HTMLElement>('wr-date-range-picker')!;
  const fields = (): HTMLInputElement[] => [...root().querySelectorAll<HTMLInputElement>('input.wr-input')];
  const startField = (): HTMLInputElement => fields()[0];
  const endField = (): HTMLInputElement => fields()[1];
  const period = (): WrDateRange | null => fixture.componentInstance.period();
  const announced = (): string => root().querySelector('[role="status"]')!.textContent.trim();
  const year = new Date().getFullYear();

  const type = (field: HTMLInputElement, text: string): void => {
    field.value = text;
    field.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
  };
  const blurTo = (field: HTMLInputElement, next: Element | null): void => {
    field.dispatchEvent(new FocusEvent('blur', { relatedTarget: next }));
    fixture.detectChanges();
  };
  const enter = (field: HTMLInputElement): void => {
    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    fixture.detectChanges();
  };
  const invalid = (field: HTMLInputElement): string | null => field.getAttribute('aria-invalid');
  const describedAs = (field: HTMLInputElement): string | null => {
    const id = field.getAttribute('aria-describedby');
    return id ? (document.getElementById(id)?.textContent?.trim() ?? `<missing #${id}>`) : null;
  };

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [provideWr(withDates({ locale: 'en-US' })), ...REFUSAL_COPY],
    });
    fixture = TestBed.createComponent(Host);
    fixture.componentInstance.period.set([new Date(2025, 0, 10), new Date(2025, 0, 20)]);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('keeps a refused start on the hop to the end, and marks only the start', () => {
    type(startField(), '07.09.19');
    expect(invalid(startField())).toBeNull();

    blurTo(startField(), endField());

    expect([startField().value, endField().value]).toEqual(['07.09.19', '20.01.2025']);
    expect(invalid(startField())).toBe('true');
    expect(invalid(endField())).toBeNull();
    expect(describedAs(startField())).toBe(`Expected format: 31.12.${year}`);
    expect(host().classList.contains('wr-date-range-picker--invalid')).toBe(true);
    expect(period()?.[0]?.getDate()).toBe(10);
    // The hop is not leaving the pair, so a bound field is not touched yet.
    expect(fixture.componentInstance.touched()).toBe(0);
  });

  it('marks the END input for an unreadable end — the field hides that input, so the picker owns it', () => {
    type(endField(), '07.09.19');
    blurTo(endField(), null);

    expect(invalid(endField())).toBe('true');
    expect(invalid(startField())).toBeNull();
    expect(describedAs(endField())).toBe(`Expected format: 31.12.${year}`);
    expect(endField().value).toBe('07.09.19');
    expect(period()?.[1]?.getDate()).toBe(20);
    expect(fixture.componentInstance.touched()).toBe(1);
  });

  it('does not throw away refused text when the OTHER end commits', () => {
    type(startField(), '07.09.19');
    blurTo(startField(), endField());
    type(endField(), '25.01.2025');
    blurTo(endField(), null);

    expect([startField().value, endField().value]).toEqual(['07.09.19', '25.01.2025']);
    expect(period()?.[1]?.getDate()).toBe(25);
    expect(invalid(startField())).toBe('true');
  });

  it('shows both ends on Enter, names the bound, and emits touch', () => {
    fixture.componentInstance.minDate.set(new Date(2025, 0, 5));
    fixture.detectChanges();

    type(startField(), '07.09.1994');
    type(endField(), 'soon');
    enter(endField());

    expect(invalid(startField())).toBe('true');
    expect(invalid(endField())).toBe('true');
    expect(announced()).toBe(`Choose a later date. Expected format: 31.12.${year}`);
    expect(fixture.componentInstance.touched()).toBe(1);
    expect(period()?.map(d => d?.getDate())).toEqual([10, 20]);
  });

  it('clears an end the moment its text commits, and settles the range on Enter', () => {
    type(startField(), '07.09.19');
    enter(startField());
    expect(invalid(startField())).toBe('true');

    type(startField(), '12.01.2025');
    expect(invalid(startField())).toBeNull();
    expect(announced()).toBe('');
    expect(host().classList.contains('wr-date-range-picker--invalid')).toBe(false);

    enter(startField());
    expect(period()?.map(d => d?.getDate())).toEqual([12, 20]);
  });

  it('lets a range picked in the panel replace refused text', () => {
    type(startField(), '07.09.19');
    blurTo(startField(), null);
    root().querySelector<HTMLButtonElement>('.wr-date-picker__trigger')!.click();
    fixture.detectChanges();

    const day = (n: number): HTMLButtonElement =>
      [...document.querySelectorAll<HTMLButtonElement>('.wr-calendar__day')].find(
        c => !c.classList.contains('wr-calendar__day--out-of-month') && c.textContent?.trim() === String(n)
      )!;
    day(3).click();
    fixture.detectChanges();
    day(8).click();
    fixture.detectChanges();

    expect([startField().value, endField().value]).toEqual(['03.01.2025', '08.01.2025']);
    expect(invalid(startField())).toBeNull();
    expect(announced()).toBe('');
  });

  it('lets a range written from outside replace refused text', () => {
    type(endField(), '07.09.19');
    blurTo(endField(), null);

    fixture.componentInstance.period.set([new Date(2025, 1, 1), new Date(2025, 1, 2)]);
    fixture.detectChanges();

    expect([startField().value, endField().value]).toEqual(['01.02.2025', '02.02.2025']);
    expect(invalid(endField())).toBeNull();
  });

  it('announces through a live region of its own block', () => {
    type(endField(), '07.09.19');
    enter(endField());

    const region = root().querySelector('[role="status"]')!;
    expect(region.classList.contains('wr-date-range-picker__sr-only')).toBe(true);
    expect(region.textContent.trim()).toBe(`Expected format: 31.12.${year}`);
  });

  describe('leaving by way of the open panel', () => {
    // The same detour as the single picker's: the blur INTO the panel waits, and
    // wherever focus goes from the panel — other than back into one of the two
    // fields — the pair has been left.
    let outside: HTMLInputElement;

    /** Type refused text into the END field, then walk focus into the calendar. */
    const intoPanel = async (): Promise<void> => {
      endField().focus();
      endField().click();
      fixture.detectChanges();
      type(endField(), '07.09.19');
      endField().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
      fixture.detectChanges();
      await fixture.whenStable();
      expect(document.activeElement?.closest('.wr-date-picker-overlay')).not.toBeNull();
      expect(invalid(endField())).toBeNull();
      expect(announced()).toBe('');
    };

    beforeEach(() => {
      outside = document.createElement('input');
      document.body.appendChild(outside);
    });
    afterEach(() => outside.remove());

    it('shows it when a click outside closes the panel focus was in', async () => {
      await intoPanel();

      outside.focus();
      document.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      document.dispatchEvent(new PointerEvent('click', { bubbles: true }));
      fixture.detectChanges();

      expect(document.querySelector('.wr-calendar')).toBeNull();
      expect(endField().value).toBe('07.09.19');
      expect(period()?.[1]?.getDate()).toBe(20);
      expect(invalid(endField())).toBe('true');
      expect(host().classList.contains('wr-date-range-picker--invalid')).toBe(true);
      expect(announced()).toBe(`Expected format: 31.12.${year}`);
    });

    it('shows it when focus leaves the panel and the panel stays up', async () => {
      await intoPanel();

      outside.focus();
      fixture.detectChanges();

      expect(document.querySelector('.wr-calendar')).not.toBeNull();
      expect(invalid(endField())).toBe('true');
    });

    it('shows the END when focus comes back from the panel to the START field', async () => {
      await intoPanel();

      startField().focus();
      fixture.detectChanges();

      expect(invalid(endField())).toBe('true');
      expect(invalid(startField())).toBeNull();
    });

    it('shows it when Escape hands focus to the trigger that opened the panel', async () => {
      root().querySelector<HTMLButtonElement>('.wr-date-picker__trigger')!.focus();
      root().querySelector<HTMLButtonElement>('.wr-date-picker__trigger')!.click();
      fixture.detectChanges();
      await fixture.whenStable();
      endField().focus();
      type(endField(), '07.09.19');
      endField().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
      fixture.detectChanges();
      await fixture.whenStable();
      expect(invalid(endField())).toBeNull();

      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
      fixture.detectChanges();

      expect(document.activeElement?.classList.contains('wr-date-picker__trigger')).toBe(true);
      expect(invalid(endField())).toBe('true');
      expect(announced()).toBe(`Expected format: 31.12.${year}`);
    });

    it('stays quiet when Escape hands focus back to the field that is still being corrected', async () => {
      await intoPanel();

      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
      fixture.detectChanges();

      expect(document.activeElement).toBe(endField());
      expect(invalid(endField())).toBeNull();
      expect(announced()).toBe('');
    });
  });
});

describe('WrDateRangePicker refusing typed text the app has no copy for', () => {
  it('marks the end invalid and announces nothing, rather than an English default', () => {
    TestBed.configureTestingModule({ providers: [provideWr(withDates({ locale: 'en-US' }))] });
    const fixture = TestBed.createComponent(Host);
    fixture.componentInstance.period.set([new Date(2025, 0, 10), new Date(2025, 0, 20)]);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const [start, end] = [...root.querySelectorAll<HTMLInputElement>('input.wr-input')];

    start.value = 'soon';
    start.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
    end.value = '07.09.19';
    end.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
    end.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    fixture.detectChanges();

    expect(start.getAttribute('aria-invalid')).toBe('true');
    expect(end.getAttribute('aria-invalid')).toBe('true');
    expect(fixture.componentInstance.period()?.map(d => d?.getDate())).toEqual([10, 20]);
    // No sentence for either end, so the region stays empty and nothing points at it.
    expect(root.querySelector('[role="status"]')!.textContent.trim()).toBe('');
    expect(start.hasAttribute('aria-describedby')).toBe(false);
    expect(end.hasAttribute('aria-describedby')).toBe(false);
    fixture.destroy();
  });
});

@Component({
  imports: [WrDateRangePicker],
  template: `
    <wr-date-range-picker #picker [(value)]="period" format="dd.MM.yyyy" />
    <output>{{ describe(picker.inputErrors()) }}</output>
  `,
})
class ErrorReadingRangeHost {
  readonly period = signal<WrDateRange | null>([new Date(2025, 0, 10), new Date(2025, 0, 20)]);
  describe(errors: readonly { end: string; kind: string }[]): string {
    return errors.map(e => `${e.end}:${e.kind}`).join(',') || 'none';
  }
}

describe('WrDateRangePicker inputErrors', () => {
  it('lists the refusals the picker is SHOWING, end by end', () => {
    TestBed.configureTestingModule({ providers: [provideWr(withDates({ locale: 'en-US' }))] });
    const fixture = TestBed.createComponent(ErrorReadingRangeHost);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const [start, end] = [...el.querySelectorAll<HTMLInputElement>('input')];
    const output = (): string => el.querySelector('output')!.textContent.trim();
    const type = (field: HTMLInputElement, text: string): void => {
      field.value = text;
      field.dispatchEvent(new Event('input', { bubbles: true }));
      fixture.detectChanges();
    };

    // Typing is not finishing: nothing on show, nothing listed.
    type(end, '07.09.19');
    expect(output()).toBe('none');

    // The hop to the other end leaves the end.
    end.dispatchEvent(new FocusEvent('blur', { relatedTarget: start }));
    fixture.detectChanges();
    expect(output()).toBe('end:dateFormat');

    type(start, 'soon');
    expect(output()).toBe('end:dateFormat');
    start.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    fixture.detectChanges();
    expect(output()).toBe('start:dateFormat,end:dateFormat');

    type(end, '25.01.2025');
    expect(output()).toBe('start:dateFormat');
    fixture.destroy();
  });
});

@Component({
  imports: [WrDateRangePicker, WrFormField, ReactiveFormsModule],
  template: `
    <wr-form-field label="Trip dates">
      <wr-date-range-picker [formControl]="trip" format="dd.MM.yyyy" />
    </wr-form-field>
  `,
})
class ReactiveRangeHost {
  readonly trip = new FormControl<WrDateRange | null>([new Date(2025, 0, 10), new Date(2025, 0, 20)]);
}

describe('WrDateRangePicker refusals and forms', () => {
  it('makes the bound control invalid for either end, and marks the end input that is wrong', async () => {
    TestBed.configureTestingModule({ providers: [provideWr(withDates({ locale: 'en-US' }))] });
    const fixture = TestBed.createComponent(ReactiveRangeHost);
    fixture.detectChanges();
    const [start, end] = [...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLInputElement>('input')];

    end.value = '07.09.19';
    end.dispatchEvent(new Event('input', { bubbles: true }));
    end.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await fixture.whenStable();
    fixture.detectChanges();

    const trip = fixture.componentInstance.trip;
    expect(trip.errors?.['dateFormat']).toMatchObject({ kind: 'dateFormat', end: 'end' });
    expect(trip.value?.[1]?.getDate()).toBe(20);
    expect(end.getAttribute('aria-invalid')).toBe('true');
    // The START input carries the field's own state — the field is invalid, and
    // `wrDateRangeEnd` leaves its message announced from the start, as it always has.
    expect(start.getAttribute('aria-invalid')).toBe('true');

    end.value = '22.01.2025';
    end.dispatchEvent(new Event('input', { bubbles: true }));
    await fixture.whenStable();
    fixture.detectChanges();
    expect(trip.errors).toBeNull();
    expect(end.getAttribute('aria-invalid')).toBeNull();
    expect(start.getAttribute('aria-invalid')).toBeNull();
    fixture.destroy();
  });

  /** Type into one field and let the form catch up — its parse-error validator runs in an effect. */
  const typeInto = async (fixture: ComponentFixture<unknown>, field: HTMLInputElement, text: string): Promise<void> => {
    field.value = text;
    field.dispatchEvent(new Event('input', { bubbles: true }));
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const inputsOf = (fixture: ComponentFixture<unknown>): HTMLInputElement[] => [
    ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLInputElement>('input'),
  ];

  it('keeps the control invalid for a refused end while the OTHER end commits', async () => {
    // Angular clears a control's parse errors whenever its model moves — and
    // committing the start moves the model. The end still holds text that is not
    // its date, so the form has to hear about it again, or it goes valid and
    // submits the old end under the user's garbage.
    TestBed.configureTestingModule({ providers: [provideWr(withDates({ locale: 'en-US' }))] });
    const fixture = TestBed.createComponent(ReactiveRangeHost);
    fixture.detectChanges();
    const [start, end] = inputsOf(fixture);
    const trip = fixture.componentInstance.trip;

    await typeInto(fixture, end, '07.09.19');
    expect(Object.keys(trip.errors ?? {})).toEqual(['dateFormat']);

    await typeInto(fixture, start, '12.01.2025');

    expect(trip.value?.map(d => d?.getDate())).toEqual([12, 20]);
    expect(trip.errors?.['dateFormat']).toMatchObject({ kind: 'dateFormat', end: 'end' });
    expect(trip.valid).toBe(false);
    expect(end.value).toBe('07.09.19');
    fixture.destroy();
  });

  it('keeps a Signal Forms field invalid for a refused end while the OTHER end commits', async () => {
    TestBed.configureTestingModule({ providers: [provideWr(withDates({ locale: 'en-US' }))] });
    const fixture = TestBed.createComponent(SignalRangeHost);
    fixture.detectChanges();
    const [start, end] = inputsOf(fixture);
    const trip = fixture.componentInstance.f.trip;

    await typeInto(fixture, end, '07.09.19');
    expect(
      trip()
        .errors()
        .map(e => e.kind)
    ).toEqual(['dateFormat']);

    // Read in the same task as the keystroke, before any effect has run: a Signal Forms
    // field's parse errors are read straight off the picker, so the form must never be
    // valid in between — not even for a submit handler running right behind the input.
    start.value = '12.01.2025';
    start.dispatchEvent(new Event('input', { bubbles: true }));
    expect(
      trip()
        .value()
        ?.map(d => d?.getDate())
    ).toEqual([12, 20]);
    expect(
      trip()
        .errors()
        .map(e => e.kind)
    ).toEqual(['dateFormat']);

    await fixture.whenStable();
    fixture.detectChanges();
    expect(trip().valid()).toBe(false);
    fixture.destroy();
  });

  it('puts the range back in both fields when the control is reset to the range it holds', async () => {
    TestBed.configureTestingModule({ providers: [provideWr(withDates({ locale: 'en-US' }))] });
    const fixture = TestBed.createComponent(ReactiveRangeHost);
    fixture.detectChanges();
    const [start, end] = inputsOf(fixture);
    const trip = fixture.componentInstance.trip;

    await typeInto(fixture, end, '07.09.19');
    end.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await fixture.whenStable();
    fixture.detectChanges();
    expect(end.getAttribute('aria-invalid')).toBe('true');

    trip.reset(trip.value);
    await fixture.whenStable();
    fixture.detectChanges();

    expect(trip.errors).toBeNull();
    expect([start.value, end.value]).toEqual(['10.01.2025', '20.01.2025']);
    expect(end.getAttribute('aria-invalid')).toBeNull();
    fixture.destroy();
  });

  it('puts the range back when a reset writes an EQUAL range — fresh copies of the same days', async () => {
    TestBed.configureTestingModule({ providers: [provideWr(withDates({ locale: 'en-US' }))] });
    const fixture = TestBed.createComponent(ReactiveRangeHost);
    fixture.detectChanges();
    const [start, end] = inputsOf(fixture);
    const trip = fixture.componentInstance.trip;

    await typeInto(fixture, start, '07.09.19');
    start.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await fixture.whenStable();
    fixture.detectChanges();

    trip.reset([new Date(2025, 0, 10), new Date(2025, 0, 20)]);
    await fixture.whenStable();
    fixture.detectChanges();

    expect(trip.errors).toBeNull();
    expect([start.value, end.value]).toEqual(['10.01.2025', '20.01.2025']);
    expect(start.getAttribute('aria-invalid')).toBeNull();
    fixture.destroy();
  });
});

@Component({
  imports: [WrDateRangePicker, WrFormField, FormField],
  template: `
    <wr-form-field label="Trip dates">
      <wr-date-range-picker [formField]="f.trip" format="dd.MM.yyyy" />
    </wr-form-field>
  `,
})
class SignalRangeHost {
  private readonly model = signal<{ trip: WrDateRange | null }>({
    trip: [new Date(2025, 0, 10), new Date(2025, 0, 20)],
  });
  readonly f = form(this.model);
}

/**
 * `focusBoundControl()` is how a Signal Forms field takes the user to its
 * control. Without a `focus()` of its own the directive calls `focus()` on the
 * HOST, and `<wr-date-range-picker>` is not focusable, so nothing moved. A range
 * starts where it is read from — the START field — and the calendar stays shut.
 */
describe('WrDateRangePicker focused by its bound field', () => {
  @Component({
    imports: [FormField, WrDateRangePicker],
    template: `<wr-date-range-picker format="dd.MM.yyyy" [formField]="f.trip" />`,
  })
  class FocusHost {
    private readonly model = signal<{ trip: WrDateRange | null }>({ trip: null });
    readonly f = form(this.model);
  }

  let fixture: ComponentFixture<FocusHost>;

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideWr(withDates({ locale: 'en-US' }))] });
    fixture = TestBed.createComponent(FocusHost);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('focuses the start field, without opening the calendar', () => {
    fixture.componentInstance.f.trip().focusBoundControl();
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    const [start] = root.querySelectorAll<HTMLInputElement>('.wr-date-range-picker__input');
    expect(document.activeElement).toBe(start);
    expect(root.querySelector('wr-date-range-picker')!.contains(document.activeElement)).toBe(true);
    expect(root.querySelector('.wr-date-picker__trigger')!.getAttribute('aria-expanded')).toBe('false');
    expect(document.querySelector('wr-calendar')).toBeNull();
  });
});

describe('WrDateRangePicker open and close from code', () => {
  @Component({
    imports: [WrDateRangePicker],
    template: `<wr-date-range-picker
      format="dd.MM.yyyy"
      [disabled]="disabled()"
      [readonly]="readonly()"
      (opened)="opened.update(n => n + 1)"
      (closed)="closed.update(n => n + 1)"
    />`,
  })
  class ApiHost {
    readonly control = viewChild.required(WrDateRangePicker);
    readonly disabled = signal(false);
    readonly readonly = signal(false);
    readonly opened = signal(0);
    readonly closed = signal(0);
  }

  let fixture: ComponentFixture<ApiHost>;

  const host = (): ApiHost => fixture.componentInstance;
  const trigger = (): HTMLElement =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.wr-date-picker__trigger')!;
  const panel = (): HTMLElement | null => document.querySelector<HTMLElement>('.wr-date-picker-overlay');
  const counts = (): [number, number] => [host().opened(), host().closed()];
  const settle = async (): Promise<void> => {
    fixture.detectChanges();
    await fixture.whenStable();
  };

  beforeEach(async () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideWr(withDates({ locale: 'en-US' }))] });
    fixture = TestBed.createComponent(ApiHost);
    await settle();
  });

  afterEach(() => fixture.destroy());

  it('opens on open() and emits opened once', async () => {
    host().control().open();
    await settle();

    expect(panel()).not.toBeNull();
    expect(trigger().getAttribute('aria-expanded')).toBe('true');
    expect(counts()).toEqual([1, 0]);
  });

  it('emits nothing for an open() while open or a close() while closed', async () => {
    host().control().close();
    await settle();
    expect(counts()).toEqual([0, 0]);

    host().control().open();
    await settle();
    host().control().open();
    await settle();
    expect(counts()).toEqual([1, 0]);
  });

  it('closes on close() and emits closed once', async () => {
    host().control().open();
    await settle();
    host().control().close();
    await settle();

    expect(panel()).toBeNull();
    expect(trigger().getAttribute('aria-expanded')).toBe('false');
    expect(counts()).toEqual([1, 1]);
  });

  it('reports the open state through a read-only isOpen()', async () => {
    const control = host().control();
    const escape = (): boolean =>
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    const clickOutside = (): boolean =>
      document.body.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));

    expect(control.isOpen()).toBe(false);

    control.open();
    await settle();
    expect(control.isOpen()).toBe(true);
    control.close();
    await settle();
    expect(control.isOpen()).toBe(false);

    trigger().click();
    await settle();
    expect(control.isOpen()).toBe(true);
    escape();
    await settle();
    expect(control.isOpen()).toBe(false);

    control.open();
    await settle();
    clickOutside();
    await settle();
    expect(control.isOpen()).toBe(false);

    // @ts-expect-error -- `isOpen` is a read-only signal: `open()` and `close()` change it
    const write: unknown = control.isOpen.set;
    expect(write).toBeUndefined();
  });

  it('emits for a click on the trigger and for Escape', async () => {
    trigger().click();
    await settle();
    expect(counts()).toEqual([1, 0]);

    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    await settle();
    expect(panel()).toBeNull();
    expect(counts()).toEqual([1, 1]);
  });

  it('refuses open() while disabled', async () => {
    host().disabled.set(true);
    await settle();
    host().control().open();
    await settle();

    expect(panel()).toBeNull();
    expect(counts()).toEqual([0, 0]);
  });

  it('refuses open() while readonly', async () => {
    host().readonly.set(true);
    await settle();
    host().control().open();
    await settle();

    expect(panel()).toBeNull();
    expect(counts()).toEqual([0, 0]);
  });

  it('emits closed when the control is disabled under an open panel', async () => {
    host().control().open();
    await settle();
    host().disabled.set(true);
    await settle();

    expect(panel()).toBeNull();
    expect(counts()).toEqual([1, 1]);
  });

  it('does not emit from a host destroyed while open', async () => {
    host().control().open();
    await settle();
    const before = host();
    fixture.destroy();

    expect(panel()).toBeNull();
    expect([before.opened(), before.closed()]).toEqual([1, 0]);
  });
});

@Component({
  imports: [WrDateRangePicker, WrFormField],
  template: `<wr-form-field label="Trip" [required]="required()"><wr-date-range-picker /></wr-form-field>`,
})
class RequiredFieldHost {
  readonly required = signal(true);
}

describe('WrDateRangePicker aria-required', () => {
  it('marks both text inputs while the field is required', () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideWr(withDates({ locale: 'en-US' }))] });
    const fixture = TestBed.createComponent(RequiredFieldHost);
    fixture.detectChanges();
    const inputs = [...(fixture.nativeElement as HTMLElement).querySelectorAll('input.wr-input')];
    expect(inputs.length).toBe(2);
    expect(inputs.map(i => i.getAttribute('aria-required'))).toEqual(['true', 'true']);

    fixture.componentInstance.required.set(false);
    fixture.detectChanges();
    expect(inputs.some(i => i.hasAttribute('aria-required'))).toBe(false);
    fixture.destroy();
  });
});
