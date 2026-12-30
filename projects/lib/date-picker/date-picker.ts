/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { Directionality } from '@angular/cdk/bidi';
import { coerceBooleanProperty, coerceNumberProperty } from '@angular/cdk/coercion';
import { type OverlayRef, ScrollStrategyOptions } from '@angular/cdk/overlay';
import { ComponentPortal } from '@angular/cdk/portal';
import {
  Component,
  type ComponentRef,
  DestroyRef,
  ElementRef,
  EnvironmentInjector,
  Injector,
  type Signal,
  ViewEncapsulation,
  computed,
  contentChild,
  effect,
  inject,
  input,
  model,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import type { FormValueControl } from '@angular/forms/signals';

import { WrCalendar, WrCalendarDay } from 'ngwr/calendar';
import { WrDateAdapter, type WrDateFormat, wrFromDay, wrPeriodEnd, wrToDay } from 'ngwr/date';
import { wrReadI18nText, useI18nText } from 'ngwr/i18n';
import { WrInput, WrInputGroup, WrInputSuffix } from 'ngwr/input';
import { WR_OVERLAY, WrOutsideClick, wrFollowDirection, wrFollowSize } from 'ngwr/overlay';
import { wrToClassList, wrCheckStyles, type WrClassInput } from 'ngwr/utils';

import { clockFormat } from './internal/clock-format';
import { WrDateTimePanel } from './internal/date-time-panel';
import {
  WR_DATE_INPUT_FIELD_VIEW_PROVIDER,
  WrDateInputField,
  useDateInputRefusals,
  useFormParseErrors,
} from './internal/input-refusal';
import { usePickerText, wrPickerPeriod } from './internal/period-text';
import { tabLeavesPane } from './internal/tab-out';
import { type WrTimeBounds, dateWithin, parseTimeBound } from './internal/time-bounds';
import { WrTimePanel } from './internal/time-panel';
import { wrPickerAdapter, wrPickerPanelInjector } from './internal/zoned-adapter';
import type {
  WrDateInputError,
  WrDatePickerMode,
  WrDatePickerSize,
  WrDatePickerValue,
  WrDatePickerValueFormat,
} from './types';

let panelUid = 0;

/** How long a live region stays blank before a repeated refusal is written back. */
const SILENCE_MS = 100;

/** A `min` / `max` as the `Date` the calendar takes; a string that is no day is no bound. */
function toBound(value: Date | string | undefined): Date | undefined {
  return typeof value === 'string' ? (wrFromDay(value) ?? undefined) : value;
}

/**
 * Unified date / time / date-time picker. Same `<input>` + popover skeleton
 * for every mode — the overlay content swaps based on `[mode]`:
 *
 * - `'date'` (default) — popover renders a calendar. Picking a date closes
 *   the overlay.
 * - `'time'` — popover renders an `HH:MM[:SS]` stepper with optional AM/PM.
 *   Stays open while editing; close with outside-click or Escape.
 * - `'datetime'` — popover stacks calendar + time stepper. Picking a date
 *   does NOT close (the user typically wants to set the time next).
 * - `'month'`, `'quarter'`, `'year'`: popover renders that view of the
 *   calendar, and a pick closes it. The value is the first day of the period
 *   and the field shows the period: `March 2026`, `Q1 2026`, `2026`.
 * - `'week'`: popover renders the day grid, where hovering and picking take a
 *   whole week. The value is the week's first day and the field shows
 *   `Week 12, 2026`. A week starts on the adapter's first day of the week and
 *   week 1 holds 4 January, which with Monday first is the ISO week.
 *
 * In a period mode `min`, `max` and `dateFilter` refuse a period only when
 * they refuse every day in it, and the field reads back what it writes, so a
 * period can be typed. Its text is built from the adapter's month names and
 * year and arranged by the i18n catalog; `[format]`, when set, replaces it,
 * and the date typed in that format stands for the period it is in.
 *
 * A signal-forms native control: it implements `FormValueControl`, so
 * `[formField]` binds straight to its `value` model — no
 * `ControlValueAccessor` in between. `[(value)]` works standalone, and classic
 * `[(ngModel)]` / reactive forms keep working through Angular's bridge. Value
 * type is `Date | null` for every mode, unless {@link valueFormat} is `'day'`:
 * the model is then a `YYYY-MM-DD` string, and the class's type parameter is
 * that format, inferred from the `valueFormat` binding in a template.
 *
 * Parses the input on every keystroke and emits only a date it can read and the
 * calendar would accept. Anything else is REFUSED, never guessed: the bound value
 * stays where it was, and the text stays in the field so it can be corrected.
 * Enter and leaving the field turn a refusal visible — see {@link inputError}.
 * A committed date is re-formatted canonical on blur and on Enter. Format is
 * driven by {@link WrDateAdapter}: it
 * accepts both named keys (`'shortDate'`, `'mediumDateTime'`, …) and raw
 * token strings (`'dd.MM.yyyy'`, `'HH:mm'`). When `format` is left at the
 * default (`null`), the picker derives the right named key from `mode`:
 * `'date'` gives `'shortDate'`, `'time'` gives `'time'`, `'datetime'` gives
 * `'shortDateTime'` — with the suffixes {@link timeFormat} and
 * {@link showSeconds} ask for, so the field writes the clock the panel draws:
 * `timeFormat="24h"` with `showSeconds` gives `'time24hSeconds'`.
 *
 * @example
 * ```html
 * <!-- signal forms -->
 * <wr-date-picker [formField]="form.picked" format="dd.MM.yyyy" [min]="minDate" />
 *
 * <!-- standalone two-way binding, date only -->
 * <wr-date-picker [(value)]="picked" format="dd.MM.yyyy" [min]="minDate" />
 *
 * <!-- Time only -->
 * <wr-date-picker mode="time" [(value)]="picked" timeFormat="24h" />
 *
 * <!-- Date + time -->
 * <wr-date-picker mode="datetime" [(value)]="when" [showSeconds]="true" [step]="5" />
 *
 * <!-- A day string: `due` is a `signal<string | null>` holding '2026-03-01' -->
 * <wr-date-picker valueFormat="day" [(value)]="due" min="2026-01-01" />
 * ```
 *
 * @see https://ngwr.dev/reference/components/date-picker
 */
@Component({
  selector: 'wr-date-picker',
  templateUrl: './date-picker.html',
  encapsulation: ViewEncapsulation.None,
  host: { class: 'wr-date-picker', '[class]': 'classes()', '[attr.data-day]': 'dayAttr()' },
  imports: [WrInput, WrInputGroup, WrInputSuffix],
  providers: [WrDateInputField],
  viewProviders: [WR_DATE_INPUT_FIELD_VIEW_PROVIDER],
})
export class WrDatePicker<F extends WrDatePickerValueFormat = 'date'> implements Omit<
  FormValueControl<WrDatePickerValue<F> | null>,
  'min' | 'max'
> {
  /**
   * What the picker picks: `'date'`, `'time'`, `'datetime'`, or a period held
   * as its first day: `'week'`, `'month'`, `'quarter'`, `'year'`.
   * @default 'date'
   */
  readonly mode = input<WrDatePickerMode>('date');

  /**
   * Format used for both display and parsing. When `null` (default), the
   * format is derived from `mode` (`shortDate` / `time` / `shortDateTime`),
   * with the hour cycle of `timeFormat` and the seconds of `showSeconds`
   * (`time24hSeconds`, …). Pass a named key or raw token string to override.
   * A period mode writes the period when this is `null`, and with a format
   * (`MM.yyyy`) reads the typed date as the period it is in.
   */
  readonly format = input<WrDateFormat | (string & {}) | null>(null);

  /** Placeholder shown when the input is empty. */
  readonly placeholder = input<string>('');

  /**
   * What the `value` model holds. `'date'` is a `Date`. `'day'` is a
   * `YYYY-MM-DD` string, the browser-local day `wrToDay` from `ngwr/date`
   * writes, so a form posts what the picker holds. A string that is not a
   * valid day in that form reads as empty.
   *
   * It applies where the value is a day: `mode="date"` and the period modes,
   * which hold their first day. `time` and `datetime` hold an instant, which a
   * day string cannot carry: they ignore it, keep a `Date`, and warn in dev mode.
   *
   * Only the model changes. `dateFilter` is still called with a `Date`, and a
   * refusal still carries `Date`s in its payload.
   * @default 'date'
   */
  readonly valueFormat = input<F>('date' as F);

  // `undefined` rather than `null`: a bound `[formField]` writes the schema's
  // `MIN_DATE` / `MAX_DATE` here, and that is a `Date` or `undefined`. Both
  // null and undefined stay falsy for the bounds checks. The class leaves both
  // out of its `FormValueControl`: the contract types them as the value, and
  // these take a `Date` or a day string under either format.
  /**
   * Min selectable date (forwarded to the calendar): a `Date`, or a
   * `YYYY-MM-DD` string under any `valueFormat`. Ignored in `time` mode, and a
   * string that is not a valid day is no bound. A period mode refuses a period
   * that ends before it.
   */
  readonly min = input<Date | string | undefined>(undefined);

  /**
   * Max selectable date (forwarded to the calendar): a `Date`, or a
   * `YYYY-MM-DD` string under any `valueFormat`. Ignored in `time` mode, and a
   * string that is not a valid day is no bound. A period mode refuses a period
   * that starts after it.
   */
  readonly max = input<Date | string | undefined>(undefined);

  /**
   * Earliest time of day, `'HH:mm'` on a 24-hour clock, in `time` and
   * `datetime` mode, on every day alike and to the minute. Typed text before it
   * is refused (`minTime`), and the panel's steppers and boxes do not go there.
   * A value set by the app is shown as it is. Other strings are no bound. A
   * range over midnight (`22:00` to `06:00`) is not supported.
   */
  readonly minTime = input<string | null>(null);

  /**
   * Latest time of day, `'HH:mm'` on a 24-hour clock: the upper end of
   * {@link minTime}, refused as `maxTime`.
   */
  readonly maxTime = input<string | null>(null);

  /**
   * Predicate to disable specific dates (forwarded to the calendar). Ignored in
   * `time` mode. Called with a `Date` at local midnight under either `valueFormat`.
   */
  readonly dateFilter = input<((date: Date) => boolean) | null>(null);

  /**
   * Shows a Today button in the date panel: it commits today, if `min`, `max`
   * and `dateFilter` allow it, and closes the panel as a day click does. Date
   * mode only, with no period; the range picker has presets for this.
   *
   * @default false
   */
  readonly showToday = input(false, { transform: coerceBooleanProperty });

  /**
   * 12 / 24-hour clock, in the time panel and in the field, unless `format` is
   * set. `'auto'` follows the locale. Applies in `time` + `datetime` modes.
   * @default 'auto'
   */
  readonly timeFormat = input<'auto' | '12h' | '24h'>('auto');

  /**
   * Show seconds, in the time panel and in the field, unless `format` is set.
   * Applies in `time` + `datetime` modes. @default false
   */
  readonly showSeconds = input(false, { transform: coerceBooleanProperty });

  /** Minute / second step for the time panel. @default 1 */
  readonly step = input(1, { transform: (v: unknown): number => Math.max(1, coerceNumberProperty(v, 1)) });

  /**
   * Control size — forwarded to the field's `[size]`, and shares the
   * `--wr-control-*` contract. The panel keeps its size. @default 'md'
   */
  readonly size = input<WrDatePickerSize>('md');

  /** Stretch the field to fill its parent's width. The panel keeps its size. @default false */
  readonly block = input(false, { transform: coerceBooleanProperty });

  /** Pill-shaped corners on the field. The panel keeps its shape. @default false */
  readonly rounded = input(false, { transform: coerceBooleanProperty });

  /**
   * Show a clear (×) button once a date is picked. It is a pointer control: from the
   * keyboard, emptying the field clears the value. @default false
   */
  readonly clearable = input(false, { transform: coerceBooleanProperty });

  /** Clear (×) button aria-label. Falls back to `common.clear`. */
  readonly clearLabel = input<string | null>(null);

  protected readonly resolvedClear = useI18nText(this.clearLabel, 'common.clear', 'Clear');

  /**
   * Disable interaction. Bound automatically from the field's disabled state
   * when used with `[formField]`.
   *
   * @default false
   */
  readonly disabled = input(false, { transform: coerceBooleanProperty });

  /**
   * Whether a date can be typed. `false` sets `inputmode="none"`, so a phone
   * keeps its keyboard down, and refuses typed, pasted and cut text; picking
   * from the panel stays. Backspace and Delete then clear the value, and only with
   * {@link clearable}. The time boxes inside the panel still take typing.
   *
   * @default true
   */
  readonly typeable = input(true, { transform: coerceBooleanProperty });

  /** Read-only — input not typeable, but the trigger icon still opens the overlay. @default false */
  readonly readonly = input(false, { transform: coerceBooleanProperty });

  private readonly dayTemplate = contentChild(WrCalendarDay);

  private readonly dayAdapter = inject<WrDateAdapter<Date>>(WrDateAdapter);
  private readonly environment = inject(EnvironmentInjector);

  private get adapter(): WrDateAdapter<Date> {
    // A period, like a day, has no zone: only a mode with a clock reads an instant.
    const mode = this.mode();
    return wrPickerAdapter(this.dayAdapter, mode === 'time' || mode === 'datetime');
  }

  private readonly overlay = inject(WR_OVERLAY);
  private readonly outsideClick = inject(WrOutsideClick);
  private readonly scrollStrategies = inject(ScrollStrategyOptions);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  /**
   * Ambient reading direction, for the open panel alone — nothing in this
   * component reads it directly. Optional so a bare `TestBed` needs no
   * provider; `Directionality` is root-provided anyway, and a missing one
   * simply reads as `ltr`.
   */
  private readonly dir = inject(Directionality, { optional: true });
  protected readonly inputEl = viewChild.required<ElementRef<HTMLInputElement>>('input');
  protected readonly triggerEl = viewChild<ElementRef<HTMLButtonElement>>('trigger');

  /**
   * The picked value: a `Date`, or a `YYYY-MM-DD` string with
   * `valueFormat="day"`. Bound by `[formField]`, or two-way via `[(value)]`.
   */
  readonly value = model<WrDatePickerValue<F> | null>(null);

  /** Whether the model holds a day string: `valueFormat="day"` in a mode whose value is a day. */
  private readonly holdsDay = computed(() => {
    const mode = this.mode();
    return this.valueFormat() === 'day' && mode !== 'time' && mode !== 'datetime';
  });

  /** The model as the `Date` the field and the panels work on. */
  private readonly date = computed<Date | null>(() => this.toDate(this.value()));

  private readonly minDate = computed(() => toBound(this.min()));
  private readonly maxDate = computed(() => toBound(this.max()));
  private readonly timeBounds = computed<WrTimeBounds>(() => ({
    min: parseTimeBound(this.minTime()),
    max: parseTimeBound(this.maxTime()),
  }));

  /**
   * The held day on the host as `data-day`, for a test or a stylesheet: empty
   * while there is no value, absent when the model is a `Date`.
   */
  protected readonly dayAttr = computed(() => {
    if (!this.holdsDay()) return null;
    const date = this.date();
    return date ? wrToDay(date) : '';
  });

  /** Emitted on blur so a bound field can mark itself touched. */
  readonly touch = output<void>();

  /** Fires after the popup opens. */
  readonly opened = output<void>();

  /** Fires after the popup closes. */
  readonly closed = output<void>();

  /** Text currently in the input (may be partial / invalid mid-type). */
  protected readonly text = signal<string>('');

  protected readonly hasValue = computed(() => this.date() != null);

  /** Whether the popover is currently open. */
  protected readonly overlayOpen = signal(false);

  /** Whether the popup is open. Read-only: `open()` and `close()` change it. */
  readonly isOpen = this.overlayOpen.asReadonly();

  /**
   * Where focus came from, captured as an explicit argument at open time —
   * never read off `document.activeElement`, which by then may already be the
   * pane. Every close path that took focus INTO the panel hands it back here.
   */
  private openedFrom: HTMLElement | null = null;

  /** Whether the panel this open cycle should take focus. */
  private autoFocusPanel = false;

  /**
   * Resolved format — falls back to a mode-appropriate default. Only named keys:
   * `shortTime` was once returned here, is not a member of WrDateFormat, and so
   * fell through to being read as a raw token pattern. One backed by date-fns
   * threw on the unescaped letters; the native adapter degraded silently.
   */
  protected readonly resolvedFormat = computed<string>(() => {
    const explicit = this.format();
    if (explicit) return explicit;
    const m = this.mode();
    if (m !== 'time' && m !== 'datetime') return 'shortDate';
    return clockFormat(m === 'datetime' ? 'shortDateTime' : 'time', this.timeFormat(), this.showSeconds());
  });

  protected readonly isTime = computed(() => this.mode() === 'time');
  protected readonly isDateTime = computed(() => this.mode() === 'datetime');

  /** The period a period mode names, `null` in the day and time modes. */
  private readonly period = computed(() => wrPickerPeriod(this.mode()));

  // Signals, not plain strings: these used to be read once at injection time,
  // which is before any loader-backed catalog exists — so the trigger announced
  // "Open calendar" while `fieldLabel` below, off the SAME key, announced the
  // Russian one. A runtime `i18n.use()` moved the field's name and not the
  // trigger's, which made the split permanent rather than a startup race.
  private readonly labelDate = wrReadI18nText('datePicker.open', 'Open calendar');
  private readonly labelTime = wrReadI18nText('datePicker.openTime', 'Open time picker');
  private readonly labelDateTime = wrReadI18nText('datePicker.openDateTime', 'Open date and time picker');

  private readonly panelLabelDate = wrReadI18nText('datePicker.panel', 'Choose date');
  private readonly panelLabelTime = wrReadI18nText('datePicker.panelTime', 'Choose time');
  private readonly panelLabelDateTime = wrReadI18nText('datePicker.panelDateTime', 'Choose date and time');

  /**
   * Accessible name of the text field. Falls back to the placeholder, then to
   * the same catalog string the calendar button uses — the field is a
   * `role="combobox"`, and with an empty placeholder it had no name at all.
   */
  readonly ariaLabel = input<string | null>(null);

  private readonly fieldLabel = useI18nText(this.ariaLabel, 'datePicker.open', 'Open calendar');
  protected readonly resolvedAriaLabel = computed(() => {
    // Not `??`: an empty placeholder must fall through to the catalog string.
    const explicit = this.ariaLabel();
    if (explicit) return explicit;
    const placeholder = this.placeholder();
    return placeholder ? placeholder : this.fieldLabel();
  });

  protected readonly triggerLabel = computed(() => {
    const m = this.mode();
    if (m === 'time') return this.labelTime();
    if (m === 'datetime') return this.labelDateTime();
    return this.labelDate();
  });

  /**
   * Accessible name of the popup. The trigger advertises
   * `aria-haspopup="dialog"`, so the panel is a `role="dialog"` — and an unnamed
   * dialog announces as a bare "dialog". Defaults to the catalog's
   * `datePicker.panel*` string for the current `mode`.
   */
  readonly panelAriaLabel = input<string | null>(null);

  /**
   * Move focus into the panel when a pointer press on the calendar button
   * opens it. Off by default: the press leaves focus on the button, and the
   * keyboard is what moves in, by Enter or Space on the button, `Alt+ArrowDown`
   * in the field, or `ArrowDown` once the panel is open. Closing hands focus
   * back to where it came from whenever it was inside.
   * @default false
   */
  readonly autoFocus = input(false, { transform: coerceBooleanProperty });

  /**
   * Extra CSS classes for the calendar panel's overlay pane.
   *
   * The pane is appended to the overlay container, not to this component, so
   * nothing in the consumer's own template encloses it and no descendant rule
   * written around the trigger can reach it. This input is the only per-instance
   * handle on it. A space-separated string works as well as an array.
   */
  readonly panelClass = input<WrClassInput>(null);

  /** Popup id — what the trigger's `aria-controls` points at while open. */
  protected readonly panelId = `wr-date-picker-panel-${++panelUid}`;

  protected readonly resolvedPanelLabel = computed(() => {
    const explicit = this.panelAriaLabel();
    if (explicit) return explicit;
    const m = this.mode();
    if (m === 'time') return this.panelLabelTime();
    if (m === 'datetime') return this.panelLabelDateTime();
    return this.panelLabelDate();
  });

  private readonly refusals = useDateInputRefusals(() => this.adapter);

  /** What the field writes and reads: the adapter's format, or the period in a period mode. */
  private readonly fieldText = usePickerText({
    adapter: () => this.adapter,
    period: () => this.period(),
    explicit: () => this.format(),
    format: () => this.resolvedFormat(),
    refusals: this.refusals,
  });
  private readonly reportToForm = useFormParseErrors(this.value, () => this.onFormReset());
  private readonly inputField = inject(WrDateInputField);

  /**
   * Why the text in the field was not committed — `null` while the text is the value.
   * Raised on the keystroke that makes the text unusable, and reported to a bound form
   * from that keystroke on.
   */
  private readonly refusal = signal<WrDateInputError | null>(null);

  /**
   * Whether the refusal is on show. A refusal is raised on the keystroke but shown
   * only once the user has finished — on Enter, or on leaving the field — because
   * every date is unreadable for most of the time it takes to type one, and a field
   * that turned red on the first digit would be telling the user off for typing.
   * Once shown it follows the text live, so a correction clears it immediately.
   *
   * Leaving counts wherever focus goes, including by way of the open panel: moving
   * into the panel waits, since a pick there replaces the text, but focus that leaves
   * the panel for anything other than the field — or a panel that closes without a
   * pick and without handing focus back to the field — has left too.
   */
  private readonly revealed = signal(false);

  /**
   * Why the text in the field is not the bound value, once the picker is showing it —
   * `null` while the text is the value, and `null` while the user is still typing.
   *
   * A refusal is raised on the keystroke that makes the text unreadable (`dateFormat`),
   * out of `min` / `max` (`minDate` / `maxDate`) or rejected by `dateFilter`, and goes
   * on show on Enter or when the user leaves the field — the same moment the border
   * turns and the reason is announced, so a message rendered from this signal never
   * disagrees with them. Once on show it follows the text, and it clears the moment the
   * text becomes a date the picker commits, is emptied, or is replaced by a pick from
   * the panel, a value written from outside, or a form reset. The value itself is never
   * touched by a refusal.
   *
   * A bound form does NOT wait: `[formField]`, `[formControl]`, `formControlName` and
   * `[(ngModel)]` see the refusal as a parse error from the keystroke, so the form is
   * invalid the whole time the field holds text it could not use, and
   * `<wr-form-field>` shows `message` by its own rule — once the control is touched or
   * dirty. Read this through a template reference when the picker is bound with
   * `[(value)]` alone and the reason should be on screen.
   *
   * `message` comes from `validation.<kind>` in the app's i18n catalog and is absent
   * without one — ngwr ships no error texts — so a template either relies on that
   * catalog or words the refusal by its `kind`.
   *
   * @example
   * ```html
   * <wr-date-picker #due [(value)]="due" format="dd.MM.yyyy" />
   * @if (due.inputError(); as error) {
   *   <small>{{ error.message ?? 'Type a date like 31.12.2026.' }}</small>
   * }
   * ```
   */
  readonly inputError: Signal<WrDateInputError | null> = computed(() => (this.revealed() ? this.refusal() : null));

  /**
   * Blanked briefly so Enter on an unchanged refusal is announced again. A live region
   * does not repeat text it already holds, and blanking it for one render is not
   * enough: both changes land in the same task, and the accessibility tree sees
   * only the end state. The gap is a timer for that reason — the CDK's
   * `LiveAnnouncer` clears its region the same way.
   */
  private readonly silenced = signal(false);
  private silenceTimer: ReturnType<typeof setTimeout> | undefined;

  protected readonly statusId = this.inputField.statusId;

  /**
   * What the picker's own live region says: the refusal on show, unless a surrounding
   * `<wr-form-field>` is already rendering a message for it — that message is a
   * `role="alert"`, and a second voice would repeat it. Nothing when the app's
   * catalog has no sentence for the refusal: an empty region is better than a key.
   */
  protected readonly announcement = computed(() => {
    const shown = this.inputError();
    if (!shown || this.silenced() || this.inputField.saysAlready(shown)) return '';
    return shown.message ?? '';
  });

  /**
   * `aria-invalid` and `aria-describedby` for the text input, bound only with NO
   * field around the picker. Inside one, `wrInput` writes both from the field — see
   * `WrDateInputField` for why the picker feeds them through it rather than binding
   * a second writer beside it.
   */
  protected readonly ownAriaInvalid = computed<'true' | null>(() =>
    !this.inputField.outer && this.inputError() ? 'true' : null
  );
  protected readonly ownDescribedBy = computed(() =>
    !this.inputField.outer && this.announcement() ? this.statusId : null
  );

  /**
   * The surrounding field's own label, when it renders one — `null` otherwise,
   * and `null` when `[ariaLabel]` was set deliberately.
   *
   * `aria-label` outranks a `<label for>` in the accname order, so without this
   * a picker inside `<wr-form-field label="Delivery date">` announced its
   * PLACEHOLDER, or the generic `datePicker.open` default, which on the TEXT
   * INPUT reads as "Open calendar" — the name of the button beside it. Nothing
   * catches that: the input has a name, so axe is satisfied, and it fails WCAG
   * 2.5.3, where the visible label has to be IN the accessible name.
   *
   * Read through `inputField.outer` rather than through a second
   * `useFormFieldAria()`, for the same reason `ownAriaInvalid` is: the picker
   * feeds the field through `WrDateInputField` and must not bind a second
   * writer beside it.
   */
  protected readonly labelledBy = computed(() =>
    this.ariaLabel() ? null : (this.inputField.outer?.labelId?.() ?? null)
  );

  /** `null` once `aria-labelledby` is carrying the name — see {@link labelledBy}. */
  protected readonly nameLabel = computed(() => (this.labelledBy() ? null : this.resolvedAriaLabel()));

  protected readonly classes = computed(() => {
    const parts = [`wr-date-picker--${this.mode()}`];
    const size = this.size();
    if (size !== 'md') parts.push(`wr-date-picker--${size}`);
    if (this.rounded()) parts.push('wr-date-picker--rounded');
    if (this.block()) parts.push('wr-date-picker--block');
    if (this.disabled()) parts.push('wr-date-picker--disabled');
    if (this.inputError()) parts.push('wr-date-picker--invalid');
    return parts.join(' ');
  });

  private overlayRef: OverlayRef | null = null;

  /** Live calendar ref while the date popover is open — lets the panel track
   * the typed value in real time (not just on reopen). */
  private readonly dateRef = signal<ComponentRef<WrCalendar> | null>(null);
  private readonly timeRef = signal<ComponentRef<WrTimePanel> | null>(null);
  private readonly dateTimeRef = signal<ComponentRef<WrDateTimePanel> | null>(null);

  /** The last value an open panel handed us, so the live push never echoes it back. */
  private lastFromPanel: Date | null = null;

  /** Last value we pushed into the model ourselves — lets the sync effect
   * skip the echo of our own edits (so a live keystroke's raw text is never
   * reformatted mid-type). */
  private lastValue: Date | string | null = null;

  /** The format the sync effect last rendered with. Paired with `lastValue`
   * because the echo guard has to answer "is the display still current", and a
   * `[format]` / `[mode]` change makes it stale with the value untouched. */
  private lastFormat: string | null = null;

  /** The adapter's `displayKey()` the text was last written under. */
  private lastKey: string | null = null;

  constructor() {
    // The pane is named at open by hand, so a language switched since is carried over.
    effect(() => {
      const label = this.resolvedPanelLabel();
      if (this.overlayOpen()) this.overlayRef?.overlayElement.setAttribute('aria-label', label);
    });

    if (typeof ngDevMode === 'undefined' || ngDevMode) wrCheckStyles('date-picker');
    if (typeof ngDevMode === 'undefined' || ngDevMode) {
      effect(() => {
        const mode = this.mode();
        if (this.valueFormat() !== 'day' || (mode !== 'time' && mode !== 'datetime')) return;
        // eslint-disable-next-line no-console -- dev-mode validation
        console.warn(
          `[NGWR] <wr-date-picker mode="${mode}"> ignores valueFormat="day": a day string cannot hold a time, ` +
            'so the value stays a Date. Drop valueFormat, or use mode="date" or a period mode.'
        );
      });
    }
    this.destroyRef.onDestroy(() => {
      this.dispose();
      clearTimeout(this.silenceTimer);
    });

    // Mirror external writes to `value` (from `[formField]`, `[(value)]`, or a
    // classic-forms bridge) into the display text — this is the old
    // `writeValue` body. The echo of our own edits is skipped, and a
    // null/undefined write is tolerated (it clears the text, exactly as the old
    // `writeValue(Date | null)` did).
    //
    // The FORMAT is read outside `untracked()` on purpose. It used to be read
    // inside, so the effect depended on `value()` alone and a `[format]` or
    // `[mode]` change left the old rendering on screen — while `onInput` /
    // `onBlur` had already switched to parsing against the NEW format, so an
    // edit to the stale text failed to parse and was silently discarded on
    // blur. Folding the format into the echo guard keeps the mid-type
    // protection (a keystroke changes the value, never the format) and still
    // re-renders when the format itself moves.
    effect(() => {
      const raw = this.value();
      const v = this.date();
      const fmt = this.resolvedFormat();
      // Read here to be tracked: the same value prints differently once the
      // display zone, the locale or, in a period mode, the catalog moves.
      const key = this.fieldText.key();
      untracked(() => {
        // Our own commits hand `value` the very object `commitValue` remembered, so a
        // DIFFERENT object holding the same date came from outside — a reset to a fresh
        // copy of the day, say. That is no reason to re-render text the user is
        // typing, but it does replace text the picker refused.
        const outside = raw !== this.lastValue;
        const echo = this.sameValue(raw, this.lastValue) && fmt === this.lastFormat && key === this.lastKey;
        this.lastValue = raw;
        this.lastFormat = fmt;
        this.lastKey = key;
        if (echo && !(outside && this.refusal())) return;
        this.text.set(v && this.adapter.isValid(v) ? this.fieldText.show(v) : '');
        // The text the refusal was about is gone — replaced by a value written from
        // outside, or re-rendered in a new format.
        this.refuse(null);
      });
    });

    // By the day they name, not by identity: `[min]="today()"` is a new `Date` each pass.
    const minTime = computed(() => this.minDate()?.getTime());
    const maxTime = computed(() => this.maxDate()?.getTime());
    effect(() => {
      minTime();
      maxTime();
      this.dateFilter();
      this.timeBounds();
      untracked(() => this.rereadRefused());
    });

    // A panel that is up when `disabled` arrives has to go. `readonly` is
    // deliberately NOT here — this component's contract is that the calendar
    // stays browsable while read-only, and only the write is refused (see
    // `commitValue`). `disabled` is the other flag and means the opposite:
    // `toggleOverlay` and `openOnInput` both refuse to open under it, so a
    // popup left standing is a way in that the component says it does not have.
    effect(() => {
      if (!this.disabled()) return;
      untracked(() => {
        if (this.overlayRef) this.closeOverlay();
      });
    });

    // The input's field (see `WrDateInputField`) marks it invalid for the refusal on show.
    this.inputField.describe(this.inputError);

    // While the calendar popover is open, push every valid typed value into it
    // so the displayed month follows the input live (the calendar snaps its
    // own viewDate to the bound `date`).
    effect(() => {
      const ref = this.dateRef();
      if (ref) ref.setInput('date', this.date());
    });

    // …and the constraints with it. Pushing these only at attach time meant a
    // `[min]` (or `[max]`, or the filter) that changed while the popover was open
    // kept the stale constraint until the next reopen — `wr-date-range-picker`
    // carries the same effect under a comment saying exactly that.
    effect(() => {
      const ref = this.dateRef();
      if (!ref) return;
      ref.setInput('min', this.minDate());
      ref.setInput('max', this.maxDate());
      ref.setInput('dateFilter', this.dateFilter());
      ref.setInput('granularity', this.period() ?? 'day');
      ref.setInput('showToday', this.showToday());
      ref.setInput('readonly', this.readonly());
      ref.instance.forwardedDay.set(this.dayTemplate()?.template ?? null);
    });

    effect(() => {
      const ref = this.timeRef();
      if (!ref) return;
      ref.setInput('format', this.timeFormat());
      ref.setInput('showSeconds', this.showSeconds());
      ref.setInput('step', this.step());
      // A readonly picker refuses the write wherever it comes from, so the panel's own
      // steppers and boxes refuse it too rather than moving digits the model never takes.
      ref.setInput('readonly', this.readonly());
      const bounds = this.timeBounds();
      ref.setInput('minTime', bounds.min);
      ref.setInput('maxTime', bounds.max);
      // An emptied picker is pushed whatever the panel last gave: it may never have given one.
      const value = this.date();
      if (!value || value !== this.lastFromPanel) ref.setInput('value', value ?? this.startOfPanel(bounds));
    });

    // The datetime panel had no live sync at all: a date typed into the field
    // while it was open never reached it, so the next stepper click emitted the
    // panel's own stale value and silently undid the typing.
    effect(() => {
      const ref = this.dateTimeRef();
      if (!ref) return;
      const value = this.date();
      if (value !== this.lastFromPanel) ref.setInput('value', value);
      ref.setInput('min', this.minDate());
      ref.setInput('max', this.maxDate());
      ref.setInput('dateFilter', this.dateFilter());
      ref.setInput('timeBounds', this.timeBounds());
      ref.setInput('timeFormat', this.timeFormat());
      ref.setInput('showSeconds', this.showSeconds());
      ref.setInput('step', this.step());
      ref.setInput('readonly', this.readonly());
      ref.setInput('dayTemplate', this.dayTemplate()?.template ?? null);
    });
  }

  // Template handlers

  protected onInput(event: Event): void {
    const field = event.target as HTMLInputElement;
    // What `beforeinput` cannot cancel, a composition above all, is put back.
    if (!this.typeable()) field.value = this.text();
    else this.read(field.value);
  }

  /** Cancelled before it is drawn, so refused text never shows. */
  protected onBeforeInput(event: Event): void {
    if (!this.typeable()) event.preventDefault();
  }

  /** Text refused under the old bounds may be a date the new ones accept. */
  private rereadRefused(): void {
    if (!this.refusal() || this.disabled() || this.readonly()) return;
    this.read(this.text());
    // Nobody is typing there, so what is now the value is written canonical.
    if (!this.refusal() && document.activeElement !== this.inputEl().nativeElement) this.settleText();
  }

  private read(raw: string): void {
    this.text.set(raw);
    if (!raw) {
      this.commitValue(null);
      this.refuse(null);
      return;
    }
    const parsed = this.fieldText.read(raw);
    // A day string holds years 0 to 9999 only: a date it cannot write is as
    // unreadable as text that is no date, and leaves the value alone.
    if (!parsed || (this.holdsDay() && !wrToDay(parsed))) {
      this.refuse(this.fieldText.unreadable());
      return;
    }
    const outOfBounds = this.outOfBounds(parsed);
    if (outOfBounds) {
      this.refuse(outOfBounds);
      return;
    }
    this.commitValue(this.withKeptDate(parsed));
    this.refuse(null);
  }

  /** The clear (×) button — the same commit an emptied field makes. */
  protected clear(event: Event): void {
    event.stopPropagation();
    if (this.disabled() || this.readonly()) return;
    this.text.set('');
    this.commitValue(null);
    this.refuse(null);
    this.inputEl().nativeElement.focus();
    this.touch.emit();
  }

  /**
   * In `time` mode the typed string carries no date, so the adapter fills one in — and
   * the date already in the model is the better answer than whatever default it picks.
   * The time PANEL has always worked this way (it keeps a `basis` date across edits);
   * the text field silently moved the value to another day.
   */
  private withKeptDate(parsed: Date): Date {
    if (this.mode() !== 'time') return parsed;
    const current = this.date();
    if (!current || !this.adapter.isValid(current)) return parsed;
    return this.adapter.setTime(
      current,
      this.adapter.getHours(parsed),
      this.adapter.getMinutes(parsed),
      this.adapter.getSeconds(parsed)
    );
  }

  protected onBlur(event: FocusEvent): void {
    this.touch.emit();

    // A refused entry STAYS. Blur used to overwrite it with the last committed date,
    // which is how a refusal became invisible: `07.09.1994` typed into a field bounded
    // to 2026 simply turned back into the old date the moment the user moved on, with
    // nothing to say it had been refused or why. The text is what they have to
    // correct, and the value underneath was never changed. Focus moving INTO the open
    // panel is not leaving — a day click there is about to replace the text anyway;
    // `onPaneFocusOut` and `closeOverlay` decide when that visit ends.
    if (this.refusal()) {
      const next = event.relatedTarget as Node | null;
      if (!next || !this.overlayRef?.overlayElement.contains(next)) this.reveal();
      return;
    }

    // Reformat to canonical on blur (cleans up `1/5/25` → `1/5/2025`).
    this.settleText();
  }

  /**
   * Enter is "this is the date". A date the picker committed is re-formatted
   * canonical and the panel closes; text it refused turns invalid on the spot —
   * border, `aria-invalid`, the reason announced — and emits `touch`, which is what
   * makes a surrounding `<wr-form-field>` show its message. The panel closes in both
   * cases: it opens directly below the field, which is exactly where that message
   * renders.
   *
   * Never `preventDefault`: Enter inside a `<form>` still submits it, and a form
   * bound to this picker is invalid while the refusal stands.
   */
  private onEnter(): void {
    // Read before closing: a close can put the refusal on show itself.
    const wasShown = this.revealed();
    if (this.overlayRef) this.closeOverlay();
    const refusal = this.refusal();
    if (!refusal) {
      this.settleText();
      return;
    }
    this.touch.emit();
    if (wasShown) {
      // Already on show, so the live region already holds this sentence — and a live
      // region does not repeat text it already has. Blank it briefly so a second
      // Enter is answered rather than met with silence.
      this.silenced.set(true);
      clearTimeout(this.silenceTimer);
      this.silenceTimer = setTimeout(() => this.silenced.set(false), SILENCE_MS);
    }
    this.revealed.set(true);
  }

  /** Show the committed value canonically, or commit an emptied field as `null`. */
  private settleText(): void {
    const v = this.date();
    if (v && this.adapter.isValid(v)) {
      this.text.set(this.fieldText.show(v));
    } else if (!this.text()) {
      this.commitValue(null);
    }
  }

  /**
   * Record why the current text was not committed, or that it was. Clearing a
   * refusal also takes it off show, so the next one waits for Enter or blur again.
   */
  private refuse(next: WrDateInputError | null): void {
    this.refusal.set(next);
    if (!next) this.revealed.set(false);
    this.reportToForm(next ? [next] : []);
  }

  /** Put a standing refusal on show — the user has left the field. */
  private reveal(): void {
    if (this.refusal()) this.revealed.set(true);
  }

  /**
   * The bound form was reset while the model stayed where it was — Angular has thrown
   * the parse error away, so the text it was about goes too, and the field shows the
   * value again. (A reset that MOVES the model reaches the text through the sync
   * effect instead, like any other outside write.)
   */
  private onFormReset(): void {
    if (!this.refusal()) return;
    const v = this.date();
    this.text.set(v && this.adapter.isValid(v) ? this.fieldText.show(v) : '');
    this.refuse(null);
  }

  /**
   * Focus leaving the open panel. Moving within it, or back to the text field, is
   * still the same visit; anywhere else — the page, the trigger, the next control — is
   * leaving, so a refusal that waited while focus went into the panel shows now.
   */
  private readonly onPaneFocusOut = (event: FocusEvent): void => {
    const next = event.relatedTarget as Node | null;
    if (next && (this.overlayRef?.overlayElement.contains(next) || next === this.inputEl().nativeElement)) return;
    this.reveal();
  };

  /**
   * Focus the text field — what Signal Forms calls to focus this control. The
   * calendar stays shut: focus alone has never opened it, only a click on the
   * field, the trigger, or Alt+ArrowDown.
   */
  focus(options?: FocusOptions): void {
    this.inputEl().nativeElement.focus(options);
  }

  /** Called by the input's click — opens the overlay if it isn't open already. */
  protected openOnInput(): void {
    if (this.disabled() || this.overlayRef) return;
    // Deliberately WITHOUT focus: this click placed a caret in the text field,
    // and yanking focus into the grid would throw away what the user just did.
    // `Alt+ArrowDown` / `ArrowDown` are the keyboard way in — see onFieldKey.
    this.openOverlay(this.inputEl().nativeElement, false);
  }

  protected toggleOverlay(event: MouseEvent): void {
    if (this.disabled()) return;
    if (this.overlayRef) {
      // Focus is already on the trigger — nothing to restore.
      this.closeOverlay();
    } else {
      // A click with no pointer behind it (`detail` 0) is Enter or Space on the
      // button: the keyboard asked for the panel, so it goes in. A pointer press
      // moves nothing unless `autoFocus` says so.
      this.openOverlay(this.triggerEl()?.nativeElement ?? null, event.detail === 0 || this.autoFocus());
    }
  }

  /**
   * The keyboard route into the panel, per the APG date-picker pattern.
   *
   * `Alt+ArrowDown` opens and takes focus; a bare arrow moves focus in when the
   * panel is ALREADY open, which is how someone who opened it by clicking the
   * field gets to the grid. Every other key — characters, Backspace, the
   * horizontal arrows, Home / End — is left to the field untouched, so typing a
   * date keeps working exactly as before.
   */
  protected onFieldKey(event: KeyboardEvent): void {
    if (this.disabled()) return;

    if (!this.typeable() && (event.key === 'Backspace' || event.key === 'Delete')) {
      event.preventDefault();
      if (this.clearable() && !this.readonly()) this.read('');
      return;
    }

    if (event.key === 'Enter') {
      this.onEnter();
      return;
    }

    const vertical = event.key === 'ArrowDown' || event.key === 'ArrowUp';
    if (!vertical) return;

    if (event.altKey && event.key === 'ArrowDown' && !this.overlayRef) {
      event.preventDefault();
      this.openOverlay(this.inputEl().nativeElement, true);
      return;
    }

    if (this.overlayRef) {
      event.preventDefault();
      this.focusPanel();
    }
  }

  /** `ArrowDown` on the calendar button moves into the panel a pointer press opened. */
  protected onTriggerArrow(event: Event): void {
    if (!this.overlayRef) return;
    event.preventDefault();
    this.focusPanel();
  }

  /**
   * Move focus into an already-mounted panel. A plain query is right HERE and
   * wrong at mount time: the panel has settled, so there is no deferral to get
   * wrong — and it keeps `autoFocus` as the single piece of panel API.
   */
  private focusPanel(): void {
    const pane = this.overlayRef?.overlayElement;
    const target =
      pane?.querySelector<HTMLElement>('.wr-calendar__day--focused:not([disabled])') ??
      pane?.querySelector<HTMLElement>('.wr-calendar__chip[tabindex="0"]') ??
      pane?.querySelector<HTMLElement>('.wr-time-picker__input');
    target?.focus({ focusVisible: true });
  }

  /** Hand focus back to whatever opened the panel, if it is still on the page. */
  private restoreFocus(): void {
    const target = this.openedFrom?.isConnected ? this.openedFrom : this.inputEl().nativeElement;
    target?.focus();
  }

  /**
   * Open the popup, as a click on the field does: focus stays where it is.
   * Refused while disabled; a read-only picker still opens, as its field and trigger do.
   */
  open(): void {
    if (this.disabled() || this.overlayRef) return;
    this.openOverlay(this.inputEl().nativeElement, false);
  }

  /** Close the popup. */
  close(): void {
    if (this.overlayRef) this.closeOverlay();
  }

  // Overlay

  private openOverlay(openedFrom: HTMLElement | null = null, autoFocus = false): void {
    if (this.overlayRef) return;
    this.openedFrom = openedFrom;
    this.autoFocusPanel = autoFocus;

    const positionStrategy = this.overlay
      .position()
      .flexibleConnectedTo(this.host)
      .withPositions([
        { originX: 'start', originY: 'bottom', overlayX: 'start', overlayY: 'top', offsetY: 4 },
        { originX: 'start', originY: 'top', overlayX: 'start', overlayY: 'bottom', offsetY: -4 },
        { originX: 'end', originY: 'bottom', overlayX: 'end', overlayY: 'top', offsetY: 4 },
        { originX: 'end', originY: 'top', overlayX: 'end', overlayY: 'bottom', offsetY: -4 },
      ])
      .withViewportMargin(8)
      .withPush(false);

    this.overlayRef = this.overlay.create({
      positionStrategy,
      scrollStrategy: this.scrollStrategies.reposition(),
      panelClass: wrToClassList('wr-date-picker-overlay', this.panelClass()),
    });

    // Two of the four fallbacks anchor on `end`, and the CDK resolves start /
    // end against the direction it captured when this ref was created. The
    // `wr-calendar` inside the pane reads `Directionality` live, so a flip
    // while the panel was open split the grid's key handling from the box it
    // was drawn in — the same split the docs site's own switch shows off.
    wrFollowDirection(this.overlayRef, this.dir, this.injector);

    // The trigger promises `aria-haspopup="dialog"`; the pane is the element it
    // points at, so the role, the name and the id all belong here. Non-modal on
    // purpose — focus is not trapped, and the panel closes on outside click or
    // Escape.
    const pane = this.overlayRef.overlayElement;
    pane.id = this.panelId;
    pane.setAttribute('role', 'dialog');
    pane.setAttribute('aria-modal', 'false');
    pane.setAttribute('aria-label', this.resolvedPanelLabel());
    pane.addEventListener('focusout', this.onPaneFocusOut);

    this.overlayOpen.set(true);

    // Dispatch by mode — pick the panel + wire its emissions.
    const m = this.mode();
    if (m === 'time') this.attachTime();
    else if (m === 'datetime') this.attachDateTime();
    else this.attachDate();
    wrFollowSize(this.overlayRef);

    this.outsideClick
      .outsidePointerEvents(this.overlayRef)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(event => {
        if (this.host.nativeElement.contains(event.target as Node)) return;
        this.closeOverlay();
      });

    this.overlayRef
      .keydownEvents()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(event => {
        if (event.key === 'Escape') {
          event.preventDefault();
          // Focus is `closeOverlay()`'s business and nobody else's. Escape
          // reaches this overlay from anywhere in the document (the CDK
          // dispatches it to the topmost one), and `openOnInput` deliberately
          // leaves the caret in the field — so the user can Tab on with the
          // panel still open. Forcing the field back into focus here overrode
          // the guarded restore and dragged the caret backwards out of whatever
          // they had moved on to. Same rule as `wr-date-range-picker`.
          this.closeOverlay();
          return;
        }
        // Non-modal, so Tab leaves — from the trigger, to the trigger's own neighbour,
        // rather than off the end of `<body>`. See `tabLeavesPane`.
        if (this.overlayRef && tabLeavesPane(this.overlayRef.overlayElement, event)) {
          this.triggerEl()?.nativeElement.focus();
          this.closeOverlay();
        }
      });

    this.opened.emit();
  }

  private panelInjector(): Injector {
    return wrPickerPanelInjector(this.environment, this.adapter);
  }

  private attachDate(): void {
    if (!this.overlayRef) return;
    const ref = this.overlayRef.attach(new ComponentPortal(WrCalendar));
    // Before the date: a period mode opens on its own view, never on the day grid.
    ref.setInput('granularity', this.period() ?? 'day');
    ref.setInput('date', this.date());
    this.dateRef.set(ref);
    ref.setInput('min', this.minDate());
    ref.setInput('max', this.maxDate());
    ref.setInput('dateFilter', this.dateFilter());
    ref.setInput('showToday', this.showToday());
    ref.setInput('readonly', this.readonly());
    ref.setInput('autoFocus', this.autoFocusPanel);
    ref.instance.forwardedDay.set(this.dayTemplate()?.template ?? null);
    ref.instance.date.subscribe(next => {
      if (!next) return;
      this.commit(next);
      this.closeOverlay();
    });
  }

  private attachTime(): void {
    if (!this.overlayRef) return;
    const ref = this.overlayRef.attach(new ComponentPortal(WrTimePanel, null, this.panelInjector()));
    ref.setInput('format', this.timeFormat());
    ref.setInput('showSeconds', this.showSeconds());
    ref.setInput('step', this.step());
    ref.setInput('autoFocus', this.autoFocusPanel);
    ref.setInput('readonly', this.readonly());
    ref.setInput('minTime', this.timeBounds().min);
    ref.setInput('maxTime', this.timeBounds().max);
    ref.setInput('value', this.date() ?? this.startOfPanel(this.timeBounds()));
    this.timeRef.set(ref);
    ref.instance.value.subscribe((next: Date | null) => {
      if (!next) return;
      this.lastFromPanel = next;
      this.commit(next);
    });
  }

  private attachDateTime(): void {
    if (!this.overlayRef) return;
    const ref = this.overlayRef.attach(new ComponentPortal(WrDateTimePanel, null, this.panelInjector()));
    ref.setInput('value', this.date());
    ref.setInput('min', this.minDate());
    ref.setInput('max', this.maxDate());
    ref.setInput('dateFilter', this.dateFilter());
    ref.setInput('timeBounds', this.timeBounds());
    ref.setInput('timeFormat', this.timeFormat());
    ref.setInput('showSeconds', this.showSeconds());
    ref.setInput('step', this.step());
    ref.setInput('readonly', this.readonly());
    ref.setInput('autoFocus', this.autoFocusPanel);
    ref.setInput('dayTemplate', this.dayTemplate()?.template ?? null);
    this.dateTimeRef.set(ref);
    ref.instance.changed.subscribe(next => {
      this.lastFromPanel = next;
      this.commit(next);
      // What the model holds now, not what the panel asked for — the two differ when
      // the write was refused.
      ref.setInput('value', this.date());
    });
  }

  private commit(next: Date): void {
    // Before the text, not after it: `commitValue` refuses the same write, and a field
    // rewritten ahead of that refusal showed a date the model never took — the date a
    // readonly calendar's day click named, while the form still submitted the old one.
    if (this.readonly() || this.disabled()) return;
    // A day the value format cannot write is refused like out-of-range text.
    if (this.holdsDay() && !wrToDay(next)) return;
    this.text.set(this.fieldText.show(next));
    this.commitValue(next);
    this.refuse(null);
  }

  /** Push a value to the model while remembering it, so the sync effect treats
   * the resulting change as an echo and leaves the display text alone. */
  private commitValue(next: Date | null): void {
    // The calendar is browsable while `readonly` — the field is untypeable, not
    // inert, which is a contract this component's spec pins deliberately. That
    // makes the popup a SECOND way into the model, and it was unguarded: a
    // `readonly()` schema rule left a day click writing exactly as if the rule
    // were absent. Guarding at the single write point rather than at the three
    // ways in keeps the calendar readable and still refuses the edit.
    //
    // `disabled` belongs here for the same reason and was missing: the ways IN
    // all check it, and a panel already up checks nothing again. A picker
    // disabled mid-session — `[disabled]="saving()"`, a schema rule — took a
    // day click and moved its value, which is the one thing a disabled control
    // must never do.
    if (this.readonly() || this.disabled()) return;
    const held = this.toModel(next);
    this.lastValue = held;
    this.value.set(held);
  }

  /**
   * Focus goes back to the opener only when it was still INSIDE the panel —
   * dropped there, it would land on `<body>` and the next Tab would restart
   * from the top of the page. When focus had already moved elsewhere (a click
   * on another control, which is itself what closed us) it is left alone:
   * stealing it back would fight the user for the caret.
   */
  private closeOverlay(): void {
    const wasOpen = !!this.overlayRef;
    const pane = this.overlayRef?.overlayElement;
    const inside = !!pane && pane.contains(document.activeElement);

    // Taking the pane out of the document moves focus without the user doing anything,
    // so it must not read as focus leaving the panel.
    pane?.removeEventListener('focusout', this.onPaneFocusOut);
    this.dispose();

    if (inside) this.restoreFocus();

    // A panel that closes is the end of the visit to it. Unless focus is back in the
    // field — Escape handing it there, or a close while the user never left it — the
    // user is somewhere else now, and a refusal that waited for the panel shows. A pick
    // has already cleared its refusal, so this only ever reaches text still refused.
    if (document.activeElement !== this.inputEl().nativeElement) this.reveal();

    if (wasOpen) this.closed.emit();
  }

  private dispose(): void {
    if (this.overlayRef) {
      this.overlayRef.dispose();
      this.overlayRef = null;
    }
    this.dateRef.set(null);
    this.timeRef.set(null);
    this.dateTimeRef.set(null);
    this.overlayOpen.set(false);
    this.autoFocusPanel = false;
  }

  // Helpers

  /** What the time panel shows while nothing is picked: now, moved inside the time bounds. */
  private startOfPanel(bounds: WrTimeBounds): Date {
    return dateWithin(this.adapter, this.adapter.today(), bounds);
  }

  private outOfBounds(date: Date): WrDateInputError | null {
    const mode = this.mode();
    if (mode === 'time') return this.refusals.outOfTime(date, this.timeBounds());
    // Covers `dateFilter` as well as the bounds — the calendar disables filtered
    // days, so accepting them from the keyboard made the two entry paths
    // disagree. Same check, same reason, as `wr-date-range-picker`.
    // A period is refused as its chip is disabled: only when every day in it is.
    const period = this.period();
    const refusal = this.refusals.outOfBounds(
      date,
      { min: this.minDate(), max: this.maxDate(), filter: this.dateFilter() },
      period ? wrPeriodEnd(this.adapter, date, period) : date
    );
    if (refusal || mode !== 'datetime') return refusal;
    return this.refusals.outOfTime(date, this.timeBounds());
  }

  private sameValue(a: Date | string | null, b: Date | string | null): boolean {
    if (a === b) return true;
    if (!(a instanceof Date) || !(b instanceof Date)) return false;
    return a.getTime() === b.getTime();
  }

  private toDate(value: Date | string | null | undefined): Date | null {
    if (this.holdsDay() && !(value instanceof Date)) return wrFromDay(value);
    return (value as Date | null | undefined) ?? null;
  }

  private toModel(date: Date | null): WrDatePickerValue<F> | null {
    return (date && this.holdsDay() ? wrToDay(date) : date) as WrDatePickerValue<F> | null;
  }
}
