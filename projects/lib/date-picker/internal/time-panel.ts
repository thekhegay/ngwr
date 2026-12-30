/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { coerceBooleanProperty, coerceNumberProperty } from '@angular/cdk/coercion';
import {
  Component,
  ElementRef,
  ViewEncapsulation,
  afterNextRender,
  computed,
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

import { WrDateAdapter, wrDateLocale } from 'ngwr/date';
import { wrReadI18nText } from 'ngwr/i18n';
import { wrClamp, wrCheckStyles } from 'ngwr/utils';

import { type WrTimeBounds, timeAllowed, timeWithin } from './time-bounds';

/**
 * Two digits, in the locale's own numbering system.
 *
 * The field beside this panel prints `٠٢:٣٠` through `Intl`, and the panel used to print
 * `02:30` beside it — the same clock in two numbering systems, one popup apart. The pair
 * below is a copy of the arithmetic `WrNativeDateAdapter` does for its own parser and
 * deliberately stays a copy: sharing it would mean adding a numeral helper to `ngwr/date`'s
 * public API, which is a wide promise to make for twenty lines of `Intl`.
 */
function padLocale(n: number, locale: string): string {
  try {
    return new Intl.NumberFormat(locale, { minimumIntegerDigits: 2, useGrouping: false }).format(n);
  } catch {
    return String(n).padStart(2, '0');
  }
}

/**
 * The character the locale puts between an hour and a minute.
 *
 * Finnish writes `14.30`, so a hard-coded colon put two different separators on one
 * screen — the field printed `14.30` through `Intl` and the panel under it `14 : 30`.
 * `formatToParts` is the only place that answer lives; a colon is the fallback for a
 * locale whose separator is whitespace or missing.
 */
function timeSeparatorFor(locale: string): string {
  try {
    const parts = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }).formatToParts(
      new Date(2024, 0, 15, 13, 45)
    );
    const afterHour = parts[parts.findIndex(part => part.type === 'hour') + 1];
    const text = afterHour?.type === 'literal' ? afterHour.value.replace(/[\u200e\u200f\u061c]/g, '').trim() : '';
    if (text) return text;
  } catch {
    // No `Intl` for this locale — the colon stays.
  }
  return ':';
}

/** The ten digits `locale` writes, index 0 to 9 — empty when the system is algorithmic. */
function numeralsFor(locale: string): readonly string[] {
  try {
    const formatter = new Intl.NumberFormat(locale, { useGrouping: false });
    const digits: string[] = [];
    for (let i = 0; i < 10; i++) {
      const digit = formatter.format(i);
      if ([...digit].length !== 1 || digits.includes(digit)) return [];
      digits.push(digit);
    }
    return digits;
  } catch {
    return [];
  }
}

/**
 * Read a typed number in either the locale's digits or ASCII ones.
 *
 * Both halves are needed and for different reasons: an Arabic keyboard sends `٠٢`, which
 * `Number()` reads as `NaN` and the handler then dropped on the floor, and a Latin
 * keyboard sends `02` into a field that displays `٠٢`.
 */
function readNumber(raw: string, numerals: readonly string[]): number {
  let out = '';
  for (const ch of raw.trim()) {
    if (ch >= '0' && ch <= '9') {
      out += ch;
      continue;
    }
    const index = numerals.indexOf(ch);
    if (index < 0) return Number.NaN;
    out += String(index);
  }
  return out ? Number(out) : Number.NaN;
}

/** Wraps a value into `[0, modulus)` so steppers cycle nicely. */
function wrap(v: number, modulus: number): number {
  return ((v % modulus) + modulus) % modulus;
}

/** Detect whether a locale uses 12-hour time by default. */
function isLocaleHour12(locale: string): boolean {
  try {
    return new Intl.DateTimeFormat(locale, { hour: 'numeric' }).resolvedOptions().hour12 === true;
  } catch {
    return false;
  }
}

/**
 * Internal time stepper panel rendered by `<wr-date-picker mode="time">`
 * (standalone) and `mode="datetime"` (composed with the calendar). Not part
 * of the public API — use `<wr-date-picker mode="time">` instead.
 *
 * @internal
 */
@Component({
  selector: 'wr-time-picker',
  templateUrl: './time-panel.html',
  encapsulation: ViewEncapsulation.None,
  host: { class: 'wr-time-picker', '[class]': 'classes()' },
})
export class WrTimePanel implements FormValueControl<Date | null> {
  /** 12 / 24-hour mode. @default 'auto' (derived from the locale) */
  readonly format = input<'auto' | '12h' | '24h'>('auto');

  /** Render a third column for seconds. @default false */
  readonly showSeconds = input(false, { transform: coerceBooleanProperty });

  /** Step applied to minutes / seconds steppers. @default 1 */
  readonly step = input(1, { transform: (v: unknown): number => Math.max(1, coerceNumberProperty(v, 1)) });

  /** Earliest and latest minute of the day the panel may move to, `null` for none. */
  readonly minTime = input<number | null>(null);
  readonly maxTime = input<number | null>(null);

  /** Disable interaction. @default false */
  readonly disabled = input(false, { transform: coerceBooleanProperty });

  /** Read-only — values cannot be changed. @default false */
  readonly readonly = input(false, { transform: coerceBooleanProperty });

  /**
   * Move focus onto the hours field once the panel is on screen. Off by
   * default — see `WrCalendar.autoFocus` for why. @default false
   */
  readonly autoFocus = input(false, { transform: coerceBooleanProperty });

  private readonly adapter = inject<WrDateAdapter<Date>>(WrDateAdapter);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly dateLocale = wrDateLocale();
  private readonly numerals = computed(() => numeralsFor(this.locale));

  private get locale(): string {
    return this.dateLocale();
  }

  /** Hour / minute separator, read off the locale rather than written into the template. */
  protected readonly separator = computed(() => timeSeparatorFor(this.locale));

  /**
   * Form value — the selected time as a `Date` (its date portion is preserved).
   * A signal-forms native control: `[formField]` binds this directly, and
   * `[(ngModel)]` / `[(value)]` bind it through Angular's bridge.
   */
  readonly value = model<Date | null>(null);

  /** Emitted on blur so a bound field can mark itself touched. */
  readonly touch = output<void>();

  /** Source of truth — stores h/m/s in 24-hour form. */
  protected readonly hours = signal(0);
  protected readonly minutes = signal(0);
  protected readonly seconds = signal(0);

  /** Date portion preserved across updates (today's date if none was supplied). */
  private readonly basis = signal<Date>(this.adapter.today());

  protected readonly effectiveDisabled = computed(() => this.disabled());

  constructor() {
    if (typeof ngDevMode === 'undefined' || ngDevMode) wrCheckStyles('date-picker');
    // The hours field, not the increment button: a stepper is a shortcut, the
    // number is the control. Deferred because the inputs are not in the DOM
    // until the panel's first change-detection pass.
    afterNextRender(() => {
      if (!this.autoFocus()) return;
      this.host.nativeElement.querySelector<HTMLInputElement>('.wr-time-picker__input')?.focus();
    });

    // Mirror an external `value` write into the internal h/m/s state (the old
    // `writeValue` body). Guarded against the echo of our own `emit()` so a live
    // edit is never clobbered by re-deriving it.
    effect(() => {
      const value = this.value();
      untracked(() => {
        if (value === this.lastEmitted) return;
        if (value && this.adapter.isValid(value)) {
          this.basis.set(this.adapter.clone(value));
          this.hours.set(this.adapter.getHours(value));
          this.minutes.set(this.adapter.getMinutes(value));
          this.seconds.set(this.adapter.getSeconds(value));
        } else {
          this.basis.set(this.adapter.today());
          this.hours.set(0);
          this.minutes.set(0);
          this.seconds.set(0);
        }
      });
    });
  }

  private readonly bounds = computed<WrTimeBounds>(() => ({ min: this.minTime(), max: this.maxTime() }));

  protected readonly interactive = computed(() => !this.effectiveDisabled() && !this.readonly());

  /** Resolved format — turns 'auto' into '12h' or '24h' based on the locale. */
  protected readonly is12h = computed(() => {
    const f = this.format();
    if (f === '12h') return true;
    if (f === '24h') return false;
    return isLocaleHour12(this.locale);
  });

  /** Hours value shown in the input (1-12 in 12h mode, 0-23 otherwise). */
  protected readonly displayHours = computed(() => {
    if (!this.is12h()) return this.hours();
    const h = this.hours() % 12;
    return h === 0 ? 12 : h;
  });

  protected readonly isPm = computed(() => this.hours() >= 12);

  /**
   * Every name this panel speaks, out of the catalog. There is no override input
   * because there is no public host to put one on — the panel is `@internal`, and
   * the picker around it already localizes its trigger and popup names, so the
   * hard-coded English here put two languages inside one popup.
   */
  protected readonly hoursLabel = wrReadI18nText('datePicker.hours', 'Hours');
  protected readonly minutesLabel = wrReadI18nText('datePicker.minutes', 'Minutes');
  protected readonly secondsLabel = wrReadI18nText('datePicker.seconds', 'Seconds');
  protected readonly incrementHoursLabel = wrReadI18nText('datePicker.incrementHours', 'Increment hours');
  protected readonly decrementHoursLabel = wrReadI18nText('datePicker.decrementHours', 'Decrement hours');
  protected readonly incrementMinutesLabel = wrReadI18nText('datePicker.incrementMinutes', 'Increment minutes');
  protected readonly decrementMinutesLabel = wrReadI18nText('datePicker.decrementMinutes', 'Decrement minutes');
  protected readonly incrementSecondsLabel = wrReadI18nText('datePicker.incrementSeconds', 'Increment seconds');
  protected readonly decrementSecondsLabel = wrReadI18nText('datePicker.decrementSeconds', 'Decrement seconds');
  protected readonly toggleAmPmLabel = wrReadI18nText('datePicker.toggleAmPm', 'Toggle AM / PM');

  private readonly amLabel = wrReadI18nText('datePicker.am', 'AM');
  private readonly pmLabel = wrReadI18nText('datePicker.pm', 'PM');

  protected readonly amPmLabel = computed(() => (this.isPm() ? this.pmLabel() : this.amLabel()));

  protected readonly hoursDisplay = computed(() => padLocale(this.displayHours(), this.locale));
  protected readonly minutesDisplay = computed(() => padLocale(this.minutes(), this.locale));
  protected readonly secondsDisplay = computed(() => padLocale(this.seconds(), this.locale));

  /** The time as the columns write it, without the meridiem. */
  private readonly timeText = computed(() => {
    const parts = [this.hoursDisplay(), this.minutesDisplay()];
    if (this.showSeconds()) parts.push(this.secondsDisplay());
    return parts.join(this.separator());
  });

  /** What a stepper press says. Empty again once the time changes by any other route. */
  protected readonly stepped = linkedSignal({ source: this.timeText, computation: () => '' });

  protected readonly classes = computed(() => {
    const parts: string[] = [];
    if (this.is12h()) parts.push('wr-time-picker--12h');
    if (this.showSeconds()) parts.push('wr-time-picker--with-seconds');
    if (this.effectiveDisabled()) parts.push('wr-time-picker--disabled');
    return parts.join(' ');
  });

  /** Last value we pushed via `emit()`, so the sync effect can skip the echo. */
  private lastEmitted: Date | null = null;

  // Typed-input handlers

  /** The box the running click is about to focus. */
  private entering: EventTarget | null = null;

  protected onMouseDown(event: MouseEvent): void {
    const box = event.target as HTMLElement;
    this.entering = (box.getRootNode() as Document).activeElement === box ? null : box;
  }

  /** A box is retyped whole: typed beside its two digits, the number only clamps. */
  protected selectAll(event: Event): void {
    (event.target as HTMLInputElement).select();
  }

  /**
   * The browser places a caret after `focus`, undoing its select, so the click that
   * entered the box selects again. A later click keeps the caret where it was put.
   */
  protected onClick(event: MouseEvent): void {
    if (event.target === this.entering) this.selectAll(event);
    this.entering = null;
  }

  protected onHoursInput(event: Event): void {
    const raw = (event.target as HTMLInputElement).value;
    // An emptied box is someone mid-retype, not a request for zero: `Number('')`
    // is 0, so committing here rewrote the field they had just cleared.
    if (!raw.trim()) return;
    const n = readNumber(raw, this.numerals());
    if (Number.isNaN(n)) return;
    let hours: number;
    if (this.is12h()) {
      // A 12-hour clock has no hour 0, so a zero is the first digit of 01–09, not a
      // request for 1: clamped and re-rendered as `01`, it put the next digit after
      // it, and `019` clamped to 12 — typing `09` set 12 AM.
      if (Math.trunc(n) === 0) return;
      const h12 = wrClamp(Math.trunc(n), 1, 12) % 12;
      hours = this.isPm() ? h12 + 12 : h12;
    } else {
      hours = wrClamp(Math.trunc(n), 0, 23);
    }
    const time = this.inHour(hours);
    if (time === null) return;
    this.moveTo(time);
    this.emit();
  }

  protected onMinutesInput(event: Event): void {
    const raw = (event.target as HTMLInputElement).value;
    // An emptied box is someone mid-retype, not a request for zero: `Number('')`
    // is 0, so committing here rewrote the field they had just cleared.
    if (!raw.trim()) return;
    const n = readNumber(raw, this.numerals());
    if (Number.isNaN(n)) return;
    const minutes = wrClamp(Math.trunc(n), 0, 59);
    if (!timeAllowed(this.hours() * 60 + minutes, this.bounds())) return;
    this.minutes.set(minutes);
    this.emit();
  }

  protected onSecondsInput(event: Event): void {
    const raw = (event.target as HTMLInputElement).value;
    // An emptied box is someone mid-retype, not a request for zero: `Number('')`
    // is 0, so committing here rewrote the field they had just cleared.
    if (!raw.trim()) return;
    const n = readNumber(raw, this.numerals());
    if (Number.isNaN(n) || !timeAllowed(this.time(), this.bounds())) return;
    this.seconds.set(wrClamp(Math.trunc(n), 0, 59));
    this.emit();
  }

  /**
   * Leaving a box puts its number back. A box held mid-retype — emptied, or left on
   * a 12-hour clock's lone `0` — commits nothing, and the `[value]` binding writes
   * only when the number changes, so the box kept that text over the time it holds.
   */
  protected onBlur(event: FocusEvent, shown: string): void {
    (event.target as HTMLInputElement).value = shown;
    this.touch.emit();
  }

  // Stepper handlers (▲ / ▼ buttons)

  protected stepHours(direction: 1 | -1): void {
    const time = this.hourStep(direction);
    if (!this.interactive() || time === null) return;
    const wasPm = this.isPm();
    this.moveTo(time);
    this.emit();
    // A meridiem that changed is read by its own live region.
    this.sayTime(this.is12h() && wasPm === this.isPm());
  }

  protected stepMinutes(direction: 1 | -1): void {
    const time = this.minuteStep(direction);
    if (!this.interactive() || time === null) return;
    this.moveTo(time);
    this.emit();
    this.sayTime(this.is12h());
  }

  protected stepSeconds(direction: 1 | -1): void {
    if (!this.interactive()) return;
    if (timeAllowed(this.time(), this.bounds())) {
      this.seconds.set(wrap(this.seconds() + direction * this.step(), 60));
    } else {
      const time = this.towardsBounds(direction);
      if (time === null) return;
      this.moveTo(time);
    }
    this.emit();
    this.sayTime(this.is12h());
  }

  protected toggleAmPm(): void {
    const time = this.meridiemStep();
    if (!this.interactive() || time === null) return;
    const clamped = time % 720 !== this.time() % 720;
    this.moveTo(time);
    this.emit();
    this.stepped.set('');
    // The meridiem is read by its own region; a time moved into the bounds is not.
    if (clamped) this.sayTime(false);
  }

  /** `'true'` on a button the bounds give nowhere to go, `null` otherwise. */
  protected blocked(unit: 'hours' | 'minutes' | 'seconds' | 'ampm', direction: 1 | -1): 'true' | null {
    const { min, max } = this.bounds();
    if (min === null && max === null) return null;
    const open =
      unit === 'hours'
        ? this.hourStep(direction) !== null
        : unit === 'ampm'
          ? this.meridiemStep() !== null
          : unit === 'minutes'
            ? this.minuteStep(direction) !== null
            : timeAllowed(this.time(), this.bounds()) || this.towardsBounds(direction) !== null;
    return open ? null : 'true';
  }

  private time(): number {
    return this.hours() * 60 + this.minutes();
  }

  private moveTo(time: number): void {
    this.hours.set(Math.floor(time / 60));
    this.minutes.set(time % 60);
  }

  /** The nearest allowed time in hour `hours`, keeping the minutes where the bounds let it. */
  private inHour(hours: number): number | null {
    return timeWithin(hours * 60 + this.minutes(), this.bounds(), hours * 60, hours * 60 + 59);
  }

  private hourStep(direction: 1 | -1): number | null {
    return this.inHour(wrap(this.hours() + direction, 24)) ?? this.towardsBounds(direction);
  }

  private minuteStep(direction: 1 | -1): number | null {
    const time = this.hours() * 60 + wrap(this.minutes() + direction * this.step(), 60);
    return timeAllowed(time, this.bounds()) ? time : this.towardsBounds(direction);
  }

  /** ±12 hours, moved into the bounds within the other half of the day. */
  private meridiemStep(): number | null {
    const hours = wrap(this.hours() + 12, 24);
    const from = hours < 12 ? 0 : 720;
    return timeWithin(hours * 60 + this.minutes(), this.bounds(), from, from + 719);
  }

  /** A time set outside the bounds by the app: a step towards them lands on the nearer one. */
  private towardsBounds(direction: 1 | -1): number | null {
    const bounds = this.bounds();
    const bound = direction === 1 ? bounds.min : bounds.max;
    if (bound === null || !timeAllowed(bound, bounds)) return null;
    return (direction === 1 ? this.time() < bound : this.time() > bound) ? bound : null;
  }

  private sayTime(withMeridiem: boolean): void {
    const text = withMeridiem ? `${this.timeText()} ${this.amPmLabel()}` : this.timeText();
    // A live region is silent about the text it already holds.
    this.stepped.set(this.stepped() === text ? `${text}\u00a0` : text);
  }

  // Emission

  private emit(): void {
    const next = this.adapter.setTime(this.basis(), this.hours(), this.minutes(), this.seconds());
    this.lastEmitted = next;
    this.value.set(next);
  }
}
